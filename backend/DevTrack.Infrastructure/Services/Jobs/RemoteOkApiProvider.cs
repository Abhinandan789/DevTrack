using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;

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

        return !JunkPositions.Contains(job.Position.Trim());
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

    private static readonly UTF8Encoding StrictUtf8 = new(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);

    private static readonly Dictionary<char, byte> Cp1252Extras = new()
    {
        ['€'] = 0x80, ['‚'] = 0x82, ['ƒ'] = 0x83, ['„'] = 0x84, ['…'] = 0x85,
        ['†'] = 0x86, ['‡'] = 0x87, ['ˆ'] = 0x88, ['‰'] = 0x89, ['Š'] = 0x8A,
        ['‹'] = 0x8B, ['Œ'] = 0x8C, ['Ž'] = 0x8E, ['‘'] = 0x91, ['’'] = 0x92,
        ['“'] = 0x93, ['”'] = 0x94, ['•'] = 0x95, ['–'] = 0x96, ['—'] = 0x97,
        ['˜'] = 0x98, ['™'] = 0x99, ['š'] = 0x9A, ['›'] = 0x9B, ['œ'] = 0x9C,
        ['ž'] = 0x9E, ['Ÿ'] = 0x9F
    };

    // Contiguous high-byte / Windows-1252 punctuation runs where UTF-8 mojibake occurs.
    private static readonly Regex MojibakeRunPattern = new(
        @"[\u0080-\u00FF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]{2,}",
        RegexOptions.Compiled);

    private static JobResponse MapToJobResponse(RemoteOkJob job)
    {
        var epoch = job.Epoch > 0 ? DateTimeOffset.FromUnixTimeSeconds(job.Epoch).UtcDateTime : (DateTime?)null;

        return new JobResponse
        {
            Id = RemoteJobsApiProvider.CreateDeterministicGuid($"{SourceName}:{job.Id}"),
            Title = CleanText(job.Position),
            Company = CleanText(job.Company),
            Location = string.IsNullOrWhiteSpace(job.Location) ? "Remote" : CleanText(job.Location),
            Url = job.Url ?? job.ApplyUrl ?? string.Empty,
            Source = SourceName,
            Tags = job.Tags ?? new List<string>(),
            PostedDate = epoch,
            Description = CleanText(job.Description),
            Category = job.Tags?.FirstOrDefault() ?? string.Empty
        };
    }

    /// <summary>
    /// Decodes HTML entities and repairs UTF-8-as-Windows-1252 mojibake occasionally
    /// returned by the Remote OK API (e.g. "worldâ€™s" -> "world’s", "&amp;" -> "&").
    /// </summary>
    internal static string CleanText(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        var decoded = WebUtility.HtmlDecode(value);
        var repaired = RepairMojibake(decoded);
        return repaired.Replace('\u00A0', ' ');
    }

    private static string RepairMojibake(string input)
    {
        return MojibakeRunPattern.Replace(input, match =>
        {
            var run = match.Value;
            var bytes = new byte[run.Length];

            for (var i = 0; i < run.Length; i++)
            {
                var ch = run[i];
                if (ch <= 0xFF)
                {
                    bytes[i] = (byte)ch;
                }
                else if (Cp1252Extras.TryGetValue(ch, out var mapped))
                {
                    bytes[i] = mapped;
                }
                else
                {
                    return run;
                }
            }

            try
            {
                var decoded = StrictUtf8.GetString(bytes);
                return decoded.Length < run.Length ? decoded : run;
            }
            catch (DecoderFallbackException)
            {
                return run;
            }
        });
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
