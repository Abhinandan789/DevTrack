using System.Security.Cryptography;
using System.Text;
using DevTrack.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace DevTrack.Infrastructure.Services.Email;

/// <summary>
/// Verifies Resend (Svix) webhook signatures using HMAC-SHA256 with constant-time
/// comparison and a 5-minute replay tolerance window.
/// </summary>
public class SvixWebhookVerifier : IWebhookSignatureVerifier
{
    private const int ReplayToleranceSeconds = 300;
    private readonly byte[]? _secretBytes;

    public SvixWebhookVerifier(IConfiguration configuration)
    {
        var configuredSecret = configuration["Resend:WebhookSecret"];
        var rawSecret = !string.IsNullOrWhiteSpace(configuredSecret)
            ? configuredSecret
            : Environment.GetEnvironmentVariable("RESEND_WEBHOOK_SECRET");

        if (string.IsNullOrWhiteSpace(rawSecret))
        {
            return;
        }

        var trimmed = rawSecret.Trim();
        var base64Part = trimmed.StartsWith("whsec_", StringComparison.Ordinal)
            ? trimmed["whsec_".Length..]
            : trimmed;

        try
        {
            _secretBytes = Convert.FromBase64String(base64Part);
        }
        catch (FormatException)
        {
            _secretBytes = Encoding.UTF8.GetBytes(trimmed);
        }
    }

    public bool IsConfigured => _secretBytes is { Length: > 0 };

    public bool Verify(string rawBody, string? svixId, string? svixTimestamp, string? svixSignature)
    {
        if (!IsConfigured ||
            string.IsNullOrWhiteSpace(svixId) ||
            string.IsNullOrWhiteSpace(svixTimestamp) ||
            string.IsNullOrWhiteSpace(svixSignature))
        {
            return false;
        }

        if (!long.TryParse(svixTimestamp, out var unixSeconds))
        {
            return false;
        }

        var age = Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - unixSeconds);
        if (age > ReplayToleranceSeconds)
        {
            return false;
        }

        var signedContent = $"{svixId}.{svixTimestamp}.{rawBody}";
        using var hmac = new HMACSHA256(_secretBytes!);
        var computed = hmac.ComputeHash(Encoding.UTF8.GetBytes(signedContent));

        // svix-signature can contain multiple space-separated "v1,<base64>" entries during secret rotation.
        foreach (var part in svixSignature.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            var segments = part.Split(',', 2);
            if (segments.Length != 2 || !string.Equals(segments[0], "v1", StringComparison.Ordinal))
            {
                continue;
            }

            try
            {
                var provided = Convert.FromBase64String(segments[1]);
                if (provided.Length == computed.Length &&
                    CryptographicOperations.FixedTimeEquals(provided, computed))
                {
                    return true;
                }
            }
            catch (FormatException)
            {
                continue;
            }
        }

        return false;
    }
}
