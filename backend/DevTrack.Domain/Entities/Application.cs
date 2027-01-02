using DevTrack.Domain.Enums;

namespace DevTrack.Domain.Entities;

/// <summary>
/// A tracked job application in the user's pipeline.
/// </summary>
public class Application
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid JobId { get; set; }
    public ApplicationStatus Status { get; set; }

    /// <summary>Platform where the application originated (e.g. Manual, CSV, Naukri, Wellfound, Remote OK).</summary>
    public string SourcePlatform { get; set; } = "Manual";

    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }

    /// <summary>UTC timestamp of the last interview reminder email sent for this application.</summary>
    public DateTime? LastInterviewReminderSentAt { get; set; }

    /// <summary>UTC timestamp of the last follow-up nudge email sent for this application.</summary>
    public DateTime? LastFollowUpReminderSentAt { get; set; }

    public User User { get; set; } = null!;
    public Job Job { get; set; } = null!;
    public ICollection<ApplicationStatusHistory> StatusHistory { get; set; } = new List<ApplicationStatusHistory>();
}
