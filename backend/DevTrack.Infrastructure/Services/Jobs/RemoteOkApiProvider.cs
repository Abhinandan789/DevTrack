using System.Net.Http.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Jobs;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Fetches jobs from the RemoteOK API and filters out junk/placeholder
/// listings before they reach the feed.
/// </summary>
public class RemoteOkApiProvider : IJobProvider
{
    private const string SourceName = "Remote OK";

    /// <summary>Placeholder/sponsored entries the free API injects that are not real jobs.</summary>
    private static readonly HashSet<string> JunkPositions = new(StringComparer.OrdinalIgnoreCase)
    {
        "jobs", "job title", "how apply", "your job description here", "classic",
        "open vacancies", "our vacancies", "driver", "recognizing the friction",
        "beekeeper academy of achievement", "st george’s cares", "st george's cares", "werebox"
    };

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
                .Where(IsRealJob)
                .Where(job => MatchesKeyword(job, normalizedKeyword))
                .Select(MapToJobResponse)
                .ToList();
        }
    }

    /// <summary>
    /// The Remote OK free feed includes API terms, sponsored placeholders and
    /// template entries alongside real roles. Require a real id, a non-empty
    /// position/company/url and reject known placeholder titles.
    /// </summary>
    private static bool IsRealJob(RemoteOkJob job)
    {
        if (string.IsNullOrWhiteSpace(job.Id))
        {
            return false;
        }

        if (string.IsNullOrWhiteSpace(job.Position) ||
            string.IsNullOrWhiteSpace(job.Company) ||
            string.IsNullOrWhiteSpace(job.Url) && string.IsNullOrWhiteSpace(job.ApplyUrl))
        {
            return false;
        }

        return !JunkPositions.Contains(job.Position.Trim()) && !LooksLikeJunkTitle(job.Position);
    }

    /// <summary>
    /// Rejects titles that look like internal tracking codes or placeholder
    /// text rather than real roles (e.g. "12650000").
    /// </summary>
    private static bool LooksLikeJunkTitle(string? position)
    {
        if (string.IsNullOrWhiteSpace(position))
        {
            return false;
        }

        var title = position.Trim();

        // Pure numeric strings (4+ digits) are ids/codes, not job titles.
        return Regex.IsMatch(title, @"^\d{4,}$");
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
        var epoch = job.Epoch > 0 ? DateTimeOffset.FromUnixTimeSeconds(job.Epoch).UtcDateTime : (DateTime?)null;

        return new JobResponse
        {
            Id = RemoteJobsApiProvider.CreateDeterministicGuid($"{SourceName}:{job.Id}"),
            Title = JobTextCleaner.CleanField(job.Position),
            Company = JobTextCleaner.CleanField(job.Company),
            Location = string.IsNullOrWhiteSpace(job.Location) ? "Remote" : JobTextCleaner.CleanField(job.Location),
            Url = job.Url ?? job.ApplyUrl ?? string.Empty,
            Source = SourceName,
            Tags = (job.Tags ?? new List<string>())
                .Select(JobTextCleaner.CleanField)
                .Where(tag => tag.Length > 0)
                .ToList(),
            PostedDate = epoch,
            Description = JobTextCleaner.CleanDescription(job.Description),
            Category = JobTextCleaner.CleanField(job.Tags?.FirstOrDefault())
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

        [JsonPropertyName("epoch")]
        public long Epoch { get; set; }
    }
}
