using DevTrack.API.Common;
using DevTrack.Application.DTOs.Auth;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DevTrack.API.Controllers.Auth;

[EnableRateLimiting("auth")]
[ApiController]
[Route("api/v1/auth")]
public class AuthController : ApiControllerBase
{
    private readonly IAuthService _authService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(IAuthService authService, IWebHostEnvironment environment, ILogger<AuthController> logger) : base(environment)
    {
        _authService = authService;
        _logger = logger;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var response = await _authService.RegisterAsync(request, cancellationToken);
            return CreatedResponse(response, "User registered successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing authentication request.");
            return ErrorResponse(ex);
        }
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return ValidationFailedResponse();
        }

        try
        {
            var response = await _authService.LoginAsync(request, cancellationToken);
            return OkResponse(response, "User logged in successfully");
        }
        catch (ArgumentException ex)
        {
            return BadRequestResponse(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return UnauthorizedResponse(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error processing authentication request.");
            return ErrorResponse(ex);
        }
    }
}
