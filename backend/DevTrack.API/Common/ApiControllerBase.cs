using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace DevTrack.API.Common;

/// <summary>
/// Base controller providing consistent API response envelopes and authenticated user ID lookup.
/// </summary>
public abstract class ApiControllerBase : ControllerBase
{
    private readonly IWebHostEnvironment _environment;

    protected ApiControllerBase(IWebHostEnvironment environment)
    {
        _environment = environment;
    }

    protected Guid GetUserId()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userId))
        {
            throw new InvalidOperationException("User identifier claim is missing.");
        }

        return Guid.Parse(userId);
    }

    protected IActionResult OkResponse<T>(T data, string message)
    {
        return Ok(ApiResponse<T>.CreateSuccess(data, message));
    }

    protected IActionResult CreatedResponse<T>(T data, string message)
    {
        return StatusCode(StatusCodes.Status201Created, ApiResponse<T>.CreateSuccess(data, message));
    }

    protected IActionResult SuccessWithoutData(string message)
    {
        return Ok(ApiResponse<object?>.CreateSuccess(null, message));
    }

    protected IActionResult ValidationFailedResponse()
    {
        return BadRequest(ApiResponse<object?>.CreateFailure("Validation failed", GetValidationErrors()));
    }

    protected IActionResult BadRequestResponse(string message, object? errors = null)
    {
        return BadRequest(ApiResponse<object?>.CreateFailure(message, errors));
    }

    protected IActionResult NotFoundResponse(string message)
    {
        return NotFound(ApiResponse<object?>.CreateFailure(message));
    }

    protected IActionResult UnauthorizedResponse(string message)
    {
        return StatusCode(StatusCodes.Status401Unauthorized, ApiResponse<object?>.CreateFailure(message));
    }

    protected IActionResult ForbiddenResponse(string message)
    {
        return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.CreateFailure(message));
    }

    protected IActionResult ErrorResponse(Exception exception)
    {
        var errors = _environment.IsDevelopment() ? exception.Message : null;
        return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<object?>.CreateFailure("Something went wrong", errors));
    }

    private Dictionary<string, string[]> GetValidationErrors()
    {
        return ModelState
            .Where(entry => entry.Value?.Errors.Count > 0)
            .ToDictionary(
                entry => entry.Key,
                entry => entry.Value!.Errors.Select(error => error.ErrorMessage).ToArray());
    }
}
