using DevTrack.Domain.Entities;

namespace DevTrack.Application.Interfaces;

public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email);
    Task AddAsync(User user);

    Task SaveJobAsync(Guid userId, SavedJob job, CancellationToken cancellationToken);
    Task<List<SavedJob>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken);
    Task<bool> RemoveSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken);
}
