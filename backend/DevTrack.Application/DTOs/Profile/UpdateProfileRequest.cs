using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Profile;

/// <summary>
/// Payload for creating or updating the user's quick-apply profile fields.
/// </summary>
public class UpdateProfileRequest
{
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(320)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(50)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(4000)]
    public string Resume { get; set; } = string.Empty;

    [MaxLength(10000)]
    public string CoverLetter { get; set; } = string.Empty;
}
