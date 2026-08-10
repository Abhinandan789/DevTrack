namespace DevTrack.Application.Interfaces;

/// <summary>
/// Caches job listings from the live providers into the local database so
/// searches stay fast and work even when an upstream API is flaky.
/// </summary>
public interface IJobSyncService
{
    Task<int> SyncJobsAsync(CancellationToken cancellationToken = default);
}
