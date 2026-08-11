using DevTrack.Application.Services.Jobs;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace DevTrack.API.Workers;

/// <summary>
/// One-time legacy-data cleanup: job rows stored before the providers started
/// cleaning text still contain raw HTML entities and mojibake. Runs shortly
/// after startup, is idempotent (already-clean rows are left unchanged), and
/// exits after a single pass.
/// </summary>
public class JobTextCleanupWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<JobTextCleanupWorker> _logger;

    public JobTextCleanupWorker(IServiceScopeFactory scopeFactory, ILogger<JobTextCleanupWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Let the app boot and migrations apply before touching the database.
        await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var candidates = await context.Jobs
                .Where(job =>
                    job.Title.Contains('&') ||
                    job.Company.Contains('&') ||
                    (job.Description != null && (job.Description.Contains('&') || job.Description.Contains('<'))))
                .ToListAsync(stoppingToken);

            var changed = 0;

            foreach (var job in candidates)
            {
                var cleanTitle = JobTextCleaner.CleanField(job.Title);
                var cleanCompany = JobTextCleaner.CleanField(job.Company);
                var cleanLocation = JobTextCleaner.CleanField(job.Location);
                var cleanDescription = JobTextCleaner.CleanDescription(job.Description);
                var cleanTags = JobTextCleaner.CleanField(job.Tags);
                var cleanCategory = JobTextCleaner.CleanField(job.Category);

                if (cleanTitle == job.Title &&
                    cleanCompany == job.Company &&
                    cleanLocation == job.Location &&
                    cleanDescription == job.Description &&
                    cleanTags == job.Tags &&
                    cleanCategory == job.Category)
                {
                    continue;
                }

                job.Title = cleanTitle;
                job.Company = cleanCompany;
                job.Location = cleanLocation;
                job.Description = cleanDescription;
                job.Tags = cleanTags;
                job.Category = cleanCategory;
                changed++;
            }

            if (changed > 0)
            {
                await context.SaveChangesAsync(stoppingToken);
            }

            _logger.LogInformation("Job text cleanup finished: {Changed} of {Total} legacy rows cleaned.", changed, candidates.Count);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Shutting down; nothing to do.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Job text cleanup failed. Rows will be cleaned on the next startup.");
        }
    }
}
