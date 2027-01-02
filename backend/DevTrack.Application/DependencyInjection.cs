using DevTrack.Application.Services.Imports;
using Microsoft.Extensions.DependencyInjection;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Auth;
using DevTrack.Application.Services.Jobs;
using DevTrack.Application.Services.Application;
using DevTrack.Application.Services.Profile;
using DevTrack.Application.Services.Reminders;
using DevTrack.Application.Services.SavedSearches;

namespace DevTrack.Application;

/// <summary>
/// Registers application-layer services (auth, jobs, applications, reminders).
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IJobsService, JobsService>();
        services.AddScoped<IApplicationService, ApplicationService>();
        services.AddScoped<ISavedSearchService, SavedSearchService>();
        services.AddScoped<IReminderService, ReminderService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<IInboundImportService, InboundImportService>();

        return services;
    }
}
