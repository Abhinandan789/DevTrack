using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;

namespace DevTrack.Infrastructure.Services.Jobs;

public class RemoteJobsApiProvider : IJobProvider
{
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

            var jobs = payload.Jobs.Select(MapToJobResponse);

            if (string.IsNullOrWhiteSpace(normalizedKeyword))
            {
                return jobs.ToList();
            }

            return jobs
                .Where(job =>
                    job.Title.Contains(normalizedKeyword, StringComparison.OrdinalIgnoreCase) ||
                    job.Company.Contains(normalizedKeyword, StringComparison.OrdinalIgnoreCase) ||
                    job.Location.Contains(normalizedKeyword, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }
    }

    public Task<JobResponse> GetJobByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        throw new NotSupportedException("Direct job lookup is not supported by the configured remote jobs provider.");
    }

    private static JobResponse MapToJobResponse(RemotiveJob job)
    {
        return new JobResponse
        {
            Id = CreateDeterministicGuid(job.Id.ToString()),
            Title = job.Title ?? string.Empty,
            Company = job.CompanyName ?? string.Empty,
            Location = job.CandidateRequiredLocation ?? string.Empty,
            Url = job.Url ?? string.Empty
        };
    }

    private static Guid CreateDeterministicGuid(string value)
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

        [JsonPropertyName("url")]
        public string? Url { get; set; }
    }
}
