using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

public class ApplicationResponse
{
    public Guid Id { get; set; }
    public Guid JobId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public ApplicationStatus Status { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
}
