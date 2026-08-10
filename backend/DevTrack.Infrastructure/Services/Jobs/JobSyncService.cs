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
        var request = new Application.DTOs.Jobs.JobSearchRequest { Keyword = string.Empty, Page = "1" };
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

        _logger.LogInformation("Job sync complete: {Added} added, {Updated} updated, {Total} fetched.", added, updated, jobs.Count);

        return jobs.Count;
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
