using DevTrack.API.Common;
using DevTrack.Application.DTOs.SavedSearches;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace DevTrack.API.Controllers.SavedSearches;

[Authorize]
[ApiController]
[Route("api/v1/searches")]
/// <summary>
/// CRUD endpoints for a user's saved job searches.
/// </summary>
public class SavedSearchesController : ApiControllerBase
{
    private readonly ISavedSearchService _savedSearchService;
    private readonly ILogger<SavedSearchesController> _logger;

    public SavedSearchesController(ISavedSearchService savedSearchService, IWebHostEnvironment environment, ILogger<SavedSearchesController> logger) : base(environment)
    {
        _savedSearchService = savedSearchService;
        _logger = logger;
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

    [HttpGet]
    public async Task<IActionResult> GetSavedSearches(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var searches = await _savedSearchService.GetSavedSearchesAsync(userId, cancellationToken);
            return OkResponse(searches, "Saved searches retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving saved searches.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateSavedSearch([FromBody] CreateSavedSearchRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var search = await _savedSearchService.CreateSavedSearchAsync(userId, request, cancellationToken);
            return CreatedResponse(search, "Saved search created successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error creating saved search.");
            return ErrorResponse(ex);
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteSavedSearch([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            await _savedSearchService.DeleteSavedSearchAsync(userId, id, cancellationToken);
            return SuccessWithoutData("Saved search removed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error deleting saved search.");
            return ErrorResponse(ex);
        }
    }
}
