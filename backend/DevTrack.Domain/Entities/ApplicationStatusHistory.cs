using DevTrack.Domain.Enums;

namespace DevTrack.Domain.Entities;

/// <summary>
/// Audit trail entry recording each status transition for an application.
/// </summary>
public class ApplicationStatusHistory
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public ApplicationStatus? FromStatus { get; set; }
    public ApplicationStatus ToStatus { get; set; }

    /// <summary>Where the change originated (e.g. Manual, Jobs, Csv, Email).</summary>
    public string ChangeSource { get; set; } = "Manual";

    public string? Note { get; set; }
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;

    public Application Application { get; set; } = null!;
}
