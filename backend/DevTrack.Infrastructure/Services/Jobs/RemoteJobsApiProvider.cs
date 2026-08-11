using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Jobs;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Fetches remote jobs from the Remotive API (free, no API key required).
/// </summary>
public class RemoteJobsApiProvider : IJobProvider
{
    private const string SourceName = "Remotive";
    private readonly HttpClient _httpClient;

    public RemoteJobsApiProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        var normalizedKeyword = (jobsearch.Keyword ?? string.Empty).Trim();
        var keyword = Uri.EscapeDataString(normalizedKeyword);
        HttpResponseMessage response;
        try
        {
            response = await _httpClient.GetAsync($"remote-jobs?search={keyword}", cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new InvalidOperationException("Failed to reach the remote jobs API.", ex);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException($"Remote jobs API request failed with status code {(int)response.StatusCode}.");
            }

            var payload = await response.Content.ReadFromJsonAsync<RemotiveJobsResponse>(cancellationToken: cancellationToken);
            if (payload?.Jobs is null)
            {
                throw new InvalidOperationException("Remote jobs API returned an invalid response.");
            }

            var jobs = payload.Jobs
                .Where(job => MatchesKeyword(job, normalizedKeyword))
                .Select(MapToJobResponse)
                .ToList();

            return jobs;
        }
    }

    private static bool MatchesKeyword(RemotiveJob job, string keyword)
    {
        if (string.IsNullOrWhiteSpace(keyword))
        {
            return true;
        }

        return Contains(job.Title, keyword) ||
               Contains(job.CompanyName, keyword) ||
               Contains(job.CandidateRequiredLocation, keyword) ||
               Contains(job.Category, keyword) ||
               Contains(job.Description, keyword) ||
               (job.Tags?.Any(tag => Contains(tag, keyword)) ?? false);
    }

    private static bool Contains(string? value, string keyword)
    {
        return !string.IsNullOrWhiteSpace(value) &&
               value.Contains(keyword, StringComparison.OrdinalIgnoreCase);
    }

    private static JobResponse MapToJobResponse(RemotiveJob job)
    {
        var tags = new List<string>();
        if (!string.IsNullOrWhiteSpace(job.Category))
        {
            tags.Add(job.Category);
        }

        if (job.Tags is not null)
        {
            tags.AddRange(job.Tags.Where(tag => !string.IsNullOrWhiteSpace(tag)));
        }

        return new JobResponse
        {
            Id = CreateDeterministicGuid($"{SourceName}:{job.Id}"),
            Title = JobTextCleaner.CleanField(job.Title),
            Company = JobTextCleaner.CleanField(job.CompanyName),
            Location = JobTextCleaner.CleanField(job.CandidateRequiredLocation),
            Url = job.Url ?? string.Empty,
            Source = SourceName,
            Salary = JobTextCleaner.CleanField(job.Salary),
            Tags = tags.Select(JobTextCleaner.CleanField).Where(tag => tag.Length > 0).ToList(),
            PostedDate = job.PublicationDate,
            Description = JobTextCleaner.CleanDescription(job.Description),
            Category = JobTextCleaner.CleanField(job.Category)
        };
    }

    internal static Guid CreateDeterministicGuid(string value)
    {
        var hash = MD5.HashData(Encoding.UTF8.GetBytes(value));
        return new Guid(hash);
    }

    private sealed class RemotiveJobsResponse
    {
        [JsonPropertyName("jobs")]
        public List<RemotiveJob>? Jobs { get; set; }
    }

    private sealed class RemotiveJob
    {
        [JsonPropertyName("id")]
        public int Id { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("company_name")]
        public string? CompanyName { get; set; }

        [JsonPropertyName("candidate_required_location")]
        public string? CandidateRequiredLocation { get; set; }

        [JsonPropertyName("category")]
        public string? Category { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("tags")]
        public List<string>? Tags { get; set; }

        [JsonPropertyName("url")]
        public string? Url { get; set; }

        [JsonPropertyName("salary")]
        public string? Salary { get; set; }

        [JsonPropertyName("publication_date")]
        public DateTime? PublicationDate { get; set; }
    }
}
