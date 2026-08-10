namespace DevTrack.Application.DTOs.Profile;

/// <summary>
/// Resume metadata (no file bytes) returned to the client.
/// </summary>
public class UserProfileResponse
{
    public string ResumeFileName { get; set; } = string.Empty;
    public string ResumeContentType { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
}
