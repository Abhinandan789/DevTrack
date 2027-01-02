using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

/// <summary>
/// Application record returned to the client.
/// </summary>
public class ApplicationResponse
{
    public Guid Id { get; set; }
    public Guid JobId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string SourcePlatform { get; set; } = "Manual";
    public ApplicationStatus Status { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
}
