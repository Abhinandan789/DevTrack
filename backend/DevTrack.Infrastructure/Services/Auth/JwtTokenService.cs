using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using System.Security.Claims;

namespace DevTrack.Infrastructure.Services.Auth;

public class JwtTokenService : ITokenService
{
    public Task<string> GenerateTokenAsync(User user)
    {
        _ = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email)
        };

        throw new NotImplementedException("JWT generation will be implemented in a later authentication step.");
    }
}
