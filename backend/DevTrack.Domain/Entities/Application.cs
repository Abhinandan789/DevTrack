using DevTrack.Domain.Enums;

namespace DevTrack.Domain.Entities;

public class Application
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid JobId { get; set; }
    public ApplicationStatus Status { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }

    public User User { get; set; } = null!;
    public Job Job { get; set; } = null!;
}
