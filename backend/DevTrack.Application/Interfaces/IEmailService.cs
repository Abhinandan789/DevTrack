namespace DevTrack.Application.Interfaces;

/// <summary>
/// Minimal transactional email abstraction. Implementations should be
/// idempotent to call and gracefully report failure instead of throwing.
/// </summary>
/// <summary>
/// Email delivery contract. Implementations may skip sending gracefully
/// when no provider key is configured.
/// </summary>
public interface IEmailService
{
    /// <summary>True when the service has the credentials needed to actually send mail.</summary>
    bool IsConfigured { get; }

    /// <summary>Sends a single email. Returns true when the provider accepted it.</summary>
    Task<bool> SendAsync(
        string to,
        string subject,
        string htmlBody,
        EmailAttachment? attachment = null,
        CancellationToken cancellationToken = default);
}

/// <summary>
/// A file to attach to an email (e.g. the user's resume).
/// </summary>
public sealed record EmailAttachment(string FileName, string ContentType, byte[] Data);
