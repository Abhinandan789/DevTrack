using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Application.Interfaces;

public interface IApplicationRepository
{
    Task<ApplicationEntity> CreateAsync(ApplicationEntity application, CancellationToken cancellationToken);
    Task<List<ApplicationEntity>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken);
    Task<ApplicationEntity?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<ApplicationEntity?> GetByUserIdAndJobIdAsync(Guid userId, Guid jobId, CancellationToken cancellationToken);
    Task<ApplicationEntity> UpdateAsync(ApplicationEntity application, CancellationToken cancellationToken);
    Task DeleteAsync(ApplicationEntity application, CancellationToken cancellationToken);
}
