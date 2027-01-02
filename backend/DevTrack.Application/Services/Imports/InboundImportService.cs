using System.Security.Cryptography;
using System.Text.Json;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.DTOs.Imports;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Application;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Imports;

/// <summary>
/// Orchestrates Resend inbound webhooks and the /imports review queue.
/// Reuses <see cref="JobEmailParser"/> and <see cref="IApplicationService"/> so
/// .eml drag-and-drop and automated inbound emails share identical parsing,
/// deduplication, stage-progression, and conflict-guard behavior.
/// </summary>
public class InboundImportService : IInboundImportService
{
    private const int EmailMatchWindowDays = 180;
    private const int MaxNotesLength = 2000;
    private const int MaxSourcePlatformLength = 60;

    private static readonly HashSet<ApplicationStatus> TerminalStatuses =
    [
        ApplicationStatus.Offer,
        ApplicationStatus.Rejected
    ];

    private static readonly HashSet<string> IdentityQueryKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        "currentjobid", "jobid", "job_id", "gh_jid", "id", "req", "reqid", "jk", "postingid"
    };

    private readonly IInboundImportRepository _inboundRepository;
    private readonly IUserRepository _userRepository;
    private readonly IApplicationRepository _applicationRepository;
    private readonly IApplicationService _applicationService;
    private readonly IResendInboundClient _resendClient;
    private readonly IWebhookSignatureVerifier _signatureVerifier;
    private readonly string _inboundDomain;

    public InboundImportService(
        IInboundImportRepository inboundRepository,
        IUserRepository userRepository,
        IApplicationRepository applicationRepository,
        IApplicationService applicationService,
        IResendInboundClient resendClient,
        IWebhookSignatureVerifier signatureVerifier,
        InboundEmailOptions options)
    {
        _inboundRepository = inboundRepository;
        _userRepository = userRepository;
        _applicationRepository = applicationRepository;
        _applicationService = applicationService;
        _resendClient = resendClient;
        _signatureVerifier = signatureVerifier;
        _inboundDomain = (options?.InboundDomain ?? string.Empty).Trim().ToLowerInvariant();
    }

    public static string GenerateInboundToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(6);
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public async Task<InboundForwardingAddressResponse> GetForwardingAddressAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new InvalidOperationException("User not found.");

        var token = user.InboundEmailToken;
        if (string.IsNullOrWhiteSpace(token))
        {
            token = GenerateInboundToken();
            await _inboundRepository.EnsureInboundTokenAsync(userId, token, cancellationToken);
        }

        var isConfigured = !string.IsNullOrWhiteSpace(_inboundDomain) &&
                           _resendClient.IsConfigured &&
                           _signatureVerifier.IsConfigured;

        return new InboundForwardingAddressResponse
        {
            Token = token,
            Domain = _inboundDomain,
            Address = string.IsNullOrWhiteSpace(_inboundDomain) ? string.Empty : $"{token}@{_inboundDomain}",
            IsConfigured = isConfigured
        };
    }

    public async Task<WebhookProcessResult> ProcessResendWebhookAsync(
        string rawBody,
        string? svixId,
        string? svixTimestamp,
        string? svixSignature,
        CancellationToken cancellationToken = default)
    {
        if (!_signatureVerifier.IsConfigured)
        {
            throw new InvalidOperationException("Resend webhook signing secret is not configured.");
        }

        if (!_signatureVerifier.Verify(rawBody, svixId, svixTimestamp, svixSignature))
        {
            throw new UnauthorizedAccessException("Invalid webhook signature.");
        }

        using var document = JsonDocument.Parse(rawBody);
        var root = document.RootElement;
        var eventType = root.TryGetProperty("type", out var typeProp) ? typeProp.GetString() : null;

        if (!string.Equals(eventType, "email.received", StringComparison.OrdinalIgnoreCase))
        {
            return new WebhookProcessResult { Handled = true, Outcome = $"Ignored event type '{eventType}'." };
        }

        if (!root.TryGetProperty("data", out var dataProp))
        {
            return new WebhookProcessResult { Handled = true, Outcome = "Missing webhook data payload." };
        }

        var resendEmailId = dataProp.TryGetProperty("email_id", out var idProp) ? idProp.GetString() : null;
        var recipients = ExtractStringArray(dataProp, "to");
        var messageIdHeader = dataProp.TryGetProperty("message_id", out var msgIdProp) ? msgIdProp.GetString() : null;

        var token = ExtractInboundToken(recipients);
        if (string.IsNullOrWhiteSpace(token))
        {
            return new WebhookProcessResult { Handled = true, Outcome = "No recipient token matched." };
        }

        var user = await _inboundRepository.GetUserByInboundTokenAsync(token, cancellationToken);
        if (user is null)
        {
            return new WebhookProcessResult { Handled = true, Outcome = "Unknown forwarding address." };
        }

        var dedupKey = !string.IsNullOrWhiteSpace(messageIdHeader) ? messageIdHeader.Trim() : resendEmailId;
        if (!string.IsNullOrWhiteSpace(dedupKey) &&
            await _inboundRepository.ExistsByMessageIdAsync(user.Id, dedupKey, cancellationToken))
        {
            return new WebhookProcessResult { Handled = true, Outcome = "Duplicate webhook delivery skipped." };
        }

        // Fetch full email content from Resend Receiving API when available;
        // fall back to webhook metadata if the API key isn't configured yet.
        ReceivedEmailPayload? fullEmail = null;
        if (!string.IsNullOrWhiteSpace(resendEmailId) && _resendClient.IsConfigured)
        {
            fullEmail = await _resendClient.GetReceivedEmailAsync(resendEmailId, cancellationToken);
        }

        var fromRaw = fullEmail?.From
            ?? (dataProp.TryGetProperty("from", out var fromProp) ? fromProp.GetString() : null)
            ?? string.Empty;
        var subject = fullEmail?.Subject
            ?? (dataProp.TryGetProperty("subject", out var subjProp) ? subjProp.GetString() : null)
            ?? string.Empty;
        var textBody = fullEmail?.Text ?? string.Empty;
        var htmlBody = fullEmail?.Html ?? string.Empty;
        var plainText = !string.IsNullOrWhiteSpace(textBody)
            ? textBody
            : EmlMessageParser.ConvertHtmlToText(htmlBody);
        var emailDate = fullEmail?.CreatedAt
            ?? (dataProp.TryGetProperty("created_at", out var dateProp) &&
                DateTimeOffset.TryParse(dateProp.GetString(), out var dto)
                    ? dto.UtcDateTime
                    : DateTime.UtcNow);

        var (fromName, fromAddress) = SplitMailbox(fromRaw);
        var parsedMessage = new ParsedEmailMessage
        {
            From = fromRaw,
            FromName = fromName,
            FromAddress = fromAddress,
            To = string.Join(", ", recipients),
            Subject = subject,
            Date = emailDate,
            MessageId = dedupKey ?? string.Empty,
            TextBody = textBody,
            HtmlBody = htmlBody,
            PlainText = plainText,
            ExtractedLinks = EmlMessageParser.Parse(
                $"From: {fromRaw}\nSubject: {subject}\nContent-Type: text/html; charset=utf-8\n\n{(string.IsNullOrWhiteSpace(htmlBody) ? plainText : htmlBody)}")
                .ExtractedLinks
        };

        var parsed = JobEmailParser.Parse(parsedMessage, fileName: "Resend Inbound", rowNumber: 1);

        var entity = new InboundEmailImport
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            ResendEmailId = TruncateNullable(resendEmailId, 120),
            MessageId = TruncateNullable(dedupKey, 255),
            Sender = Truncate(parsed.Sender, 320),
            Subject = Truncate(parsed.Subject, 500),
            Company = Truncate(parsed.Company, 200),
            Title = Truncate(parsed.Title, 200),
            Location = Truncate(string.IsNullOrWhiteSpace(parsed.Location) ? "Not specified" : parsed.Location, 200),
            SourcePlatform = Truncate(string.IsNullOrWhiteSpace(parsed.SourcePlatform) ? "Email" : parsed.SourcePlatform, MaxSourcePlatformLength),
            Url = Truncate(parsed.Url, 1000),
            Status = parsed.Status,
            EmailDate = NormalizeUtc(emailDate),
            InterviewDate = parsed.InterviewDate.HasValue ? NormalizeUtc(parsed.InterviewDate.Value) : null,
            Notes = TruncateNullable(parsed.Notes, MaxNotesLength),
            ConfidenceScore = parsed.ConfidenceScore,
            ConfidenceLevel = parsed.ConfidenceLevel,
            MatchedSignalsJson = JsonSerializer.Serialize(parsed.MatchedSignals),
            ReviewState = "Pending",
            CreatedAt = DateTime.UtcNow
        };

        await _inboundRepository.CreateAsync(entity, cancellationToken);

        return new WebhookProcessResult
        {
            Handled = true,
            Outcome = "Queued for review.",
            ImportId = entity.Id
        };
    }

    public async Task<List<InboundImportItemDto>> GetImportsAsync(
        Guid userId,
        string? reviewState = null,
        CancellationToken cancellationToken = default)
    {
        var items = await _inboundRepository.GetByUserIdAsync(userId, reviewState, cancellationToken);
        var existingApps = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);

        return items.Select(item => MapWithLiveMatch(item, existingApps)).ToList();
    }

    public async Task<EmailImportResultResponse> AcceptImportAsync(
        Guid userId,
        Guid importId,
        AcceptInboundImportRequest request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _inboundRepository.GetByIdAsync(importId, cancellationToken)
            ?? throw new InvalidOperationException("Import item not found.");

        if (entity.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this import item.");
        }

        if (string.IsNullOrWhiteSpace(request.Company) || string.IsNullOrWhiteSpace(request.Title))
        {
            throw new ArgumentException("Company and Role/Title are required.");
        }

        var row = new EmailApplicationRow
        {
            RowNumber = 1,
            FileName = "Resend Inbound",
            Sender = entity.Sender,
            Subject = entity.Subject,
            Company = request.Company.Trim(),
            Title = request.Title.Trim(),
            Location = string.IsNullOrWhiteSpace(request.Location) ? "Not specified" : request.Location.Trim(),
            SourcePlatform = string.IsNullOrWhiteSpace(request.SourcePlatform) ? "Email" : request.SourcePlatform.Trim(),
            Url = request.Url?.Trim() ?? string.Empty,
            Status = request.Status,
            AppliedAt = request.AppliedAt ?? entity.EmailDate,
            InterviewDate = request.InterviewDate ?? entity.InterviewDate,
            Notes = request.Notes ?? entity.Notes,
            Action = string.IsNullOrWhiteSpace(request.Action) ? "Create" : request.Action,
            MatchedApplicationId = request.MatchedApplicationId,
            AllowDowngrade = request.AllowDowngrade
        };

        var result = await _applicationService.ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest { Rows = [row] },
            cancellationToken);

        if (result.FailedCount > 0 && result.ImportedCount == 0 && result.UpdatedCount == 0)
        {
            throw new InvalidOperationException(result.Errors.FirstOrDefault() ?? "Unable to accept import item.");
        }

        entity.ReviewState = "Accepted";
        entity.ReviewedAt = DateTime.UtcNow;
        entity.Company = Truncate(row.Company, 200);
        entity.Title = Truncate(row.Title, 200);
        entity.Status = row.Status;
        entity.SourcePlatform = Truncate(row.SourcePlatform, MaxSourcePlatformLength);
        entity.ResultApplicationId =
            result.UpdatedApplications.FirstOrDefault()?.Id ??
            result.ImportedApplications.FirstOrDefault()?.Id ??
            request.MatchedApplicationId;

        await _inboundRepository.UpdateAsync(entity, cancellationToken);
        return result;
    }

    public async Task<InboundImportItemDto> IgnoreImportAsync(
        Guid userId,
        Guid importId,
        CancellationToken cancellationToken = default)
    {
        var entity = await _inboundRepository.GetByIdAsync(importId, cancellationToken)
            ?? throw new InvalidOperationException("Import item not found.");

        if (entity.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this import item.");
        }

        entity.ReviewState = "Ignored";
        entity.ReviewedAt = DateTime.UtcNow;
        await _inboundRepository.UpdateAsync(entity, cancellationToken);

        return MapWithLiveMatch(entity, []);
    }

    private static InboundImportItemDto MapWithLiveMatch(
        InboundEmailImport item,
        List<Domain.Entities.Application> existingApps)
    {
        List<string> signals;
        try
        {
            signals = JsonSerializer.Deserialize<List<string>>(item.MatchedSignalsJson) ?? [];
        }
        catch
        {
            signals = [];
        }

        var dto = new InboundImportItemDto
        {
            Id = item.Id,
            Sender = item.Sender,
            Subject = item.Subject,
            Company = item.Company,
            Title = item.Title,
            Location = item.Location,
            SourcePlatform = item.SourcePlatform,
            Url = item.Url,
            Status = item.Status,
            EmailDate = item.EmailDate,
            InterviewDate = item.InterviewDate,
            Notes = item.Notes,
            ConfidenceScore = item.ConfidenceScore,
            ConfidenceLevel = item.ConfidenceLevel,
            MatchedSignals = signals,
            ReviewState = item.ReviewState,
            ResultApplicationId = item.ResultApplicationId,
            CreatedAt = item.CreatedAt,
            ReviewedAt = item.ReviewedAt,
            Action = "Create"
        };

        if (!string.Equals(item.ReviewState, "Pending", StringComparison.OrdinalIgnoreCase) ||
            existingApps.Count == 0 ||
            string.IsNullOrWhiteSpace(item.Company) ||
            string.IsNullOrWhiteSpace(item.Title))
        {
            return dto;
        }

        var urlKey = NormalizeUrlKey(item.Url);
        var companyKey = CsvApplicationParser.NormalizeCompany(item.Company);
        var titleKey = CsvApplicationParser.NormalizeTitle(item.Title);

        var matched = !string.IsNullOrEmpty(urlKey)
            ? existingApps.FirstOrDefault(app => NormalizeUrlKey(app.Job?.Url) == urlKey)
            : null;
        var matchedBy = "same job URL";

        if (matched is null)
        {
            matched = existingApps
                .Where(app =>
                    CsvApplicationParser.NormalizeCompany(app.Job?.Company) == companyKey &&
                    CsvApplicationParser.NormalizeTitle(app.Job?.Title) == titleKey &&
                    Math.Abs((app.AppliedAt.Date - item.EmailDate.Date).TotalDays) <= EmailMatchWindowDays)
                .OrderByDescending(app => app.AppliedAt)
                .FirstOrDefault();
            matchedBy = "same company & role";
        }

        if (matched is null)
        {
            return dto;
        }

        dto.MatchedApplicationId = matched.Id;
        dto.ExistingStatus = matched.Status;

        if (matched.Status == item.Status)
        {
            dto.Action = "Skip";
            dto.IsDuplicate = true;
            dto.DuplicateReason = $"Already tracked as {matched.Status}: {matched.Job?.Company} · {matched.Job?.Title} ({matched.AppliedAt:yyyy-MM-dd})";
        }
        else if (IsStageRegression(matched.Status, item.Status))
        {
            var terminalTag = TerminalStatuses.Contains(matched.Status) ? " (final stage)" : string.Empty;
            dto.Action = "Conflict";
            dto.IsConflict = true;
            dto.ConflictReason = $"Conflict: existing card is already {matched.Status}{terminalTag}, email reports {item.Status}. Kept existing stage — override only if intended.";
            dto.MatchReason = $"Matches {matched.Job?.Company} · {matched.Job?.Title} ({matchedBy})";
        }
        else
        {
            dto.Action = "Update";
            dto.MatchReason = $"Matches {matched.Job?.Company} · {matched.Job?.Title} ({matchedBy}) — updates {matched.Status} → {item.Status}";
        }

        return dto;
    }

    private static int GetStageRank(ApplicationStatus status) => status switch
    {
        ApplicationStatus.Applied => 0,
        ApplicationStatus.Assessment => 1,
        ApplicationStatus.Interview => 2,
        ApplicationStatus.Offer => 3,
        ApplicationStatus.Rejected => 3,
        _ => 0
    };

    private static bool IsStageRegression(ApplicationStatus existing, ApplicationStatus incoming)
    {
        if (existing == incoming)
        {
            return false;
        }

        if (TerminalStatuses.Contains(existing))
        {
            return true;
        }

        return GetStageRank(incoming) < GetStageRank(existing);
    }

    private static List<string> ExtractStringArray(JsonElement element, string propertyName)
    {
        var values = new List<string>();
        if (!element.TryGetProperty(propertyName, out var prop))
        {
            return values;
        }

        if (prop.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in prop.EnumerateArray())
            {
                var str = item.GetString();
                if (!string.IsNullOrWhiteSpace(str))
                {
                    values.Add(str.Trim());
                }
            }
        }
        else if (prop.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(prop.GetString()))
        {
            values.Add(prop.GetString()!.Trim());
        }

        return values;
    }

    private string? ExtractInboundToken(List<string> recipients)
    {
        foreach (var raw in recipients)
        {
            var (_, address) = SplitMailbox(raw);
            var at = address.IndexOf('@');
            if (at <= 0)
            {
                continue;
            }

            var localPart = address[..at].Trim().ToLowerInvariant();
            var domainPart = address[(at + 1)..].Trim().ToLowerInvariant();

            if (!string.IsNullOrWhiteSpace(_inboundDomain) &&
                !domainPart.Equals(_inboundDomain, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            // Support optional "+tag" subaddressing (e.g. a1b2c3+naukri@domain).
            var plus = localPart.IndexOf('+');
            return plus > 0 ? localPart[..plus] : localPart;
        }

        return null;
    }

    private static (string Name, string Address) SplitMailbox(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return (string.Empty, string.Empty);
        }

        var lt = raw.LastIndexOf('<');
        var gt = raw.LastIndexOf('>');
        if (lt >= 0 && gt > lt)
        {
            return (raw[..lt].Trim().Trim('"'), raw[(lt + 1)..gt].Trim().ToLowerInvariant());
        }

        return (string.Empty, raw.Trim().ToLowerInvariant());
    }

    private static string NormalizeUrlKey(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return string.Empty;
        }

        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri))
        {
            return url.Trim().TrimEnd('/').ToLowerInvariant();
        }

        var basePart = $"{uri.Scheme}://{uri.Host}{uri.AbsolutePath}".TrimEnd('/').ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(uri.Query))
        {
            return basePart;
        }

        var identityParams = uri.Query.TrimStart('?')
            .Split('&', StringSplitOptions.RemoveEmptyEntries)
            .Select(pair =>
            {
                var eq = pair.IndexOf('=');
                return (Key: eq >= 0 ? pair[..eq] : pair, Val: eq >= 0 ? pair[(eq + 1)..] : string.Empty);
            })
            .Where(p => IdentityQueryKeys.Contains(p.Key) && !string.IsNullOrWhiteSpace(p.Val))
            .OrderBy(p => p.Key, StringComparer.OrdinalIgnoreCase)
            .Select(p => $"{p.Key.ToLowerInvariant()}={p.Val.ToLowerInvariant()}")
            .ToList();

        return identityParams.Count > 0 ? $"{basePart}?{string.Join('&', identityParams)}" : basePart;
    }

    private static DateTime NormalizeUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];

    private static string? TruncateNullable(string? value, int maxLength) =>
        string.IsNullOrWhiteSpace(value) ? null : Truncate(value, maxLength);
}
