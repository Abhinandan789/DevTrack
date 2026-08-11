using DevTrack.Application.DTOs.Common;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;

namespace DevTrack.Application.Services.Jobs
{
    /// <summary>
    /// Orchestrates job search, saving and shortlisting.
    /// </summary>
    public class JobsService : IJobsService
    {
        private readonly IJobProvider _jobProvider;
        private readonly IUserRepository _userRepository;

        public JobsService(IJobProvider jobProvider, IUserRepository userRepository)
        {
            _jobProvider = jobProvider;
            _userRepository = userRepository;
        }

        public async Task<List<SavedJobResponse>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken = default)
        {
            var jobs = await _userRepository.GetSavedJobsAsync(userId, cancellationToken);

            return jobs.Select(sj => new SavedJobResponse
            {
                Id = sj.Id,
                JobId = sj.JobId,
                Title = sj.Job.Title,
                Company = sj.Job.Company,
                Location = sj.Job.Location,
                Url = sj.Job.Url,
                Source = sj.Job.Source,
                Salary = sj.Job.Salary ?? string.Empty,
                Tags = ParseTags(sj.Job.Tags),
                PostedDate = sj.Job.PostedDate,
                SavedAt = sj.SavedAt
            }).ToList();

        }

        public async Task<SavedJobResponse> SaveJobAsync(Guid userId, SaveJobRequest request, CancellationToken cancellationToken = default)
        {
            if (userId == Guid.Empty)
            {
                throw new ArgumentException("userId must be provided.", nameof(userId));
            }

            if (request.JobId == Guid.Empty)
            {
                throw new ArgumentException("jobId must be provided.", nameof(request.JobId));
            }

            // Persist the job first so the saved-job insert always has a valid FK target.
            var job = new Job
            {
                Id = request.JobId,
                ExternalId = request.JobId.ToString(),
                Source = string.IsNullOrWhiteSpace(request.Source) ? "Unknown" : request.Source,
                Title = request.Title,
                Company = request.Company,
                Location = request.Location,
                Url = request.Url,
                Salary = request.Salary,
                Tags = request.Tags is { Count: > 0 } ? string.Join(",", request.Tags) : null,
                PostedDate = request.PostedDate,
                Description = request.Description,
                Category = request.Category,
                CreatedAt = DateTime.UtcNow
            };

            await _userRepository.UpsertJobAsync(job, cancellationToken).ConfigureAwait(false);

            var savedJob = new SavedJob
            {
                UserId = userId,
                JobId = request.JobId,
                SavedAt = DateTime.UtcNow
            };

            await _userRepository.SaveJobAsync(userId, savedJob, cancellationToken).ConfigureAwait(false);

            return new SavedJobResponse
            {
                Id = savedJob.Id,
                JobId = savedJob.JobId,
                Title = request.Title,
                Company = request.Company,
                Location = request.Location,
                Url = request.Url,
                Source = request.Source ?? string.Empty,
                Salary = request.Salary ?? string.Empty,
                Tags = request.Tags ?? new List<string>(),
                PostedDate = request.PostedDate,
                SavedAt = savedJob.SavedAt
            };
        }

        /// <summary>
        /// Fetches the aggregated feed and returns one page of results. The
        /// providers must still fetch the full (filtered) set, but the API
        /// contract only ships the requested page plus total counts.
        /// </summary>
        public async Task<PagedResult<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
        {
            var all = await _jobProvider.SearchJobsAsync(jobsearch, cancellationToken).ConfigureAwait(false);

            var page = int.TryParse(jobsearch.Page, out var parsedPage) ? parsedPage : 1;
            if (page < 1)
            {
                page = 1;
            }

            var pageSize = jobsearch.PageSize > 0 ? jobsearch.PageSize : 12;
            var totalPages = Math.Max(1, (int)Math.Ceiling(all.Count / (double)pageSize));

            var items = all
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList();

            return new PagedResult<JobResponse>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                Total = all.Count,
                TotalPages = totalPages
            };
        }

        private static List<string> ParseTags(string? tags)
        {
            if (string.IsNullOrWhiteSpace(tags))
            {
                return new List<string>();
            }

            return tags.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Where(tag => !string.IsNullOrWhiteSpace(tag))
                .ToList();
        }

        public async Task DeleteSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken)
        {

            if (userId == Guid.Empty)
            {
                throw new ArgumentException("userId must be provided.", nameof(userId));
            }

            if (jobId == Guid.Empty)
            {
                throw new ArgumentException("jobId must be provided.", nameof(jobId));
            }

            var user = await _userRepository.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
            if (user == null)
            {
                throw new KeyNotFoundException($"User with id '{userId}' was not found.");
            }

            var removed = await _userRepository.RemoveSavedJobAsync(userId, jobId, cancellationToken).ConfigureAwait(false);
            if (!removed)
            {
                throw new InvalidOperationException($"Failed to remove saved job '{jobId}' for user '{userId}'.");
            }
        }
    }
}
