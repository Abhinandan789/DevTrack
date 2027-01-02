using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DevTrack.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Email;

/// <summary>
/// Sends transactional email through the Resend REST API
/// (POST https://api.resend.com/emails). Requires a free API key configured
/// via Resend:ApiKey (or RESEND_API_KEY). Without a key the service reports
/// itself as unconfigured and skips sending so the rest of the app keeps working.
/// </summary>
public class ResendEmailService : IEmailService
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<ResendEmailService> _logger;
    private readonly string? _apiKey;
    private readonly string _fromEmail;

    public ResendEmailService(HttpClient httpClient, IConfiguration configuration, ILogger<ResendEmailService> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        var configuredKey = configuration["Resend:ApiKey"];
        _apiKey = !string.IsNullOrWhiteSpace(configuredKey)
            ? configuredKey
            : Environment.GetEnvironmentVariable("RESEND_API_KEY");
        var configuredFrom = configuration["Resend:FromEmail"];
        _fromEmail = !string.IsNullOrWhiteSpace(configuredFrom)
            ? configuredFrom
            : "DevTrack <onboarding@resend.dev>";
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<bool> SendAsync(
        string to,
        string subject,
        string htmlBody,
        EmailAttachment? attachment = null,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            _logger.LogInformation("Resend API key is not configured; skipping email to '{To}'.", to);
            return false;
        }

        var request = new ResendEmailRequest
        {
            From = _fromEmail,
            To = [to],
            Subject = subject,
            Html = htmlBody,
            Attachments = attachment is null
                ? null
                : [
                    new ResendAttachment
                    {
                        Filename = attachment.FileName,
                        Content = Convert.ToBase64String(attachment.Data),
                        ContentType = attachment.ContentType
                    }
                ]
        };

        HttpResponseMessage response;
        try
        {
            var httpRequest = new HttpRequestMessage(HttpMethod.Post, "emails")
            {
                Content = JsonContent.Create(request)
            };
            httpRequest.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", _apiKey);

            response = await _httpClient.SendAsync(httpRequest, cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Failed to reach the Resend API while emailing '{To}'.", to);
            return false;
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogError("Resend API rejected email to '{To}' with status {StatusCode}: {Detail}",
                    to, (int)response.StatusCode, detail);
                return false;
            }

            _logger.LogInformation("Email sent to '{To}' via Resend.", to);
            return true;
        }
    }

    private sealed class ResendEmailRequest
    {
        [JsonPropertyName("from")]
        public required string From { get; set; }

        [JsonPropertyName("to")]
        public required string[] To { get; set; }

        [JsonPropertyName("subject")]
        public required string Subject { get; set; }

        [JsonPropertyName("html")]
        public required string Html { get; set; }

        [JsonPropertyName("attachments")]
        public List<ResendAttachment>? Attachments { get; set; }
    }

    private sealed class ResendAttachment
    {
        [JsonPropertyName("filename")]
        public required string Filename { get; set; }

        [JsonPropertyName("content")]
        public required string Content { get; set; }

        [JsonPropertyName("content_type")]
        public required string ContentType { get; set; }
    }
}
