using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

/// <summary>
/// Payload for creating an application from a job listing or manually.
/// When <see cref="JobId"/> is empty, a job entry is created automatically from
/// <see cref="Title"/> and <see cref="Company"/>.
/// </summary>
public class CreateApplicationRequest
{
    public Guid JobId { get; set; }
    public string? Title { get; set; }
    public string? Company { get; set; }
    public string? Location { get; set; }
    public string? Url { get; set; }
    public string? Source { get; set; }
    public string? Notes { get; set; }

    /// <summary>Optional initial stage (defaults to Applied).</summary>
    public ApplicationStatus? Status { get; set; }

    /// <summary>Optional application date (defaults to UTC now).</summary>
    public DateTime? AppliedAt { get; set; }

    /// <summary>Optional interview date when initial status is Interview.</summary>
    public DateTime? InterviewDate { get; set; }
}
