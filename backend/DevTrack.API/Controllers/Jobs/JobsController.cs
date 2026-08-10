using DevTrack.API.Common;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace DevTrack.API.Controllers.Jobs;

[Authorize]
[ApiController]
[Route("api/v1/jobs")]
public class JobsController : ApiControllerBase
{
    private readonly IJobsService _jobsService;
    private readonly ILogger<JobsController> _logger;

    public JobsController(IJobsService jobsService, IWebHostEnvironment environment, ILogger<JobsController> logger) : base(environment)
    {
        _jobsService = jobsService;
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
    public async Task<IActionResult> SearchJobs([FromQuery] JobSearchRequest jobSearch, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var jobs = await _jobsService.SearchJobsAsync(jobSearch, cancellationToken);
            return OkResponse(jobs, "Jobs fetched successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing job request.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("save")]
    public async Task<IActionResult> SaveJob([FromBody] SaveJobRequest jobData, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var savedJob = await _jobsService.SaveJobAsync(userId, jobData, cancellationToken);
            return CreatedResponse(savedJob, "Job saved successfully");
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
            _logger.LogError(ex, "Unhandled error processing job request.");
            return ErrorResponse(ex);
        }
    }

    [HttpGet("saved")]
    public async Task<IActionResult> GetSavedJobs(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var savedJobs = await _jobsService.GetSavedJobsAsync(userId, cancellationToken);
            return OkResponse(savedJobs, "Saved jobs retrieved successfully");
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
            _logger.LogError(ex, "Unhandled error processing job request.");
            return ErrorResponse(ex);
        }
    }

    [HttpDelete("saved/{jobId}")]
    public async Task<IActionResult> RemoveSavedJob([FromRoute] Guid jobId, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            await _jobsService.DeleteSavedJobAsync(userId, jobId, cancellationToken);
            return SuccessWithoutData("Job removed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing job request.");
            return ErrorResponse(ex);
        }
    }
}
