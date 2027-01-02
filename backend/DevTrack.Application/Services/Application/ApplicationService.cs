using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Application;

/// <summary>
/// Manages creating, retrieving, updating, importing, and deleting job applications
/// along with their status history timeline.
/// </summary>
public class ApplicationService : IApplicationService
{
    private const int DuplicateWindowDays = 14;
    private const int EmailMatchWindowDays = 180;

    // Explicit pipeline progression order (enum int values are NOT stage order:
    // Applied = 0, Interview = 1, Rejected = 2, Offer = 3, Assessment = 4).
    private static readonly HashSet<ApplicationStatus> TerminalStatuses =
    [
        ApplicationStatus.Offer,
        ApplicationStatus.Rejected
    ];

    private static int GetStageRank(ApplicationStatus status) => status switch
    {
        ApplicationStatus.Applied => 0,
        ApplicationStatus.Assessment => 1,
        ApplicationStatus.Interview => 2,
        ApplicationStatus.Offer => 3,
        ApplicationStatus.Rejected => 3,
        _ => 0
    };

    private static bool IsStageRegression(ApplicationStatus existingStatus, ApplicationStatus incomingStatus)
    {
        if (existingStatus == incomingStatus)
        {
            return false;
        }

        if (TerminalStatuses.Contains(existingStatus))
        {
            return true;
        }

        return GetStageRank(incomingStatus) < GetStageRank(existingStatus);
    }

    private readonly IApplicationRepository _applicationRepository;
    private readonly IUserRepository _userRepository;

    public ApplicationService(
        IApplicationRepository applicationRepository,
        IUserRepository userRepository)
    {
        _applicationRepository = applicationRepository;
        _userRepository = userRepository;
    }

    public async Task<ApplicationResponse> ApplyAsync(
        Guid userId,
        CreateApplicationRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var isManualCreate = request.JobId == Guid.Empty;
        if (isManualCreate && (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Company)))
        {
            throw new ArgumentException("Job ID or both Title and Company are required.", nameof(request.JobId));
        }

        var sourcePlatform = string.IsNullOrWhiteSpace(request.Source)
            ? (isManualCreate ? "Manual" : "Unknown")
            : request.Source.Trim();

        var jobId = isManualCreate
            ? await CreateManualJobAsync(request, sourcePlatform, cancellationToken)
            : await EnsureJobExistsAsync(request, sourcePlatform, cancellationToken);

        var existingApplication = await _applicationRepository.GetByUserIdAndJobIdAsync(
            userId,
            jobId,
            cancellationToken);

        if (existingApplication is not null)
        {
            throw new InvalidOperationException("You have already applied for this job.");
        }

        var now = DateTime.UtcNow;
        var appliedAt = NormalizeUtc(request.AppliedAt) ?? now;
        var initialStatus = request.Status ?? ApplicationStatus.Applied;
        var interviewDate = initialStatus == ApplicationStatus.Interview
            ? NormalizeInterviewDate(request.InterviewDate)
            : null;

