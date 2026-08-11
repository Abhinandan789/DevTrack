using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Jobs;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Fetches jobs from the Arbeitnow job board API (free, no API key required).
/// Feed is tech-heavy (sourced from ATS feeds) and includes salary + tags.
/// </summary>
public class ArbeitnowApiProvider : IJobProvider
{
    private const string SourceName = "Arbeitnow";
    private readonly HttpClient _httpClient;

    public ArbeitnowApiProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        HttpResponseMessage response;
        try
        {
            response = await _httpClient.GetAsync("job-board-api", cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new InvalidOperationException("Failed to reach the Arbeitnow API.", ex);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException($"Arbeitnow API request failed with status code {(int)response.StatusCode}.");
            }

            var payload = await response.Content.ReadFromJsonAsync<ArbeitnowResponse>(cancellationToken: cancellationToken);
            if (payload?.Data is null)
            {
                throw new InvalidOperationException("Arbeitnow API returned an invalid response.");
            }

            var normalizedKeyword = (jobsearch.Keyword ?? string.Empty).Trim();

            return payload.Data
                .Where(job => !string.IsNullOrWhiteSpace(job.Title))
                .Where(job => MatchesKeyword(job, normalizedKeyword))
                .Select(MapToJobResponse)
                .ToList();
        }
    }

    private static bool MatchesKeyword(ArbeitnowJob job, string keyword)
    {
        if (string.IsNullOrWhiteSpace(keyword))
        {
            return true;
        }

        return Contains(job.Title, keyword) ||
               Contains(job.CompanyName, keyword) ||
               Contains(job.Location, keyword) ||
               (job.Tags?.Any(tag => Contains(tag, keyword)) ?? false);
    }

    private static bool Contains(string? value, string keyword)
    {
        return !string.IsNullOrWhiteSpace(value) &&
               value.Contains(keyword, StringComparison.OrdinalIgnoreCase);
    }

    private static JobResponse MapToJobResponse(ArbeitnowJob job)
    {
        return new JobResponse
        {
            Id = RemoteJobsApiProvider.CreateDeterministicGuid($"{SourceName}:{job.Slug}"),
            Title = JobTextCleaner.CleanField(job.Title),
            Company = JobTextCleaner.CleanField(job.CompanyName),
            Location = string.IsNullOrWhiteSpace(job.Location)
                ? (job.Remote ? "Remote" : "Not specified")
                : JobTextCleaner.CleanField(job.Location),
            Url = job.Url ?? string.Empty,
            Source = SourceName,
            Salary = JobTextCleaner.CleanField(job.Salary),
            Tags = (job.Tags ?? new List<string>())
                .Select(JobTextCleaner.CleanField)
                .Where(tag => tag.Length > 0)
                .ToList(),
            PostedDate = job.CreatedAt,
            Description = JobTextCleaner.CleanDescription(job.Description),
            // Leave Category empty: the tech-only filter already inspects title
            // and tags, so hard-coding "Tech" here would pass every Arbeitnow
            // job (including non-tech roles) through the techOnly toggle.
            Category = string.Empty
        };
    }

    private sealed class ArbeitnowResponse
    {
        [JsonPropertyName("data")]
        public List<ArbeitnowJob>? Data { get; set; }
    }

    private sealed class ArbeitnowJob
    {
        [JsonPropertyName("slug")]
        public string? Slug { get; set; }

        [JsonPropertyName("company_name")]
        public string? CompanyName { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("remote")]
        public bool Remote { get; set; }

        [JsonPropertyName("url")]
        public string? Url { get; set; }

        [JsonPropertyName("tags")]
        public List<string>? Tags { get; set; }

        [JsonPropertyName("location")]
        public string? Location { get; set; }

        [JsonPropertyName("created_at")]
        public DateTime? CreatedAt { get; set; }

        [JsonPropertyName("salary")]
        public string? Salary { get; set; }
    }
}
