using Microsoft.Extensions.DependencyInjection;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Auth;
using DevTrack.Application.Services.Jobs;
using DevTrack.Application.Services.Application;

namespace DevTrack.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IJobsService, JobsService>();
        services.AddScoped<IApplicationService, ApplicationService>();

        return services;
    }
}
