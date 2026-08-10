using DevTrack.Domain.Entities;

namespace DevTrack.Application.Interfaces;

public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email);

    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task AddAsync(User user, CancellationToken cancellationToken);

    Task UpsertJobAsync(Job job, CancellationToken cancellationToken);
    Task SaveJobAsync(Guid userId, SavedJob job, CancellationToken cancellationToken);
    Task<List<SavedJob>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken);
    Task<bool> RemoveSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken);

    Task<List<SavedSearch>> GetSavedSearchesAsync(Guid userId, CancellationToken cancellationToken);
    Task AddSavedSearchAsync(SavedSearch search, CancellationToken cancellationToken);
    Task<bool> RemoveSavedSearchAsync(Guid userId, Guid searchId, CancellationToken cancellationToken);
}
