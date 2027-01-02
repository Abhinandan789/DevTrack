using System.Net.Http.Headers;
using System.Text.Json;
using DevTrack.Application.DTOs.Imports;
using DevTrack.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Email;

/// <summary>
/// Fetches full received email payloads from Resend's Receiving API
/// (GET https://api.resend.com/emails/receiving/{id}).
/// </summary>
public class ResendInboundClient : IResendInboundClient
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<ResendInboundClient> _logger;
    private readonly string? _apiKey;

    public ResendInboundClient(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<ResendInboundClient> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        var configuredKey = configuration["Resend:ApiKey"];
        _apiKey = !string.IsNullOrWhiteSpace(configuredKey)
            ? configuredKey
            : Environment.GetEnvironmentVariable("RESEND_API_KEY");
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<ReceivedEmailPayload?> GetReceivedEmailAsync(
        string emailId,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(emailId))
        {
            return null;
        }

        try
        {
            using var request = new HttpRequestMessage(
                HttpMethod.Get,
                $"emails/receiving/{Uri.EscapeDataString(emailId)}");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);

            using var response = await _httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "Resend receiving API returned {StatusCode} for email {EmailId}.",
                    (int)response.StatusCode,
                    emailId);
                return null;
            }

            var json = await response.Content.ReadAsStringAsync(cancellationToken);
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;

            var toList = new List<string>();
            if (root.TryGetProperty("to", out var toProp) && toProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var entry in toProp.EnumerateArray())
                {
                    var addr = entry.GetString();
                    if (!string.IsNullOrWhiteSpace(addr))
                    {
                        toList.Add(addr);
                    }
                }
            }

            DateTime? createdAt = null;
            if (root.TryGetProperty("created_at", out var dateProp) &&
                DateTimeOffset.TryParse(dateProp.GetString(), out var parsedDate))
            {
                createdAt = parsedDate.UtcDateTime;
            }

            return new ReceivedEmailPayload
            {
                Id = root.TryGetProperty("id", out var idProp) ? idProp.GetString() ?? emailId : emailId,
                From = root.TryGetProperty("from", out var fromProp) ? fromProp.GetString() ?? string.Empty : string.Empty,
                To = toList,
                Subject = root.TryGetProperty("subject", out var subjProp) ? subjProp.GetString() ?? string.Empty : string.Empty,
                MessageId = root.TryGetProperty("message_id", out var msgProp) ? msgProp.GetString() : null,
                Text = root.TryGetProperty("text", out var textProp) ? textProp.GetString() : null,
                Html = root.TryGetProperty("html", out var htmlProp) ? htmlProp.GetString() : null,
                CreatedAt = createdAt
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to fetch received email {EmailId} from Resend.", emailId);
            return null;
        }
    }
}
