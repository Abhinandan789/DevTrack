namespace DevTrack.Application.DTOs.Profile;

public class UserProfileResponse
{
    public string ResumeFileName { get; set; } = string.Empty;
    public string ResumeContentType { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
}
