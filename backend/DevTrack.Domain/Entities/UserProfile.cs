namespace DevTrack.Domain.Entities;

/// <summary>
/// Stores the user's uploaded resume file and its metadata.
/// </summary>
public class UserProfile
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string ResumeFileName { get; set; } = string.Empty;
    public string ResumeContentType { get; set; } = string.Empty;
    public byte[] ResumeData { get; set; } = Array.Empty<byte>();
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
}
