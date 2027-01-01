using DevTrack.API.Common;
using DevTrack.Application.DTOs.Auth;
using DevTrack.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DevTrack.API.Controllers.Auth;

[EnableRateLimiting("auth")]
[ApiController]
[Route("api/v1/auth")]
/// <summary>
/// Endpoints for user registration, login, logout, and current-user lookup.
/// </summary>
public class AuthController : ApiControllerBase
{
    private readonly IAuthService _authService;
    private readonly IUserRepository _userRepository;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        IAuthService authService,
        IUserRepository userRepository,
        IConfiguration configuration,
        IWebHostEnvironment environment,
        ILogger<AuthController> logger) : base(environment)
    {
        _authService = authService;
        _userRepository = userRepository;
        _configuration = configuration;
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
            var expiryMinutes = _configuration.GetValue("Jwt:ExpiryMinutes", 60);
            if (expiryMinutes <= 0)
            {
                expiryMinutes = 60;
            }

            Response.Cookies.Append(
                AuthCookies.CookieName,
                response.Token,
                AuthCookies.BuildOptions(Request, TimeSpan.FromMinutes(expiryMinutes)));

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

    [DisableRateLimiting]
    [HttpPost("logout")]
    public IActionResult Logout()
    {
        Response.Cookies.Delete(AuthCookies.CookieName, AuthCookies.BuildOptions(Request));
        return SuccessWithoutData("User logged out successfully");
    }

    [Authorize]
    [DisableRateLimiting]
    [HttpGet("me")]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        try
        {
            var userId = GetUserId();
            var user = await _userRepository.GetByIdAsync(userId, cancellationToken);
            if (user is null)
            {
                return NotFoundResponse("User not found.");
            }

            return OkResponse(new
            {
                user.Id,
                user.Name,
                user.Email,
                user.CreatedAt
            }, "User retrieved successfully");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error retrieving current user.");
            return ErrorResponse(ex);
        }
    }
}
