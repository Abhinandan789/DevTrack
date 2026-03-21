using DevTrack.Application.DTOs.Jobs;
using System;

namespace DevTrack.Application.Interfaces
{
    public interface IJobsService
    {
        Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);

        Task<JobResponse> GetJobByIdAsync(Guid id, CancellationToken cancellationToken = default);

        Task<List<SavedJobResponse>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken = default);

        Task<SavedJobResponse> SaveJobAsync(Guid userId, SaveJobRequest request, CancellationToken cancellationToken = default);

        Task DeleteSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken = default);
    }
}
