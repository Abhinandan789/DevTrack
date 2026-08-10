using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace DevTrack.Infrastructure.Services.Jobs;

/// <summary>
/// Fetches jobs from the Adzuna API. Requires an optional free API key
/// (Adzuna:AppId / Adzuna:AppKey). When the key is missing the provider
/// gracefully returns no results so the rest of the feed keeps working.
/// </summary>
public class AdzunaApiProvider : IJobProvider
{
    private const string SourceName = "Adzuna";
    private readonly HttpClient _httpClient;
    private readonly ILogger<AdzunaApiProvider> _logger;
    private readonly string? _appId;
    private readonly string? _appKey;
    private readonly string _country;

    public AdzunaApiProvider(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<AdzunaApiProvider> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        _appId = configuration["Adzuna:AppId"];
        _appKey = configuration["Adzuna:AppKey"];
        _country = configuration["Adzuna:Country"] ?? "gb";
    }

    public async Task<List<JobResponse>> SearchJobsAsync(JobSearchRequest jobsearch, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_appId) || string.IsNullOrWhiteSpace(_appKey))
        {
            _logger.LogInformation("Adzuna API key is not configured; skipping Adzuna results.");
            return [];
        }

        // Adzuna's free tier is a monthly request budget; never spend it on
        // background cache refreshes where the live sources are sufficient.
        if (jobsearch.IsBackgroundSync)
        {
            return [];
        }

        var normalizedKeyword = (jobsearch.Keyword ?? string.Empty).Trim();
        var keyword = Uri.EscapeDataString(normalizedKeyword);
        var query = $"v1/api/jobs/{_country}/search/1?app_id={_appId}&app_key={_appKey}&results_per_page=50&content-type=application/json";
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            query += $"&what={keyword}";
        }

        HttpResponseMessage response;
        try
        {
            response = await _httpClient.GetAsync(query, cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new InvalidOperationException("Failed to reach the Adzuna API.", ex);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException($"Adzuna API request failed with status code {(int)response.StatusCode}.");
            }

            var payload = await response.Content.ReadFromJsonAsync<AdzunaResponse>(cancellationToken: cancellationToken);
            if (payload?.Results is null)
            {
                throw new InvalidOperationException("Adzuna API returned an invalid response.");
            }

            return payload.Results
                .Where(job => !string.IsNullOrWhiteSpace(job.Title))
                .Where(job => MatchesKeyword(job, normalizedKeyword))
                .Select(MapToJobResponse)
                .ToList();
        }
    }

    private static bool MatchesKeyword(AdzunaJob job, string keyword)
    {
        if (string.IsNullOrWhiteSpace(keyword))
        {
            return true;
        }

        return Contains(job.Title, keyword) ||
               Contains(job.Company?.DisplayName, keyword) ||
               Contains(job.Category?.Label, keyword) ||
               Contains(job.Description, keyword);
    }

    private static bool Contains(string? value, string keyword)
    {
        return !string.IsNullOrWhiteSpace(value) &&
               value.Contains(keyword, StringComparison.OrdinalIgnoreCase);
    }

    private static JobResponse MapToJobResponse(AdzunaJob job)
    {
        var salary = job.SalaryMin > 0 && job.SalaryMax > 0
            ? $"{FormatSalary(job.SalaryMin)} - {FormatSalary(job.SalaryMax)}"
            : job.SalaryMin > 0
                ? $"{FormatSalary(job.SalaryMin)}+"
                : string.Empty;

        return new JobResponse
        {
            Id = RemoteJobsApiProvider.CreateDeterministicGuid($"{SourceName}:{job.Id}"),
            Title = job.Title ?? string.Empty,
            Company = job.Company?.DisplayName ?? string.Empty,
            Location = string.Join(", ", job.Location?.Area ?? new List<string>()),
            Url = job.RedirectUrl ?? string.Empty,
            Source = SourceName,
            Salary = salary,
            PostedDate = job.Created,
            Description = StripHtml(job.Description ?? string.Empty),
            Category = job.Category?.Label ?? string.Empty,
            Tags = job.Category is null ? new List<string>() : [job.Category.Label ?? string.Empty]
        };
    }

    private static string FormatSalary(double value)
    {
        return value >= 1000 ? $"{value / 1000:0.#}k" : value.ToString("0");
    }

    private static string StripHtml(string html)
    {
        return System.Text.RegularExpressions.Regex.Replace(html, "<.*?>", " ");
    }

    private sealed class AdzunaResponse
    {
        [JsonPropertyName("results")]
        public List<AdzunaJob>? Results { get; set; }
    }

    private sealed class AdzunaJob
    {
        [JsonPropertyName("id")]
        public string? Id { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("company")]
        public AdzunaCompany? Company { get; set; }

        [JsonPropertyName("location")]
        public AdzunaLocation? Location { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("created")]
        public DateTime? Created { get; set; }

        [JsonPropertyName("redirect_url")]
        public string? RedirectUrl { get; set; }

        [JsonPropertyName("salary_min")]
        public double SalaryMin { get; set; }

        [JsonPropertyName("salary_max")]
        public double SalaryMax { get; set; }

        [JsonPropertyName("category")]
        public AdzunaCategory? Category { get; set; }
    }

    private sealed class AdzunaCompany
    {
        [JsonPropertyName("display_name")]
        public string? DisplayName { get; set; }
    }

    private sealed class AdzunaLocation
    {
        [JsonPropertyName("area")]
        public List<string>? Area { get; set; }
    }

    private sealed class AdzunaCategory
    {
        [JsonPropertyName("label")]
        public string? Label { get; set; }
    }
}
