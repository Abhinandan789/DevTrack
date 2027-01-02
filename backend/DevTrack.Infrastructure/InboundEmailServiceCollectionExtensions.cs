using DevTrack.Application.DTOs.Imports;
using DevTrack.Application.Interfaces;
using DevTrack.Infrastructure.Repositories;
using DevTrack.Infrastructure.Services.Email;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DevTrack.Infrastructure;

/// <summary>
/// Registers Phase 2 Resend inbound email webhook and /imports review queue dependencies.
/// </summary>
public static class InboundEmailServiceCollectionExtensions
{
    public static IServiceCollection AddInboundEmailImports(this IServiceCollection services, IConfiguration configuration)
    {
        var configuredDomain = configuration["Resend:InboundDomain"];
        var inboundDomain = !string.IsNullOrWhiteSpace(configuredDomain)
            ? configuredDomain
            : Environment.GetEnvironmentVariable("RESEND_INBOUND_DOMAIN") ?? string.Empty;

        services.AddSingleton(new InboundEmailOptions
        {
            InboundDomain = inboundDomain.Trim().ToLowerInvariant()
        });

        services.AddScoped<IInboundImportRepository, InboundImportRepository>();
        services.AddSingleton<IWebhookSignatureVerifier, SvixWebhookVerifier>();

        services.AddHttpClient<ResendInboundClient>(client =>
        {
            client.BaseAddress = new Uri("https://api.resend.com/");
            client.Timeout = TimeSpan.FromSeconds(20);
        });
        services.AddScoped<IResendInboundClient, ResendInboundClient>();

        return services;
    }
}
