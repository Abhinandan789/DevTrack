using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;

namespace DevTrack.Infrastructure.Services.Jobs;

public class CompositeJobProvider : IJobProvider
{
    private readonly RemoteJobsApiProvider _remotiveProvider;
    private readonly RemoteOkApiProvider _remoteOkProvider;

    public CompositeJobProvider(
        RemoteJobsApiProvider remotiveProvider,
        RemoteOkApiProvider remoteOkProvider)
    {
        _remotiveProvider = remotiveProvider;
        _remoteOkProvider = remoteOkProvider;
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

    public Task<JobResponse> GetJobByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        throw new NotSupportedException("Direct job lookup is not supported by the aggregated jobs provider.");
    }

    private static async Task<List<JobResponse>> SafeSearchAsync(
        IJobProvider provider,
        JobSearchRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            return await provider.SearchJobsAsync(request, cancellationToken);
        }
        catch
        {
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
