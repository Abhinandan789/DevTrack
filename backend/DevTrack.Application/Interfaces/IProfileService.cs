using DevTrack.Application.DTOs.Profile;

namespace DevTrack.Application.Interfaces;

/// <summary>
/// Service contract for the user's resume and quick-apply profile.
/// </summary>
public interface IProfileService
{
    /// <summary>Returns the user's quick-apply profile text fields (empty strings when unset).</summary>
    Task<ProfileDetailsResponse> GetProfileDetailsAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Creates or updates the user's quick-apply profile text fields without altering the stored resume.</summary>
    Task<ProfileDetailsResponse> UpdateProfileDetailsAsync(Guid userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);

    /// <summary>Returns resume metadata, or null when the user has no resume on file.</summary>
    Task<UserProfileResponse?> GetResumeAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Returns the stored resume bytes plus metadata, or null when absent.</summary>
    Task<(UserProfileResponse Meta, byte[] Data)?> DownloadResumeAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Validates and stores (or replaces) the user's resume file.</summary>
    Task<UserProfileResponse> UploadResumeAsync(Guid userId, string fileName, string contentType, byte[] data, CancellationToken cancellationToken = default);

    /// <summary>Removes the user's resume file if one exists.</summary>
    Task DeleteResumeAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Parses the user's stored resume and returns extracted fields, or null when absent.</summary>
    Task<ResumeParseResult?> ParseResumeAsync(Guid userId, CancellationToken cancellationToken = default);
}
