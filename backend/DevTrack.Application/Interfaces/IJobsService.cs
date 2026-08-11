using DevTrack.Application.DTOs.Common;
using DevTrack.Application.DTOs.Jobs;

namespace DevTrack.Application.Interfaces
{
    public interface IJobsService
    {
        Task<PagedResult<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);

        Task<List<SavedJobResponse>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken = default);

        Task<SavedJobResponse> SaveJobAsync(Guid userId, SaveJobRequest request, CancellationToken cancellationToken = default);

        Task DeleteSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken = default);
    }
}
