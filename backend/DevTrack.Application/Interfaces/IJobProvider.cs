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
        Task<List<JobResponse>> SearchJobs(JobSearchRequest jobsearch, CancellationToken cancellationToken = default);

        Task<JobResponse> GetJobById(Guid id, CancellationToken cancellationToken = default);
    }
}
