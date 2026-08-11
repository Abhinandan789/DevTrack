using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs;

/// <summary>
/// Parameters for searching the aggregated job feed.
/// </summary>
public class JobSearchRequest
{
    public string Keyword { get; set; } = string.Empty;

    [Required]
    public required string Page { get; set; }

    /// <summary>Number of jobs per page. Defaults to 12 when zero.</summary>
    public int PageSize { get; set; }

    /// <summary>When true, only engineering/tech roles are returned.</summary>
    public bool TechOnly { get; set; }

    /// <summary>
    /// Internal flag set by the background sync worker. Providers that consume
    /// scarce API quota (e.g. Adzuna's monthly free tier) skip the call.
    /// </summary>
    public bool IsBackgroundSync { get; set; }
}
