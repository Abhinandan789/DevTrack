using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs;

public class SaveJobRequest
{
    public required Guid JobId { get; set; }

    [Required]
    public required string Title { get; set; }

    [Required]
    public required string Company { get; set; }

    [Required]
    public required string Location { get; set; }

    [Required]
    public required string Url { get; set; }

    public string? Source { get; set; }

    public string? Salary { get; set; }

    public List<string>? Tags { get; set; }

    public DateTime? PostedDate { get; set; }

    public string? Description { get; set; }

    public string? Category { get; set; }
}
