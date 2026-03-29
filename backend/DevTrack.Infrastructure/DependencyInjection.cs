using DevTrack.Application.Interfaces;
using DevTrack.Infrastructure.Data;
using DevTrack.Infrastructure.Repositories;
using DevTrack.Infrastructure.Services.Auth;
using DevTrack.Infrastructure.Services.Jobs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DevTrack.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(configuration.GetConnectionString("DefaultConnection")));

        var remoteJobsBaseUrl = configuration["RemoteJobsApi:BaseUrl"]
            ?? throw new InvalidOperationException("RemoteJobsApi:BaseUrl is not configured.");

        var timeoutSeconds = int.TryParse(configuration["RemoteJobsApi:TimeoutSeconds"], out var parsedTimeoutSeconds)
            ? parsedTimeoutSeconds
            : 15;

        services.AddHttpClient<IJobProvider, RemoteJobsApiProvider>(client =>
        {
            client.BaseAddress = new Uri(remoteJobsBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
        });

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IApplicationRepository, ApplicationRepository>();
        services.AddScoped<ITokenService, JwtTokenService>();

        return services;
    }
}
