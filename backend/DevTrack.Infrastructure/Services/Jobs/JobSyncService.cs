using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Pulls jobs from the composite provider and upserts them into the local
/// database, keyed by the provider-generated deterministic id.
/// </summary>
public class JobSyncService : IJobSyncService
{
    private readonly IJobProvider _jobProvider;
    private readonly AppDbContext _context;
    private readonly ILogger<JobSyncService> _logger;

    public JobSyncService(IJobProvider jobProvider, AppDbContext context, ILogger<JobSyncService> logger)
    {
        _jobProvider = jobProvider;
        _context = context;
        _logger = logger;
    }

    public async Task<int> SyncJobsAsync(CancellationToken cancellationToken = default)
    {
        var request = new Application.DTOs.Jobs.JobSearchRequest
        {
            Keyword = string.Empty,
            Page = "1",
            IsBackgroundSync = true
        };
        var jobs = await _jobProvider.SearchJobsAsync(request, cancellationToken);

        var ids = jobs.Select(job => job.Id).ToList();
        var existing = await _context.Jobs
            .Where(job => ids.Contains(job.Id))
            .ToDictionaryAsync(job => job.Id, cancellationToken);

        var added = 0;
        var updated = 0;

        foreach (var job in jobs)
        {
            if (existing.TryGetValue(job.Id, out var current))
            {
                current.Title = job.Title;
                current.Company = job.Company;
                current.Location = job.Location;
                current.Url = job.Url;
                current.Source = job.Source;
                current.Salary = job.Salary;
                current.Tags = job.Tags.Count > 0 ? string.Join(",", job.Tags) : null;
                current.PostedDate = job.PostedDate;
                current.Description = job.Description;
                current.Category = job.Category;
                updated++;
            }
            else
            {
                _context.Jobs.Add(ToEntity(job));
                added++;
            }
        }

        if (added > 0 || updated > 0)
        {
            await _context.SaveChangesAsync(cancellationToken);
        }

        var pruned = await PruneStaleJobsAsync(cancellationToken);

        _logger.LogInformation("Job sync complete: {Added} added, {Updated} updated, {Total} fetched, {Pruned} pruned.", added, updated, jobs.Count, pruned);

        return jobs.Count;
    }

    /// <summary>
    /// Removes cached jobs older than 30 days that are not referenced by any
    /// saved job or application, keeping the cache table from growing forever.
    /// </summary>
    private async Task<int> PruneStaleJobsAsync(CancellationToken cancellationToken)
    {
        var cutoff = DateTime.UtcNow.AddDays(-30);

        var staleIds = await _context.Jobs
            .Where(job => job.CreatedAt < cutoff)
            .Where(job => !job.SavedByUsers.Any())
            .Where(job => !job.Applications.Any())
            .Select(job => job.Id)
            .ToListAsync(cancellationToken);

        if (staleIds.Count == 0)
        {
            return 0;
        }

        await _context.Jobs.Where(job => staleIds.Contains(job.Id)).ExecuteDeleteAsync(cancellationToken);

        return staleIds.Count;
    }

    private static Job ToEntity(Application.DTOs.Jobs.JobResponse job)
    {
        return new Job
        {
            Id = job.Id,
            ExternalId = job.Id.ToString(),
            Source = string.IsNullOrWhiteSpace(job.Source) ? "Unknown" : job.Source,
            Title = job.Title,
            Company = job.Company,
            Location = job.Location,
            Url = job.Url,
            Salary = job.Salary,
            Tags = job.Tags.Count > 0 ? string.Join(",", job.Tags) : null,
            PostedDate = job.PostedDate,
            Description = job.Description,
            Category = job.Category,
            CreatedAt = DateTime.UtcNow
        };
    }
}
