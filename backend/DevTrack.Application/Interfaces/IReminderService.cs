namespace DevTrack.Application.Interfaces;

/// <summary>
/// Finds applications that need a nudge (upcoming interview or an applied role
/// that has gone too long without a reply) and emails each user a digest.
/// </summary>
public interface IReminderService
{
    /// <summary>Returns the number of reminder emails sent.</summary>
    Task<int> SendDueRemindersAsync(CancellationToken cancellationToken = default);
}
