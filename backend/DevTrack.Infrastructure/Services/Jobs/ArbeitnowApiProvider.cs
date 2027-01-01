using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;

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
            Title = job.Title ?? string.Empty,
            Company = job.CompanyName ?? string.Empty,
            Location = string.IsNullOrWhiteSpace(job.Location)
                ? (job.Remote ? "Remote" : "Not specified")
                : job.Location,
            Url = job.Url ?? string.Empty,
            Source = SourceName,
            Salary = job.Salary ?? string.Empty,
            Tags = job.Tags ?? new List<string>(),
            PostedDate = job.CreatedAt,
            Description = job.Description ?? string.Empty,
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
        [JsonConverter(typeof(UnixOrIsoDateTimeConverter))]
        public DateTime? CreatedAt { get; set; }

        [JsonPropertyName("salary")]
        public string? Salary { get; set; }
    }

    private sealed class UnixOrIsoDateTimeConverter : JsonConverter<DateTime?>
    {
        public override DateTime? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.Null)
            {
                return null;
            }

            if (reader.TokenType == JsonTokenType.Number && reader.TryGetInt64(out var epoch))
            {
                return epoch > 1_000_000_000_000
                    ? DateTimeOffset.FromUnixTimeMilliseconds(epoch).UtcDateTime
                    : DateTimeOffset.FromUnixTimeSeconds(epoch).UtcDateTime;
            }

            if (reader.TokenType == JsonTokenType.String)
            {
                var raw = reader.GetString();
                if (string.IsNullOrWhiteSpace(raw))
                {
                    return null;
                }

                if (long.TryParse(raw, out var numericEpoch))
                {
                    return numericEpoch > 1_000_000_000_000
                        ? DateTimeOffset.FromUnixTimeMilliseconds(numericEpoch).UtcDateTime
                        : DateTimeOffset.FromUnixTimeSeconds(numericEpoch).UtcDateTime;
                }

                if (DateTimeOffset.TryParse(raw, out var parsed))
                {
                    return parsed.UtcDateTime;
                }
            }

            return null;
        }

        public override void Write(Utf8JsonWriter writer, DateTime? value, JsonSerializerOptions options)
        {
            if (value.HasValue)
            {
                writer.WriteStringValue(value.Value.ToUniversalTime());
            }
            else
            {
                writer.WriteNullValue();
            }
        }
    }
}
