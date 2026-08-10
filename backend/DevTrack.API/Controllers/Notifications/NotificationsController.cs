using DevTrack.API.Common;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace DevTrack.API.Controllers.Notifications;

[Authorize]
[ApiController]
[Route("api/v1/notifications")]
/// <summary>
/// Notification-related endpoints (e.g. sending a test reminder email).
/// </summary>
public class NotificationsController : ApiControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly IEmailService _emailService;
    private readonly ILogger<NotificationsController> _logger;

    public NotificationsController(
        IUserRepository userRepository,
        IEmailService emailService,
        IWebHostEnvironment environment,
        ILogger<NotificationsController> logger) : base(environment)
    {
        _userRepository = userRepository;
        _emailService = emailService;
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

    /// <summary>
    /// Sends a test email to the signed-in user so they can verify the email
    /// provider is wired up correctly without waiting for a real reminder.
    /// </summary>
    [HttpPost("test")]
    public async Task<IActionResult> SendTestEmail(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var user = await _userRepository.GetByIdAsync(userId, cancellationToken);
            if (user is null)
            {
                return NotFoundResponse("User not found.");
            }

            var delivered = await _emailService.SendAsync(
                user.Email,
                "DevTrack test email",
                """
                <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto">
                  <div style="padding:8px 0 16px;border-bottom:2px solid #2563eb">
                    <strong style="font-size:18px;color:#0f172a">DevTrack</strong>
                  </div>
                  <p>Hi, this is a test email from DevTrack.</p>
                  <p>Your email reminders are working. Upcoming interviews and follow-up nudges will be sent to this address.</p>
                </div>
                """,
                null,
                cancellationToken);

            if (!delivered)
            {
                return BadRequestResponse("Email provider is not configured. Set Resend:ApiKey (or RESEND_API_KEY) and restart the API.");
            }

            return SuccessWithoutData("Test email sent successfully");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error sending test email.");
            return ErrorResponse(ex);
        }
    }
}
