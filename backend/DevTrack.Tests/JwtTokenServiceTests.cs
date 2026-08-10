using Xunit;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Services.Auth;
using Microsoft.Extensions.Configuration;

namespace DevTrack.Tests;

public class JwtTokenServiceTests
{
    private const string ValidSecret = "0123456789abcdef0123456789abcdef0123456789abcdef";

    private static JwtTokenService BuildService(params (string Key, string Value)[] configValues)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(configValues.ToDictionary(item => item.Key, item => item.Value))
            .Build();

        return new JwtTokenService(configuration);
    }

    private static IConfiguration BuildConfig(string? secret = ValidSecret)
    {
        var values = new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "DevTrack",
            ["Jwt:Audience"] = "DevTrackUsers",
            ["Jwt:ExpiryMinutes"] = "60"
        };

        if (secret is not null)
        {
            values["Jwt:SecretKey"] = secret;
        }

        return new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    }

    [Fact]
    public async Task GenerateTokenAsync_EmitsUserClaimsAndConfiguredExpiry()
    {
        var service = new JwtTokenService(BuildConfig());
        var user = new User { Id = Guid.NewGuid(), Email = "ada@example.com", Name = "Ada" };

        var token = await service.GenerateTokenAsync(user);
        var handler = new JwtSecurityTokenHandler();
        var jwt = handler.ReadJwtToken(token);

        Assert.Equal(user.Id.ToString(), jwt.Claims.First(claim => claim.Type == ClaimTypes.NameIdentifier).Value);
        Assert.Equal("ada@example.com", jwt.Claims.First(claim => claim.Type == ClaimTypes.Email).Value);
        Assert.Equal("Ada", jwt.Claims.First(claim => claim.Type == ClaimTypes.Name).Value);
        Assert.Equal("DevTrack", jwt.Issuer);
        Assert.Contains("DevTrackUsers", jwt.Audiences);
        Assert.True(jwt.ValidTo > DateTime.UtcNow.AddMinutes(50));
        Assert.True(jwt.ValidTo <= DateTime.UtcNow.AddMinutes(61));
    }

    [Fact]
    public async Task GenerateTokenAsync_MissingSecret_Throws()
    {
        var service = new JwtTokenService(BuildConfig(secret: null));
        var user = new User { Id = Guid.NewGuid(), Email = "ada@example.com" };

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.GenerateTokenAsync(user));
    }

    [Fact]
    public async Task GenerateTokenAsync_ShortSecret_Throws()
    {
        var service = new JwtTokenService(BuildConfig(secret: "short"));
        var user = new User { Id = Guid.NewGuid(), Email = "ada@example.com" };

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.GenerateTokenAsync(user));
    }

    [Fact]
    public async Task GenerateTokenAsync_NullUser_Throws()
    {
        var service = new JwtTokenService(BuildConfig());

        await Assert.ThrowsAsync<ArgumentNullException>(() => service.GenerateTokenAsync(null!));
    }
}
