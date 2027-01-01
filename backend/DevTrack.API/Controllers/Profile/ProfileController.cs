using DevTrack.API.Common;
using DevTrack.Application.DTOs.Profile;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevTrack.API.Controllers.Profile;

[Authorize]
[ApiController]
[Route("api/v1/profile")]
/// <summary>
/// Endpoints for the user's quick-apply profile fields and resume (upload, download, parse, delete).
/// </summary>
public class ProfileController : ApiControllerBase
{
    private readonly IProfileService _profileService;
    private readonly ILogger<ProfileController> _logger;

    public ProfileController(IProfileService profileService, IWebHostEnvironment environment, ILogger<ProfileController> logger) : base(environment)
    {
        _profileService = profileService;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var profile = await _profileService.GetProfileDetailsAsync(userId, cancellationToken);
            return OkResponse(profile, "Profile retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving profile.");
            return ErrorResponse(ex);
        }
    }

    [HttpPut]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var profile = await _profileService.UpdateProfileDetailsAsync(userId, request, cancellationToken);
            return OkResponse(profile, "Profile saved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error saving profile.");
            return ErrorResponse(ex);
        }
    }

    [HttpGet("resume")]
    public async Task<IActionResult> GetResume(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var result = await _profileService.DownloadResumeAsync(userId, cancellationToken);

            if (result is null)
            {
                return NotFoundResponse("No resume on file.");
            }

            var (meta, data) = result.Value;
            return File(data, meta.ResumeContentType, meta.ResumeFileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error downloading resume.");
            return ErrorResponse(ex);
        }
    }

    [HttpGet("resume/info")]
    public async Task<IActionResult> GetResumeInfo(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var meta = await _profileService.GetResumeAsync(userId, cancellationToken);

            if (meta is null)
            {
                return NotFoundResponse("No resume on file.");
            }

            return OkResponse(meta, "Resume info retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving resume info.");
            return ErrorResponse(ex);
        }
    }

    [HttpPut("resume")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> UploadResume(IFormFile file, CancellationToken cancellationToken)
    {
        try
        {
            if (file is null || file.Length == 0)
            {
                return BadRequestResponse("No file was provided.");
            }

            var userId = GetUserId();
            using var stream = new MemoryStream();
            await file.CopyToAsync(stream, cancellationToken);

            var meta = await _profileService.UploadResumeAsync(
                userId,
                file.FileName,
                file.ContentType,
                stream.ToArray(),
                cancellationToken);

            return OkResponse(meta, "Resume uploaded successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error uploading resume.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("resume/parse")]
    public async Task<IActionResult> ParseResume(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var result = await _profileService.ParseResumeAsync(userId, cancellationToken);

            if (result is null)
            {
                return NotFoundResponse("No resume on file.");
            }

            return OkResponse(result, "Resume parsed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error parsing resume.");
            return ErrorResponse(ex);
        }
    }

    [HttpDelete("resume")]
    public async Task<IActionResult> DeleteResume(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            await _profileService.DeleteResumeAsync(userId, cancellationToken);
            return SuccessWithoutData("Resume removed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error deleting resume.");
            return ErrorResponse(ex);
        }
    }
}
