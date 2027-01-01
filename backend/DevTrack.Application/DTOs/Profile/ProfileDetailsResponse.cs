namespace DevTrack.Application.DTOs.Profile;

/// <summary>
/// User quick-apply profile fields returned to the client.
/// </summary>
public class ProfileDetailsResponse
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Resume { get; set; } = string.Empty;
    public string CoverLetter { get; set; } = string.Empty;
    public string? ResumeFileName { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
