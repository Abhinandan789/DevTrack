using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

/// <summary>
/// Status transition entry returned for an application's timeline.
/// </summary>
public class ApplicationHistoryResponse
{
    public Guid Id { get; set; }
    public Guid ApplicationId { get; set; }
    public ApplicationStatus? FromStatus { get; set; }
    public ApplicationStatus ToStatus { get; set; }
    public string ChangeSource { get; set; } = "Manual";
    public string? Note { get; set; }
    public DateTime ChangedAt { get; set; }
}
