using DevTrack.Application.Interfaces;
using DevTrack.Infrastructure.Data;
using DevTrack.Infrastructure.Repositories;
using DevTrack.Infrastructure.Services.Auth;
using DevTrack.Infrastructure.Services.Jobs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Web;

namespace DevTrack.Infrastructure;

/// <summary>
/// Registers infrastructure services (EF Core, job providers, email, parsers).
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = BuildPostgresConnectionString(configuration);

        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(connectionString));

        var remoteJobsBaseUrl = configuration["RemoteJobsApi:BaseUrl"]
            ?? throw new InvalidOperationException("RemoteJobsApi:BaseUrl is not configured.");
        var remoteOkBaseUrl = configuration["RemoteOkApi:BaseUrl"]
            ?? throw new InvalidOperationException("RemoteOkApi:BaseUrl is not configured.");
        var arbeitnowBaseUrl = configuration["ArbeitnowApi:BaseUrl"]
            ?? throw new InvalidOperationException("ArbeitnowApi:BaseUrl is not configured.");
        var adzunaBaseUrl = configuration["AdzunaApi:BaseUrl"]
            ?? throw new InvalidOperationException("AdzunaApi:BaseUrl is not configured.");

        var timeoutSeconds = int.TryParse(configuration["RemoteJobsApi:TimeoutSeconds"], out var parsedTimeoutSeconds)
            ? parsedTimeoutSeconds
            : 15;

        services.AddHttpClient<RemoteJobsApiProvider>(client =>
        {
            client.BaseAddress = new Uri(remoteJobsBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
        });
        services.AddHttpClient<RemoteOkApiProvider>(client =>
        {
            client.BaseAddress = new Uri(remoteOkBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
        });
        services.AddHttpClient<ArbeitnowApiProvider>(client =>
        {
            client.BaseAddress = new Uri(arbeitnowBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
        });
        services.AddHttpClient<AdzunaApiProvider>(client =>
        {
            client.BaseAddress = new Uri(adzunaBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
        });
        services.AddScoped<IJobProvider, CompositeJobProvider>();
        services.AddScoped<IJobSyncService, JobSyncService>();

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IApplicationRepository, ApplicationRepository>();
        services.AddScoped<ITokenService, JwtTokenService>();

        // Local heuristic resume parser; swap in an API-backed IResumeParser later.
        services.AddScoped<IResumeParser, Services.Profile.HeuristicResumeParser>();

        // Resend email provider (optional; reminders skip gracefully without a key).
        services.AddHttpClient<DevTrack.Infrastructure.Services.Email.ResendEmailService>(client =>
        {
            client.BaseAddress = new Uri("https://api.resend.com/");
            // Generous timeout: follow-up digests may carry a base64-encoded
            // resume attachment (up to ~6.7 MB of JSON).
            client.Timeout = TimeSpan.FromSeconds(45);
        });
        services.AddScoped<IEmailService, DevTrack.Infrastructure.Services.Email.ResendEmailService>();

        return services;
    }

    private static string BuildPostgresConnectionString(IConfiguration configuration)
    {
        var rawConnectionString =
            Environment.GetEnvironmentVariable("DATABASE_URL") ??
            Environment.GetEnvironmentVariable("DATABASE_URL", EnvironmentVariableTarget.User) ??
            Environment.GetEnvironmentVariable("DATABASE_URL", EnvironmentVariableTarget.Machine);

        if (string.IsNullOrWhiteSpace(rawConnectionString))
        {
            rawConnectionString = configuration.GetConnectionString("DefaultConnection");
        }

        if (string.IsNullOrWhiteSpace(rawConnectionString))
        {
            throw new InvalidOperationException("DefaultConnection or DATABASE_URL must be configured.");
        }

        var normalizedConnectionString = TryConvertDatabaseUrl(rawConnectionString);
        var builder = new NpgsqlConnectionStringBuilder(normalizedConnectionString)
        {
            Pooling = true
        };

        // Only upgrade when the value is the implicit default (Prefer). An
        // explicit sslmode=disable is respected so local databases without
        // TLS (e.g. the bundled docker-compose Postgres) can be used.
        if (builder.SslMode == SslMode.Prefer)
        {
            builder.SslMode = SslMode.Require;
        }

        if (builder.Timeout <= 0)
        {
            builder.Timeout = 15;
        }

        if (builder.CommandTimeout <= 0)
        {
            builder.CommandTimeout = 30;
        }

        if (builder.MaxPoolSize <= 0)
        {
            builder.MaxPoolSize = 20;
        }

        if (builder.KeepAlive <= 0)
        {
            builder.KeepAlive = 30;
        }

        return builder.ConnectionString;
    }

    private static string TryConvertDatabaseUrl(string connectionStringOrUrl)
    {
        if (!Uri.TryCreate(connectionStringOrUrl, UriKind.Absolute, out var uri) ||
            (uri.Scheme != "postgres" && uri.Scheme != "postgresql"))
        {
            return connectionStringOrUrl;
        }

        var userInfo = uri.UserInfo.Split(':', 2);
        var username = userInfo.Length > 0 ? Uri.UnescapeDataString(userInfo[0]) : string.Empty;
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
        var database = uri.AbsolutePath.Trim('/');

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = database,
            Username = username,
            Password = password
        };

        ApplyDatabaseUrlQueryOptions(builder, uri.Query);

        return builder.ConnectionString;
    }

    private static void ApplyDatabaseUrlQueryOptions(NpgsqlConnectionStringBuilder builder, string queryString)
    {
        if (string.IsNullOrWhiteSpace(queryString))
        {
            return;
        }

        var query = HttpUtility.ParseQueryString(queryString);
        foreach (var key in query.AllKeys.Where(static key => !string.IsNullOrWhiteSpace(key)))
        {
            var value = query[key!];
            if (string.IsNullOrWhiteSpace(value))
            {
                continue;
            }

            var normalizedKey = key!
                .Replace("-", string.Empty)
                .Replace("_", string.Empty)
                .ToLowerInvariant();

            switch (normalizedKey)
            {
                case "sslmode":
                    builder["SSL Mode"] = value;
                    break;
                case "trustservercertificate":
                    builder["Trust Server Certificate"] = value;
                    break;
                case "rootcertificate":
                    builder["Root Certificate"] = value;
                    break;
                case "pooling":
                    builder["Pooling"] = value;
                    break;
                case "timeout":
                    builder["Timeout"] = value;
                    break;
                case "commandtimeout":
                    builder["Command Timeout"] = value;
                    break;
                case "maxpoolsize":
                    builder["Maximum Pool Size"] = value;
                    break;
                case "minpoolsize":
                    builder["Minimum Pool Size"] = value;
                    break;
                case "keepalive":
                    builder["Keepalive"] = value;
                    break;
                case "channelbinding":
                    builder["Channel Binding"] = value;
                    break;
                default:
                    break;
            }
        }
    }
}
