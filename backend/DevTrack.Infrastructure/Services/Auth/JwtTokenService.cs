using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.IdentityModel.Tokens.Jwt;
using System.Text;

namespace DevTrack.Infrastructure.Services.Auth;

public class JwtTokenService : ITokenService
{
    private readonly IConfiguration _config;

    public JwtTokenService(IConfiguration config)
    {
        _config = config;
    }
    public Task<string> GenerateTokenAsync(User user)
    {
        if (user == null) throw new ArgumentNullException(nameof(user));

        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email)
        };

        var secret = _config["Jwt:SecretKey"] ?? throw new InvalidOperationException("Jwt:SecretKey is not configured.");

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret!));

        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        //// Fix: Replace GetValue<int> with manual parsing
        //var expiryMinutesString = _config["Jwt:ExpiryMinutes"];
        //if (string.IsNullOrEmpty(expiryMinutesString) || !int.TryParse(expiryMinutesString, out var expiryMinutes))
        //    throw new InvalidOperationException("Jwt:ExpiryMinutes is not configured or is invalid.");

        var expiryMinutes = int.Parse(_config["Jwt:ExpiryMinutes"]!);

        if (expiryMinutes <= 0)
            throw new InvalidOperationException("Invalid JWT expiry configuration");

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiryMinutes),
            signingCredentials: credentials
        );

        var tokenHandler = new JwtSecurityTokenHandler();
        var tokenString = tokenHandler.WriteToken(token);

        if (tokenString == null)
            throw new InvalidOperationException("Failed to generate JWT token.");

        return Task.FromResult(tokenString);
    }
}
