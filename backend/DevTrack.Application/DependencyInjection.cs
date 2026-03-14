using Microsoft.Extensions.DependencyInjection;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Auth;

namespace DevTrack.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();

        return services;
    }
}
