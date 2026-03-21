using DevTrack.Application.DTOs.Jobs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace DevTrack.Application.Interfaces
{
    public interface IJobProvider
    {
        Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);

        Task<JobResponse> GetJobByIdAsync(Guid id, CancellationToken cancellationToken = default);
    }
}
