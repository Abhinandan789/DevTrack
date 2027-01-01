namespace DevTrack.Domain.Entities;

/// <summary>
/// Stores the user's quick-apply profile details, uploaded resume file and its metadata.
/// </summary>
public class UserProfile
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string ContactEmail { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string ResumeSummary { get; set; } = string.Empty;
    public string CoverLetter { get; set; } = string.Empty;
    public string ResumeFileName { get; set; } = string.Empty;
    public string ResumeContentType { get; set; } = string.Empty;
    public byte[] ResumeData { get; set; } = Array.Empty<byte>();
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
}
