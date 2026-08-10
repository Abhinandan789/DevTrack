using DevTrack.Application.Interfaces;

namespace DevTrack.API.Workers;

/// <summary>
/// Periodically sends digest emails for upcoming interviews and stale
/// applications. Interval is configurable via Reminders:IntervalMinutes
/// (default 60). Emails are only sent once per application state, so running
/// frequently is safe. Assumes a single instance: items are claimed after
/// sending, so running this worker on multiple replicas could double-send.
/// </summary>
public class ReminderWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ReminderWorker> _logger;
    private readonly TimeSpan _interval;

    public ReminderWorker(IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<ReminderWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;

        var minutes = configuration.GetValue("Reminders:IntervalMinutes", 60);
        _interval = TimeSpan.FromMinutes(Math.Clamp(minutes, 5, 1440));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Reminder worker started. Interval: {Interval}.", _interval);

        // Let the app boot and migrations apply before the first check.
        await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var reminderService = scope.ServiceProvider.GetRequiredService<IReminderService>();
                var sent = await reminderService.SendDueRemindersAsync(stoppingToken);
                _logger.LogInformation("Reminder cycle finished: {Sent} email(s) sent.", sent);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Reminder cycle failed.");
            }

            await Task.Delay(_interval, stoppingToken);
        }
    }
}
