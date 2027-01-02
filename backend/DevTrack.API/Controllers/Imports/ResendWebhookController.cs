using DevTrack.API.Common;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevTrack.API.Controllers.Imports;

/// <summary>
/// Public webhook receiver for Resend inbound email events (email.received).
/// Authenticated via Svix HMAC-SHA256 signature verification rather than JWT.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api/v1/webhooks/resend")]
public class ResendWebhookController : ApiControllerBase
{
    private readonly IInboundImportService _inboundImportService;
    private readonly ILogger<ResendWebhookController> _logger;

    public ResendWebhookController(
        IInboundImportService inboundImportService,
        IWebHostEnvironment environment,
        ILogger<ResendWebhookController> logger) : base(environment)
    {
        _inboundImportService = inboundImportService;
        _logger = logger;
    }

    [HttpPost("inbound")]
    [RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> ReceiveInboundEmail(CancellationToken cancellationToken)
    {
        string rawBody;
        using (var reader = new StreamReader(Request.Body))
        {
            rawBody = await reader.ReadToEndAsync(cancellationToken);
        }

        if (string.IsNullOrWhiteSpace(rawBody))
        {
            return BadRequestResponse("Empty webhook payload.");
        }

        var svixId = Request.Headers["svix-id"].FirstOrDefault();
        var svixTimestamp = Request.Headers["svix-timestamp"].FirstOrDefault();
        var svixSignature = Request.Headers["svix-signature"].FirstOrDefault();

        try
        {
            var result = await _inboundImportService.ProcessResendWebhookAsync(
                rawBody,
                svixId,
                svixTimestamp,
                svixSignature,
                cancellationToken);

            return OkResponse(result, result.Outcome);
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning("Rejected Resend webhook with invalid signature: {Message}", ex.Message);
            return Unauthorized(ApiResponse<object?>.CreateFailure(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Resend webhook receiver is not configured: {Message}", ex.Message);
            return StatusCode(StatusCodes.Status503ServiceUnavailable, ApiResponse<object?>.CreateFailure(ex.Message));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing Resend inbound webhook.");
            return ErrorResponse(ex);
        }
    }
}
