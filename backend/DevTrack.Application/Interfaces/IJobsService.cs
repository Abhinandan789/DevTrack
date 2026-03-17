using DevTrack.Application.DTOs.Jobs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Threading;
using DevTrack.Domain.Entities;

namespace DevTrack.Application.Interfaces
{
    public interface IJobsService
    {
        Task<List<JobResponse>> SearchJobs(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);

        Task<JobResponse> GetJobById(Guid id, CancellationToken cancellationToken = default);

        Task<List<SavedJobResponse>> GetSavedJob(Guid userId, JobSearchRequest jobSearch, CancellationToken cancellationToken = default);

        Task<SavedJobResponse> SaveJob(Guid userId, SaveJobRequest request, CancellationToken cancellationToken = default);

        Task DeleteSavedJob(Guid userId, Guid jobId, CancellationToken cancellationToken = default);
    }
}
