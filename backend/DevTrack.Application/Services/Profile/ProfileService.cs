using DevTrack.Application.DTOs.Profile;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;

namespace DevTrack.Application.Services.Profile;

/// <summary>
/// Handles resume storage, validation, download and parsing for a user.
/// </summary>
public class ProfileService : IProfileService
{
    private const long MaxResumeBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".doc", ".docx", ".txt"
    };

    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain"
    };

    private readonly IUserRepository _userRepository;
    private readonly IResumeParser _resumeParser;

    public ProfileService(IUserRepository userRepository, IResumeParser resumeParser)
    {
        _userRepository = userRepository;
        _resumeParser = resumeParser;
    }

    public async Task<UserProfileResponse?> GetResumeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        var profile = await _userRepository.GetProfileMetaAsync(userId, cancellationToken);
        return profile is null ? null : MapResponse(profile);
    }

    public async Task<(UserProfileResponse Meta, byte[] Data)?> DownloadResumeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        var profile = await _userRepository.GetProfileAsync(userId, cancellationToken);
        if (profile is null || profile.ResumeData.Length == 0)
        {
            return null;
        }

        return (MapResponse(profile), profile.ResumeData);
    }

    public async Task<UserProfileResponse> UploadResumeAsync(Guid userId, string fileName, string contentType, byte[] data, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new ArgumentException("A file name is required.", nameof(fileName));
        }

        if (data is null || data.Length == 0)
        {
            throw new ArgumentException("The file is empty.", nameof(data));
        }

        if (data.Length > MaxResumeBytes)
        {
            throw new ArgumentException("Resume must be 5 MB or smaller.");
        }

        var extension = Path.GetExtension(fileName);
        if (!AllowedExtensions.Contains(extension))
        {
            throw new ArgumentException("Resume must be a PDF, DOC, DOCX or TXT file.");
        }

        if (!string.IsNullOrWhiteSpace(contentType) && !AllowedContentTypes.Contains(contentType))
        {
            throw new ArgumentException("Unsupported file type.");
        }

        var profile = new UserProfile
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            ResumeFileName = Path.GetFileName(fileName),
            ResumeContentType = string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType,
            ResumeData = data,
            UpdatedAt = DateTime.UtcNow
        };

        await _userRepository.UpsertProfileAsync(profile, cancellationToken);

        return MapResponse(profile);
    }

    public async Task DeleteResumeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        await _userRepository.RemoveProfileAsync(userId, cancellationToken);
    }

    public async Task<ResumeParseResult?> ParseResumeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        var profile = await _userRepository.GetProfileAsync(userId, cancellationToken);
        if (profile is null || profile.ResumeData.Length == 0)
        {
            return null;
        }

        return await _resumeParser.ParseAsync(
            profile.ResumeFileName,
            profile.ResumeContentType,
            profile.ResumeData,
            cancellationToken);
    }

    private static UserProfileResponse MapResponse(UserProfile profile)
    {
        return new UserProfileResponse
        {
            ResumeFileName = profile.ResumeFileName,
            ResumeContentType = profile.ResumeContentType,
            UpdatedAt = profile.UpdatedAt
        };
    }
}
