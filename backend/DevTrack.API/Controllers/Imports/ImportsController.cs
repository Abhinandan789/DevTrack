using DevTrack.API.Common;
using DevTrack.Application.DTOs.Imports;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevTrack.API.Controllers.Imports;

/// <summary>
/// Endpoints for managing a user's unique forwarding email address and
/// reviewing queued inbound email imports.
/// </summary>
[Authorize]
[ApiController]
[Route("api/v1/imports")]
public class ImportsController : ApiControllerBase
{
    private readonly IInboundImportService _inboundImportService;
    private readonly ILogger<ImportsController> _logger;

    public ImportsController(
        IInboundImportService inboundImportService,
        IWebHostEnvironment environment,
        ILogger<ImportsController> logger) : base(environment)
    {
        _inboundImportService = inboundImportService;
        _logger = logger;
    }

    [HttpGet("address")]
    public async Task<IActionResult> GetForwardingAddress(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var address = await _inboundImportService.GetForwardingAddressAsync(userId, cancellationToken);
            return OkResponse(address, "Forwarding address retrieved successfully");
        }
        catch (InvalidOperationException ex)
        {
            return NotFoundResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving forwarding address.");
            return ErrorResponse(ex);
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetImports([FromQuery] string? state, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var items = await _inboundImportService.GetImportsAsync(userId, state, cancellationToken);
            return OkResponse(items, "Inbound imports retrieved successfully");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving inbound imports.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("{id}/accept")]
    public async Task<IActionResult> AcceptImport(
        [FromRoute] Guid id,
        [FromBody] AcceptInboundImportRequest request,
        CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var userId = GetUserId();
            var result = await _inboundImportService.AcceptImportAsync(userId, id, request, cancellationToken);
            return OkResponse(result, "Import accepted successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return ForbiddenResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error accepting inbound import.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("{id}/ignore")]
    public async Task<IActionResult> IgnoreImport([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var item = await _inboundImportService.IgnoreImportAsync(userId, id, cancellationToken);
            return OkResponse(item, "Import ignored");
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
            _logger.LogError(ex, "Unhandled error ignoring inbound import.");
            return ErrorResponse(ex);
        }
    }
}
