using DevTrack.API.Common;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevTrack.API.Controllers.Applications;

[Authorize]
[ApiController]
[Route("api/v1/applications")]
/// <summary>
/// Endpoints for creating, listing, updating, and deleting job applications.
/// </summary>
public class ApplicationsController : ApiControllerBase
{
    private readonly IApplicationService _applicationService;
    private readonly ILogger<ApplicationsController> _logger;

    public ApplicationsController(IApplicationService applicationService, IWebHostEnvironment environment, ILogger<ApplicationsController> logger) : base(environment)
    {
        _applicationService = applicationService;
        _logger = logger;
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
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing application request.");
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
            return NotFoundResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing application request.");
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
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing application request.");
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
            return NotFoundResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing application request.");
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
            return NotFoundResponse(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing application request.");
            return ErrorResponse(ex);
        }
    }

    [HttpGet("{id}/history")]
    public async Task<IActionResult> GetApplicationHistory([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var history = await _applicationService.GetHistoryAsync(userId, id, cancellationToken);
            return OkResponse(history, "Application history retrieved successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving application history.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("import/csv/preview")]
    [RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> PreviewCsvImport(IFormFile file, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequestResponse("Please upload a non-empty CSV file.");
        }

        if (file.Length > 2 * 1024 * 1024)
        {
            return BadRequestResponse("CSV file must be 2 MB or smaller.");
        }

        try
        {
            using var reader = new StreamReader(file.OpenReadStream());
            var content = await reader.ReadToEndAsync(cancellationToken);
            var userId = GetUserId();
            var preview = await _applicationService.PreviewCsvImportAsync(userId, content, cancellationToken);
            return OkResponse(preview, "CSV parsed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error previewing CSV import.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("import/csv")]
    public async Task<IActionResult> ImportCsv([FromBody] CsvImportConfirmRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var result = await _applicationService.ImportCsvAsync(userId, request, cancellationToken);
            return OkResponse(result, $"Imported {result.ImportedCount} application(s).");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error importing CSV applications.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("import/eml/preview")]
    [RequestSizeLimit(25 * 1024 * 1024)]
    public async Task<IActionResult> PreviewEmailImport([FromForm] List<IFormFile> files, CancellationToken cancellationToken)
    {
        if (files is null || files.Count == 0)
        {
            return BadRequestResponse("Please upload at least one .eml file.");
        }

        if (files.Count > 20)
        {
            return BadRequestResponse("You can preview up to 20 .eml files at a time.");
        }

        const long maxFileBytes = 5 * 1024 * 1024;
        const long maxTotalBytes = 25 * 1024 * 1024;
        long totalBytes = 0;
        var payload = new List<(string FileName, string Content)>(files.Count);

        foreach (var file in files)
        {
            if (file.Length == 0)
            {
                return BadRequestResponse($"File '{file.FileName}' is empty.");
            }

            if (file.Length > maxFileBytes)
            {
                return BadRequestResponse($"File '{file.FileName}' exceeds the 5 MB per-file limit.");
            }

            totalBytes += file.Length;
            if (totalBytes > maxTotalBytes)
            {
                return BadRequestResponse("Total .eml batch size must be 25 MB or smaller.");
            }

            var extension = Path.GetExtension(file.FileName);
            if (!string.Equals(extension, ".eml", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(extension, ".txt", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequestResponse($"File '{file.FileName}' must be a .eml email file.");
            }

            using var reader = new StreamReader(file.OpenReadStream());
            var content = await reader.ReadToEndAsync(cancellationToken);
            payload.Add((file.FileName, content));
        }

        try
        {
            var userId = GetUserId();
            var preview = await _applicationService.PreviewEmailImportAsync(userId, payload, cancellationToken);
            return OkResponse(preview, "Email file(s) parsed successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error previewing .eml import.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("import/eml")]
    public async Task<IActionResult> ImportEmails([FromBody] EmailImportConfirmRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var result = await _applicationService.ImportEmailsAsync(userId, request, cancellationToken);
            return OkResponse(result, $"Imported {result.ImportedCount} application(s).");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error importing .eml applications.");
            return ErrorResponse(ex);
        }
    }
}
