using DevTrack.API.Common;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace DevTrack.API.Controllers.Applications;

[Authorize]
[ApiController]
[Route("api/v1/applications")]
public class ApplicationsController : ApiControllerBase
{
    private readonly IApplicationService _applicationService;

    public ApplicationsController(IApplicationService applicationService, IWebHostEnvironment environment) : base(environment)
    {
        _applicationService = applicationService;
    }

    private Guid GetUserId()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userId))
        {
            throw new InvalidOperationException("User identifier claim is missing.");
        }

        return Guid.Parse(userId);
    }

    [HttpPost("apply")]
    public async Task<IActionResult> ApplyAsync([FromBody] CreateApplicationRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var application = await _applicationService.ApplyAsync(userId, request, cancellationToken);
            return CreatedResponse(application, "Application created successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            return ErrorResponse(ex);
        }
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetApplication([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var application = await _applicationService.GetApplicationAsync(userId, id, cancellationToken);
            return OkResponse(application, "Application retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            return ErrorResponse(ex);
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetApplications(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var applications = await _applicationService.GetApplicationsAsync(userId, cancellationToken);
            return OkResponse(applications, "Applications retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            return ErrorResponse(ex);
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateApplication([FromRoute] Guid id, [FromBody] UpdateApplicationStatusRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var updatedApplication = await _applicationService.UpdateStatusAsync(userId, id, request, cancellationToken);
            return OkResponse(updatedApplication, "Application status updated successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            return ErrorResponse(ex);
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteApplication([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            await _applicationService.DeleteApplicationAsync(userId, id, cancellationToken);
            return SuccessWithoutData("Application deleted successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            return ErrorResponse(ex);
        }
    }
}