        var applicationEntity = new DevTrack.Domain.Entities.Application
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = jobId,
            SourcePlatform = sourcePlatform,
            Notes = request.Notes,
            AppliedAt = appliedAt,
            UpdatedAt = now,
            InterviewDate = interviewDate,
            Status = initialStatus
        };

        var application = await _applicationRepository.CreateAsync(applicationEntity, cancellationToken);

        await _applicationRepository.AddHistoryAsync(new ApplicationStatusHistory
        {
            Id = Guid.NewGuid(),
            ApplicationId = application.Id,
            FromStatus = null,
            ToStatus = initialStatus,
            ChangeSource = isManualCreate ? sourcePlatform : "Jobs",
            Note = $"Added via {sourcePlatform}",
            ChangedAt = appliedAt
        }, cancellationToken);

        return new ApplicationResponse
        {
            Id = application.Id,
            JobId = application.JobId,
            Title = application.Job?.Title ?? request.Title ?? string.Empty,
            Company = application.Job?.Company ?? request.Company ?? string.Empty,
            Location = application.Job?.Location ?? request.Location ?? string.Empty,
            Url = application.Job?.Url ?? request.Url ?? string.Empty,
            SourcePlatform = application.SourcePlatform,
            Status = application.Status,
            AppliedAt = application.AppliedAt,
            UpdatedAt = application.UpdatedAt,
            InterviewDate = application.InterviewDate,
            Notes = application.Notes
        };
    }

    public async Task DeleteApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
        if (existingApplication is null)
        {
            throw new InvalidOperationException("Application not found.");
        }

        if (existingApplication.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this application.");
        }

        await _applicationRepository.DeleteAsync(existingApplication, cancellationToken);
    }

    public async Task<List<ApplicationResponse>> GetApplicationsAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var applications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);

        return applications.Select(MapResponse).ToList();
    }

    public async Task<ApplicationResponse> GetApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var application = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
        if (application is null || application.UserId != userId)
        {
            throw new InvalidOperationException("Application not found or you do not have access to it.");
        }

        return MapResponse(application);
    }

    public async Task<List<ApplicationHistoryResponse>> GetHistoryAsync(
        Guid userId,
        Guid applicationId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var application = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
        if (application is null || application.UserId != userId)
        {
            throw new InvalidOperationException("Application not found or you do not have access to it.");
        }

        var entries = await _applicationRepository.GetHistoryAsync(applicationId, cancellationToken);
        return entries.Select(entry => new ApplicationHistoryResponse
        {
            Id = entry.Id,
            ApplicationId = entry.ApplicationId,
            FromStatus = entry.FromStatus,
            ToStatus = entry.ToStatus,
            ChangeSource = entry.ChangeSource,
            Note = entry.Note,
            ChangedAt = entry.ChangedAt
        }).ToList();
    }

    public async Task<ApplicationResponse> UpdateStatusAsync(
        Guid userId,
        Guid applicationId,
        UpdateApplicationStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);

        if (existingApplication is null)
        {
            throw new InvalidOperationException("Application not found.");
        }

        if (existingApplication.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this application.");
        }

        var previousStatus = existingApplication.Status;
        var nextInterviewDate = request.Status == ApplicationStatus.Interview
            ? NormalizeInterviewDate(request.InterviewDate)
            : null;

        if (nextInterviewDate != existingApplication.InterviewDate)
        {
            existingApplication.LastInterviewReminderSentAt = null;
        }

        var now = DateTime.UtcNow;
        existingApplication.Status = request.Status;
        existingApplication.InterviewDate = nextInterviewDate;
        existingApplication.Notes = request.Notes;
        existingApplication.UpdatedAt = now;

        var updated = await _applicationRepository.UpdateAsync(existingApplication, cancellationToken);

        if (previousStatus != request.Status)
        {
            await _applicationRepository.AddHistoryAsync(new ApplicationStatusHistory
            {
                Id = Guid.NewGuid(),
                ApplicationId = existingApplication.Id,
                FromStatus = previousStatus,
                ToStatus = request.Status,
                ChangeSource = "Manual",
                Note = request.Status == ApplicationStatus.Interview && nextInterviewDate.HasValue
                    ? $"Interview scheduled for {nextInterviewDate.Value:yyyy-MM-dd}"
                    : null,
                ChangedAt = now
            }, cancellationToken);
        }

        return MapResponse(updated);
    }

    public async Task<CsvImportPreviewResponse> PreviewCsvImportAsync(
        Guid userId,
        string csvContent,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var parsedRows = CsvApplicationParser.Parse(csvContent);
        var existingApplications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);
        var existingKeys = existingApplications
            .Select(app => (
                Company: CsvApplicationParser.NormalizeCompany(app.Job?.Company),
                Title: CsvApplicationParser.NormalizeTitle(app.Job?.Title),
                Date: app.AppliedAt.Date))
            .ToList();

        var seenInFile = new List<(string Company, string Title, DateTime Date)>();

        foreach (var row in parsedRows)
        {
            if (!string.IsNullOrWhiteSpace(row.Error))
            {
                continue;
            }

            var companyKey = CsvApplicationParser.NormalizeCompany(row.Company);
            var titleKey = CsvApplicationParser.NormalizeTitle(row.Title);
            var date = (row.AppliedAt ?? DateTime.UtcNow).Date;

            var matchesExisting = existingKeys.Any(existing =>
                existing.Company == companyKey &&
                existing.Title == titleKey &&
                Math.Abs((existing.Date - date).TotalDays) <= DuplicateWindowDays);

            var matchesFile = seenInFile.Any(seen =>
                seen.Company == companyKey &&
                seen.Title == titleKey &&
                Math.Abs((seen.Date - date).TotalDays) <= DuplicateWindowDays);

            if (matchesExisting || matchesFile)
            {
                row.IsDuplicate = true;
            }
            else
            {
                seenInFile.Add((companyKey, titleKey, date));
            }
        }

        return new CsvImportPreviewResponse
        {
            Rows = parsedRows,
            TotalRows = parsedRows.Count,
            ValidNewRows = parsedRows.Count(r => string.IsNullOrWhiteSpace(r.Error) && !r.IsDuplicate),
            DuplicateRows = parsedRows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.IsDuplicate),
            InvalidRows = parsedRows.Count(r => !string.IsNullOrWhiteSpace(r.Error))
        };
    }

    public async Task<CsvImportResultResponse> ImportCsvAsync(
        Guid userId,
        CsvImportConfirmRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var result = new CsvImportResultResponse();
        var existingApplications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);
        var existingKeys = existingApplications
            .Select(app => (
                Company: CsvApplicationParser.NormalizeCompany(app.Job?.Company),
                Title: CsvApplicationParser.NormalizeTitle(app.Job?.Title),
                Date: app.AppliedAt.Date))
            .ToList();

        foreach (var row in request.Rows)
        {
            if (string.IsNullOrWhiteSpace(row.Company) || string.IsNullOrWhiteSpace(row.Title))
            {
                result.FailedCount++;
                result.Errors.Add($"Row {row.RowNumber}: Company and Title are required.");
                continue;
            }

            var companyKey = CsvApplicationParser.NormalizeCompany(row.Company);
            var titleKey = CsvApplicationParser.NormalizeTitle(row.Title);
            var appliedDate = (row.AppliedAt ?? DateTime.UtcNow).Date;

            if (existingKeys.Any(existing =>
                existing.Company == companyKey &&
                existing.Title == titleKey &&
                Math.Abs((existing.Date - appliedDate).TotalDays) <= DuplicateWindowDays))
            {
                result.SkippedDuplicateCount++;
                continue;
            }

            try
            {
                var created = await ApplyAsync(userId, new CreateApplicationRequest
                {
                    JobId = Guid.Empty,
                    Company = row.Company.Trim(),
                    Title = row.Title.Trim(),
                    Location = string.IsNullOrWhiteSpace(row.Location) ? "Not specified" : row.Location.Trim(),
                    Url = row.Url.Trim(),
                    Source = string.IsNullOrWhiteSpace(row.SourcePlatform) ? "CSV" : row.SourcePlatform.Trim(),
                    Status = row.Status,
                    AppliedAt = row.AppliedAt ?? DateTime.UtcNow,
                    InterviewDate = row.InterviewDate,
                    Notes = row.Notes
                }, cancellationToken);

                existingKeys.Add((companyKey, titleKey, appliedDate));
                result.ImportedApplications.Add(created);
                result.ImportedCount++;
            }
            catch (Exception ex)
            {
                result.FailedCount++;
                result.Errors.Add($"Row {row.RowNumber} ({row.Company} — {row.Title}): {ex.Message}");
            }
        }

        return result;
    }

    public async Task<EmailImportPreviewResponse> PreviewEmailImportAsync(
        Guid userId,
        IReadOnlyList<(string FileName, string Content)> files,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (files is null || files.Count == 0)
        {
            return new EmailImportPreviewResponse();
        }

        var existingApplications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);
        var existingKeys = existingApplications
            .Select(app => (
                Id: app.Id,
                CompanyRaw: app.Job?.Company ?? string.Empty,
                TitleRaw: app.Job?.Title ?? string.Empty,
                UrlKey: NormalizeUrlKey(app.Job?.Url),
                Company: CsvApplicationParser.NormalizeCompany(app.Job?.Company),
                Title: CsvApplicationParser.NormalizeTitle(app.Job?.Title),
                Status: app.Status,
                Date: app.AppliedAt.Date))
            .ToList();

        var seenInBatch = new List<(string FileName, string Company, string Title, string UrlKey, ApplicationStatus Status, DateTime Date)>();
        var rows = new List<EmailApplicationRow>(files.Count);

        for (var i = 0; i < files.Count; i++)
        {
            var (fileName, content) = files[i];
            var message = EmlMessageParser.Parse(content);
            var row = JobEmailParser.Parse(message, fileName, rowNumber: i + 1);
            row.Action = "Create";

            if (!string.IsNullOrWhiteSpace(row.Company) && !string.IsNullOrWhiteSpace(row.Title))
            {
                var companyKey = CsvApplicationParser.NormalizeCompany(row.Company);
                var titleKey = CsvApplicationParser.NormalizeTitle(row.Title);
                var urlKey = NormalizeUrlKey(row.Url);
                var date = (row.AppliedAt ?? DateTime.UtcNow).Date;

                // Prefer exact job URL match (e.g. wellfound.com/jobs/5184606-full-stack-engineer),
                // otherwise match normalized Company + Title within 180 days (full hiring cycle).
                var existingMatch = !string.IsNullOrEmpty(urlKey)
                    ? existingKeys.FirstOrDefault(existing => existing.UrlKey == urlKey)
                    : default;

                var matchedBy = "same job URL";
                if (existingMatch.Id == Guid.Empty)
                {
                    existingMatch = existingKeys
                        .Where(existing =>
                            existing.Company == companyKey &&
                            existing.Title == titleKey &&
                            Math.Abs((existing.Date - date).TotalDays) <= EmailMatchWindowDays)
                        .OrderByDescending(existing => existing.Date)
                        .FirstOrDefault();
                    matchedBy = "same company & role";
                }

                if (existingMatch.Id != Guid.Empty)
                {
                    row.MatchedApplicationId = existingMatch.Id;
                    row.ExistingStatus = existingMatch.Status;

                    if (existingMatch.Status != row.Status)
                    {
                        if (IsStageRegression(existingMatch.Status, row.Status))
                        {
                            var terminalTag = TerminalStatuses.Contains(existingMatch.Status) ? " (final stage)" : string.Empty;
                            row.Action = "Conflict";
                            row.IsConflict = true;
                            row.IsDuplicate = false;
                            row.ConflictReason = $"Conflict: existing card is already {existingMatch.Status}{terminalTag}, email reports {row.Status}. Kept existing stage — override only if intended.";
                            row.MatchReason = $"Matches {existingMatch.CompanyRaw} · {existingMatch.TitleRaw} ({matchedBy})";
                        }
                        else
                        {
                            row.Action = "Update";
                            row.IsConflict = false;
                            row.IsDuplicate = false;
                            row.MatchReason = $"Matches {existingMatch.CompanyRaw} · {existingMatch.TitleRaw} ({matchedBy}) — updates {existingMatch.Status} → {row.Status}";
                        }
                    }
                    else
                    {
                        row.Action = "Skip";
                        row.IsDuplicate = true;
                        row.DuplicateApplicationId = existingMatch.Id;
                        row.DuplicateReason = $"Already tracked as {existingMatch.Status}: {existingMatch.CompanyRaw} · {existingMatch.TitleRaw} ({existingMatch.Date:yyyy-MM-dd})";
                    }
                }
                else
                {
                    var batchMatch = seenInBatch.FirstOrDefault(seen =>
                        (!string.IsNullOrEmpty(urlKey) && seen.UrlKey == urlKey) ||
                        (seen.Company == companyKey &&
                         seen.Title == titleKey &&
                         Math.Abs((seen.Date - date).TotalDays) <= DuplicateWindowDays &&
                         seen.Status == row.Status));

                    if (!string.IsNullOrEmpty(batchMatch.FileName))
                    {
                        row.Action = "Skip";
                        row.IsDuplicate = true;
                        row.DuplicateReason = $"Duplicate of {batchMatch.FileName} in this batch";
                    }
                    else
                    {
                        seenInBatch.Add((fileName, companyKey, titleKey, urlKey, row.Status, date));
                    }
                }
            }

            rows.Add(row);
        }

        return new EmailImportPreviewResponse
        {
            Rows = rows,
            TotalFiles = rows.Count,
            ValidNewRows = rows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.Action == "Create" && !r.IsDuplicate),
            UpdateRows = rows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.Action == "Update"),
            ConflictRows = rows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.IsConflict),
            DuplicateRows = rows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.IsDuplicate),
            LowConfidenceRows = rows.Count(r => string.IsNullOrWhiteSpace(r.Error) && r.ConfidenceLevel == "Low"),
            InvalidRows = rows.Count(r => !string.IsNullOrWhiteSpace(r.Error))
        };
    }

    public async Task<EmailImportResultResponse> ImportEmailsAsync(
        Guid userId,
        EmailImportConfirmRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var result = new EmailImportResultResponse();
        var existingApplications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);
        var existingById = existingApplications.ToDictionary(app => app.Id);
        var existingKeys = existingApplications
            .Select(app => (
                Id: app.Id,
                UrlKey: NormalizeUrlKey(app.Job?.Url),
                Company: CsvApplicationParser.NormalizeCompany(app.Job?.Company),
                Title: CsvApplicationParser.NormalizeTitle(app.Job?.Title),
                Status: app.Status,
                Date: app.AppliedAt.Date))
            .ToList();

        foreach (var row in request.Rows)
        {
            if (string.Equals(row.Action, "Skip", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(row.Action, "Conflict", StringComparison.OrdinalIgnoreCase))
            {
                result.SkippedDuplicateCount++;
                continue;
            }

            if (string.IsNullOrWhiteSpace(row.Company) || string.IsNullOrWhiteSpace(row.Title))
            {
                result.FailedCount++;
                result.Errors.Add($"{row.FileName}: Company and Role/Title are required.");
                continue;
            }

            // Stage-update path for follow-up emails (e.g. Applied → Assessment / Interview / Rejected / Offer).
            if (string.Equals(row.Action, "Update", StringComparison.OrdinalIgnoreCase) &&
                row.MatchedApplicationId.HasValue &&
                existingById.TryGetValue(row.MatchedApplicationId.Value, out var existingApp))
            {
                // Server-side guard: refuse to downgrade an application unless explicitly overridden.
                if (IsStageRegression(existingApp.Status, row.Status) && !row.AllowDowngrade)
                {
                    result.SkippedDuplicateCount++;
                    result.Errors.Add($"{row.FileName}: Skipped downgrade from {existingApp.Status} to {row.Status} (override required).");
                    continue;
                }

                try
                {
                    var previousStatus = existingApp.Status;
                    var isOverride = IsStageRegression(previousStatus, row.Status) && row.AllowDowngrade;
                    var emailTimestamp = NormalizeUtc(row.AppliedAt) ?? DateTime.UtcNow;
                    var nextInterviewDate = row.Status == ApplicationStatus.Interview
                        ? NormalizeInterviewDate(row.InterviewDate) ?? existingApp.InterviewDate
                        : null;

                    if (nextInterviewDate != existingApp.InterviewDate)
                    {
                        existingApp.LastInterviewReminderSentAt = null;
                    }

                    existingApp.Status = row.Status;
                    existingApp.InterviewDate = nextInterviewDate;
                    existingApp.UpdatedAt = DateTime.UtcNow;

                    if (!string.IsNullOrWhiteSpace(row.Notes) &&
                        (string.IsNullOrWhiteSpace(existingApp.Notes) ||
                         !existingApp.Notes.Contains(row.Notes, StringComparison.OrdinalIgnoreCase)))
                    {
                        existingApp.Notes = string.IsNullOrWhiteSpace(existingApp.Notes)
                            ? row.Notes
                            : $"{existingApp.Notes}\n\n[{emailTimestamp:yyyy-MM-dd}] {row.Notes}";
                    }

                    var updated = await _applicationRepository.UpdateAsync(existingApp, cancellationToken);

                    if (previousStatus != row.Status)
                    {
                        var historyNote = isOverride
                            ? $"{row.Notes} (manual override)"
                            : row.Notes;

                        await _applicationRepository.AddHistoryAsync(new ApplicationStatusHistory
                        {
                            Id = Guid.NewGuid(),
                            ApplicationId = existingApp.Id,
                            FromStatus = previousStatus,
                            ToStatus = row.Status,
                            ChangeSource = string.IsNullOrWhiteSpace(row.SourcePlatform) ? "Email" : row.SourcePlatform.Trim(),
                            Note = historyNote,
                            ChangedAt = emailTimestamp
                        }, cancellationToken);
                    }

                    result.UpdatedApplications.Add(MapResponse(updated));
                    result.UpdatedCount++;
                }
                catch (Exception ex)
                {
                    result.FailedCount++;
                    result.Errors.Add($"{row.FileName} (update {row.Company} — {row.Title}): {ex.Message}");
                }
                continue;
            }

            var companyKey = CsvApplicationParser.NormalizeCompany(row.Company);
            var titleKey = CsvApplicationParser.NormalizeTitle(row.Title);
            var urlKey = NormalizeUrlKey(row.Url);
            var appliedDate = (row.AppliedAt ?? DateTime.UtcNow).Date;

            if (existingKeys.Any(existing =>
                ((!string.IsNullOrEmpty(urlKey) && existing.UrlKey == urlKey) ||
                 (existing.Company == companyKey &&
                  existing.Title == titleKey &&
                  Math.Abs((existing.Date - appliedDate).TotalDays) <= DuplicateWindowDays)) &&
                existing.Status == row.Status))
            {
                result.SkippedDuplicateCount++;
                continue;
            }

            try
            {
                var created = await ApplyAsync(userId, new CreateApplicationRequest
                {
                    JobId = Guid.Empty,
                    Company = row.Company.Trim(),
                    Title = row.Title.Trim(),
                    Location = string.IsNullOrWhiteSpace(row.Location) ? "Not specified" : row.Location.Trim(),
                    Url = row.Url?.Trim() ?? string.Empty,
                    Source = string.IsNullOrWhiteSpace(row.SourcePlatform) ? "Email" : row.SourcePlatform.Trim(),
                    Status = row.Status,
                    AppliedAt = row.AppliedAt ?? DateTime.UtcNow,
                    InterviewDate = row.InterviewDate,
                    Notes = row.Notes
                }, cancellationToken);

                existingKeys.Add((created.Id, urlKey, companyKey, titleKey, row.Status, appliedDate));
                result.ImportedApplications.Add(created);
                result.ImportedCount++;
            }
            catch (Exception ex)
            {
                result.FailedCount++;
                result.Errors.Add($"{row.FileName} ({row.Company} — {row.Title}): {ex.Message}");
            }
        }

        return result;
    }

    private static string NormalizeUrlKey(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return string.Empty;
        }

        return Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)
            ? $"{uri.Scheme}://{uri.Host}{uri.AbsolutePath}".TrimEnd('/').ToLowerInvariant()
            : url.Trim().TrimEnd('/').ToLowerInvariant();
    }

    private static ApplicationResponse MapResponse(DevTrack.Domain.Entities.Application application)
    {
        return new ApplicationResponse
        {
            Id = application.Id,
            JobId = application.JobId,
            Title = application.Job?.Title ?? string.Empty,
            Company = application.Job?.Company ?? string.Empty,
            Location = application.Job?.Location ?? string.Empty,
            Url = application.Job?.Url ?? string.Empty,
            SourcePlatform = string.IsNullOrWhiteSpace(application.SourcePlatform)
                ? (application.Job?.Source ?? "Manual")
                : application.SourcePlatform,
            Status = application.Status,
            AppliedAt = application.AppliedAt,
            UpdatedAt = application.UpdatedAt,
            InterviewDate = application.InterviewDate,
            Notes = application.Notes
        };
    }

    private async Task<Guid> CreateManualJobAsync(
        CreateApplicationRequest request,
        string sourcePlatform,
        CancellationToken cancellationToken)
    {
        var jobId = Guid.NewGuid();
        var job = new Job
        {
            Id = jobId,
            ExternalId = jobId.ToString(),
            Source = sourcePlatform,
            Title = request.Title!.Trim(),
            Company = request.Company!.Trim(),
            Location = string.IsNullOrWhiteSpace(request.Location) ? "Not specified" : request.Location.Trim(),
            Url = request.Url?.Trim() ?? string.Empty,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.UpsertJobAsync(job, cancellationToken);
        return job.Id;
    }

    private async Task<Guid> EnsureJobExistsAsync(
        CreateApplicationRequest request,
        string sourcePlatform,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.Company) ||
            string.IsNullOrWhiteSpace(request.Location) ||
            string.IsNullOrWhiteSpace(request.Url))
        {
            return request.JobId;
        }

        var job = new Job
        {
            Id = request.JobId,
            ExternalId = request.JobId.ToString(),
            Source = sourcePlatform,
            Title = request.Title,
            Company = request.Company,
            Location = request.Location,
            Url = request.Url,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.UpsertJobAsync(job, cancellationToken);
        return job.Id;
    }

    private static DateTime? NormalizeUtc(DateTime? value)
    {
        if (!value.HasValue)
        {
            return null;
        }

        var dt = value.Value;
        return dt.Kind switch
        {
            DateTimeKind.Utc => dt,
            DateTimeKind.Local => dt.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dt, DateTimeKind.Utc)
        };
    }

    private static DateTime? NormalizeInterviewDate(DateTime? interviewDate)
    {
        return NormalizeUtc(interviewDate);
    }
}
