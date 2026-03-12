using Microsoft.Extensions.DependencyInjection;

namespace DevTrack.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        return services;
    }
}
