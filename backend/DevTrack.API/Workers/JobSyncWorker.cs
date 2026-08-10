using DevTrack.Application.Interfaces;

namespace DevTrack.API.Workers;

/// <summary>
/// Periodically caches job listings from the live providers into the local
/// database. Interval is configurable via JobSync:IntervalMinutes (default 60).
/// </summary>
public class JobSyncWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<JobSyncWorker> _logger;
    private readonly TimeSpan _interval;

    public JobSyncWorker(IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<JobSyncWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;

        var minutes = configuration.GetValue("JobSync:IntervalMinutes", 60);
        _interval = TimeSpan.FromMinutes(Math.Clamp(minutes, 5, 1440));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Job sync worker started. Interval: {Interval}.", _interval);

        // Give the app a moment to boot and apply migrations before the first
        // sync so a fresh deployment doesn't churn through providers on start.
        await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var syncService = scope.ServiceProvider.GetRequiredService<IJobSyncService>();
                var synced = await syncService.SyncJobsAsync(stoppingToken);
                _logger.LogInformation("Job sync cycle finished: {Synced} jobs.", synced);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Job sync cycle failed.");
            }

            await Task.Delay(_interval, stoppingToken);
        }
    }
}
