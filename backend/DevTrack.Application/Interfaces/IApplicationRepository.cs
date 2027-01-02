using DevTrack.Domain.Entities;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Application.Interfaces;

/// <summary>
/// Persistence contract for job applications, status history, and reminder queries.
/// </summary>
public interface IApplicationRepository
{
    Task<ApplicationEntity> CreateAsync(ApplicationEntity application, CancellationToken cancellationToken);
    Task<List<ApplicationEntity>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken);
    Task<ApplicationEntity?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<ApplicationEntity?> GetByUserIdAndJobIdAsync(Guid userId, Guid jobId, CancellationToken cancellationToken);
    Task<ApplicationEntity> UpdateAsync(ApplicationEntity application, CancellationToken cancellationToken);
    Task DeleteAsync(ApplicationEntity application, CancellationToken cancellationToken);

    Task AddHistoryAsync(ApplicationStatusHistory entry, CancellationToken cancellationToken);
    Task<List<ApplicationStatusHistory>> GetHistoryAsync(Guid applicationId, CancellationToken cancellationToken);

    /// <summary>
    /// Applications in the Interview stage whose interview falls within the given
    /// UTC window and that have not yet had a reminder sent for this interview.
    /// </summary>
    Task<List<ApplicationEntity>> GetInterviewRemindersDueAsync(DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken);

    /// <summary>
    /// Applications still in the Applied stage that were applied before the given
    /// UTC cutoff and have not yet received a follow-up nudge email.
    /// </summary>
    Task<List<ApplicationEntity>> GetFollowUpRemindersDueAsync(DateTime appliedBeforeUtc, CancellationToken cancellationToken);

    /// <summary>Bulk-persists reminder timestamps without returning updated entities.</summary>
    Task MarkRemindersSentAsync(IReadOnlyCollection<ApplicationEntity> applications, CancellationToken cancellationToken);
}
