namespace DevTrack.Domain.Entities;

public class SavedJob
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid JobId { get; set; }
    public DateTime SavedAt { get; set; }

    public User User { get; set; } = null!;
    public Job Job { get; set; } = null!;
}
