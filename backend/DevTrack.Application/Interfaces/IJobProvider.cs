using DevTrack.Application.DTOs.Jobs;

namespace DevTrack.Application.Interfaces
{
    public interface IJobProvider
    {
        Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);
    }
}
