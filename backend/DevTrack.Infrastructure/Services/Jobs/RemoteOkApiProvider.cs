using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;

namespace DevTrack.Infrastructure.Services.Jobs;

public class RemoteOkApiProvider : IJobProvider
{
    private const string SourceName = "Remote OK";
    private readonly HttpClient _httpClient;

    public RemoteOkApiProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        HttpResponseMessage response;
        try
        {
            response = await _httpClient.GetAsync("api", cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new InvalidOperationException("Failed to reach the Remote OK API.", ex);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException($"Remote OK API request failed with status code {(int)response.StatusCode}.");
            }

            var payload = await response.Content.ReadFromJsonAsync<List<RemoteOkJob>>(cancellationToken: cancellationToken);
            if (payload is null)
            {
                throw new InvalidOperationException("Remote OK API returned an invalid response.");
            }

            var normalizedKeyword = (jobsearch.Keyword ?? string.Empty).Trim();

            return payload
                .Where(job => !string.IsNullOrWhiteSpace(job.Id))
                .Where(job => MatchesKeyword(job, normalizedKeyword))
                .Select(MapToJobResponse)
                .ToList();
        }
    }

    public Task<JobResponse> GetJobByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        throw new NotSupportedException("Direct job lookup is not supported by the configured Remote OK provider.");
    }

    private static bool MatchesKeyword(RemoteOkJob job, string keyword)
    {
        if (string.IsNullOrWhiteSpace(keyword))
        {
            return true;
        }

        return Contains(job.Position, keyword) ||
               Contains(job.Company, keyword) ||
               Contains(job.Location, keyword) ||
               Contains(job.Description, keyword) ||
               (job.Tags?.Any(tag => Contains(tag, keyword)) ?? false);
    }

    private static bool Contains(string? value, string keyword)
    {
        return !string.IsNullOrWhiteSpace(value) &&
               value.Contains(keyword, StringComparison.OrdinalIgnoreCase);
    }

    private static JobResponse MapToJobResponse(RemoteOkJob job)
    {
        return new JobResponse
        {
            Id = RemoteJobsApiProvider.CreateDeterministicGuid($"{SourceName}:{job.Id}"),
            Title = job.Position ?? string.Empty,
            Company = job.Company ?? string.Empty,
            Location = string.IsNullOrWhiteSpace(job.Location) ? "Remote" : job.Location,
            Url = job.Url ?? job.ApplyUrl ?? string.Empty,
            Source = SourceName
        };
    }

    private sealed class RemoteOkJob
    {
        [JsonPropertyName("id")]
        public string? Id { get; set; }

        [JsonPropertyName("company")]
        public string? Company { get; set; }

        [JsonPropertyName("position")]
        public string? Position { get; set; }

        [JsonPropertyName("location")]
        public string? Location { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("tags")]
        public List<string>? Tags { get; set; }

        [JsonPropertyName("url")]
        public string? Url { get; set; }

        [JsonPropertyName("apply_url")]
        public string? ApplyUrl { get; set; }
    }
}
