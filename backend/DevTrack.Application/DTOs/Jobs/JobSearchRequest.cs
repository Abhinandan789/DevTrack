using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs;

public class JobSearchRequest
{
    [Required]
    public required string Keyword { get; set; }

    [Required]
    public required string Page { get; set; }
}
