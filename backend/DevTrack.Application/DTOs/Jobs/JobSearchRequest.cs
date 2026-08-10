using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs;

public class JobSearchRequest
{
    public string Keyword { get; set; } = string.Empty;

    [Required]
    public required string Page { get; set; }

    /// <summary>When true, only engineering/tech roles are returned.</summary>
    public bool TechOnly { get; set; }
}
