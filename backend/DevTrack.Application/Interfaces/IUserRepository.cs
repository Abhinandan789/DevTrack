using DevTrack.Domain.Entities;

namespace DevTrack.Application.Interfaces;

/// <summary>
/// Persistence contract for users, saved jobs, saved searches and profiles.
/// </summary>
public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email);

    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task AddAsync(User user, CancellationToken cancellationToken);

    Task UpsertJobAsync(Job job, CancellationToken cancellationToken);
    Task CreateJobAsync(Job job, CancellationToken cancellationToken);
    Task SaveJobAsync(Guid userId, SavedJob job, CancellationToken cancellationToken);
    Task<List<SavedJob>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken);
    Task<bool> RemoveSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken);

    Task<List<SavedSearch>> GetSavedSearchesAsync(Guid userId, CancellationToken cancellationToken);
    Task AddSavedSearchAsync(SavedSearch search, CancellationToken cancellationToken);
    Task<bool> RemoveSavedSearchAsync(Guid userId, Guid searchId, CancellationToken cancellationToken);

    Task<UserProfile?> GetProfileAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// Returns only the resume metadata (file name, content type, updated at)
    /// without loading the stored file bytes.
    /// </summary>
    Task<UserProfile?> GetProfileMetaAsync(Guid userId, CancellationToken cancellationToken);
    Task UpsertProfileAsync(UserProfile profile, CancellationToken cancellationToken);
    Task UpsertProfileDetailsAsync(UserProfile profile, CancellationToken cancellationToken);
    Task<bool> RemoveProfileAsync(Guid userId, CancellationToken cancellationToken);
}
