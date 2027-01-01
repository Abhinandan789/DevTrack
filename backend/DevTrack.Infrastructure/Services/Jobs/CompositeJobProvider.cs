using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Jobs;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Merges and de-duplicates results from all configured job providers,
/// applying the tech-only filter when requested.
/// </summary>
public class CompositeJobProvider : IJobProvider
{
    private readonly RemoteJobsApiProvider _remotiveProvider;
    private readonly RemoteOkApiProvider _remoteOkProvider;
    private readonly ArbeitnowApiProvider _arbeitnowProvider;
    private readonly AdzunaApiProvider _adzunaProvider;
    private readonly ILogger<CompositeJobProvider> _logger;

    public CompositeJobProvider(
        RemoteJobsApiProvider remotiveProvider,
        RemoteOkApiProvider remoteOkProvider,
        ArbeitnowApiProvider arbeitnowProvider,
        AdzunaApiProvider adzunaProvider,
        ILogger<CompositeJobProvider> logger)
    {
        _remotiveProvider = remotiveProvider;
        _remoteOkProvider = remoteOkProvider;
        _arbeitnowProvider = arbeitnowProvider;
        _adzunaProvider = adzunaProvider;
        _logger = logger;
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        var providerTasks = new[]
        {
            SafeSearchAsync(_remotiveProvider, jobsearch, cancellationToken),
            SafeSearchAsync(_remoteOkProvider, jobsearch, cancellationToken),
            SafeSearchAsync(_arbeitnowProvider, jobsearch, cancellationToken),
            SafeSearchAsync(_adzunaProvider, jobsearch, cancellationToken),
        };

        var providerResults = await Task.WhenAll(providerTasks);

        var jobs = providerResults
            .SelectMany(static jobs => jobs)
            .Where(job => !string.IsNullOrWhiteSpace(job.Title) && !string.IsNullOrWhiteSpace(job.Url))
            .GroupBy(job => NormalizeUrl(job.Url))
            .Select(group => group.First())
            .OrderByDescending(job => SourcePriority(job.Source))
            .ThenBy(job => job.Title)
            .ToList();

        if (jobsearch.TechOnly)
        {
            jobs = jobs.Where(TechJobFilter.IsTechJob).ToList();
        }

        return jobs;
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
            "Arbeitnow" => 3,
            "Adzuna" => 2,
            "Remote OK" => 1,
            "Remotive" => 0,
            _ => -1
        };
    }
}
