using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Jobs;

public class CompositeJobProvider : IJobProvider
{
    private readonly RemoteJobsApiProvider _remotiveProvider;
    private readonly RemoteOkApiProvider _remoteOkProvider;
    private readonly ILogger<CompositeJobProvider> _logger;

    public CompositeJobProvider(
        RemoteJobsApiProvider remotiveProvider,
        RemoteOkApiProvider remoteOkProvider,
        ILogger<CompositeJobProvider> logger)
    {
        _remotiveProvider = remotiveProvider;
        _remoteOkProvider = remoteOkProvider;
        _logger = logger;
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        var providerTasks = new[]
        {
            SafeSearchAsync(_remotiveProvider, jobsearch, cancellationToken),
            SafeSearchAsync(_remoteOkProvider, jobsearch, cancellationToken),
        };

        var providerResults = await Task.WhenAll(providerTasks);

        return providerResults
            .SelectMany(static jobs => jobs)
            .Where(job => !string.IsNullOrWhiteSpace(job.Title) && !string.IsNullOrWhiteSpace(job.Url))
            .GroupBy(job => NormalizeUrl(job.Url))
            .Select(group => group.First())
            .OrderByDescending(job => SourcePriority(job.Source))
            .ThenBy(job => job.Title)
            .ToList();
    }

    private async Task<List<JobResponse>> SafeSearchAsync(
        IJobProvider provider,
        JobSearchRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            return await provider.SearchJobsAsync(request, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Job provider '{Provider}' failed while searching for '{Keyword}'.", provider.GetType().Name, request.Keyword);
            return [];
        }
    }

    private static string NormalizeUrl(string url)
    {
        return url.Trim().TrimEnd('/').ToLowerInvariant();
    }

    private static int SourcePriority(string? source)
    {
        return source switch
        {
            "Remote OK" => 2,
            "Remotive" => 1,
            _ => 0
        };
    }
}
