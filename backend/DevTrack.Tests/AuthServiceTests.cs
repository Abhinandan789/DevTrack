using Xunit;
using DevTrack.Application.DTOs.Auth;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Auth;
using DevTrack.Domain.Entities;
using Moq;

namespace DevTrack.Tests;

public class AuthServiceTests
{
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Mock<ITokenService> _tokenService = new();

    private AuthService CreateService() => new(_userRepository.Object, _tokenService.Object);

    [Fact]
    public async Task RegisterAsync_NewUser_StoresNormalizedEmailAndHashedPassword()
    {
        User? addedUser = null;
        _userRepository
            .Setup(repository => repository.GetByEmailAsync(It.IsAny<string>()))
            .ReturnsAsync((User?)null);
        _userRepository
            .Setup(repository => repository.AddAsync(It.IsAny<User>(), It.IsAny<CancellationToken>()))
            .Callback<User, CancellationToken>((user, _) => addedUser = user)
            .Returns(Task.CompletedTask);
        _tokenService
            .Setup(service => service.GenerateTokenAsync(It.IsAny<User>()))
            .ReturnsAsync("token-123");

        var request = new RegisterRequest { Name = "  Ada  ", Email = "ADA@Example.com ", Password = "secret1" };

        var response = await CreateService().RegisterAsync(request);

        Assert.Equal("token-123", response.Token);
        Assert.NotNull(addedUser);
        Assert.Equal("ada@example.com", addedUser.Email);
        Assert.Equal("Ada", addedUser.Name);
        Assert.True(BCrypt.Net.BCrypt.Verify("secret1", addedUser.PasswordHash));
    }

    [Fact]
    public async Task RegisterAsync_DuplicateEmail_Throws()
    {
        _userRepository
            .Setup(repository => repository.GetByEmailAsync(It.IsAny<string>()))
            .ReturnsAsync(new User { Id = Guid.NewGuid(), Email = "ada@example.com" });

        var request = new RegisterRequest { Name = "Ada", Email = "ada@example.com", Password = "secret1" };

        await Assert.ThrowsAsync<InvalidOperationException>(() => CreateService().RegisterAsync(request));
    }

    [Fact]
    public async Task RegisterAsync_EmptyPassword_Throws()
    {
        _userRepository
            .Setup(repository => repository.GetByEmailAsync(It.IsAny<string>()))
            .ReturnsAsync((User?)null);

        var request = new RegisterRequest { Name = "Ada", Email = "ada@example.com", Password = "" };

        await Assert.ThrowsAsync<InvalidOperationException>(() => CreateService().RegisterAsync(request));
    }

    [Fact]
    public async Task LoginAsync_ValidCredentials_ReturnsToken()
    {
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "ada@example.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("secret1")
        };
        _userRepository.Setup(repository => repository.GetByEmailAsync("ada@example.com")).ReturnsAsync(user);
        _tokenService.Setup(service => service.GenerateTokenAsync(user)).ReturnsAsync("token-abc");

        var response = await CreateService().LoginAsync(
            new LoginRequest { Email = " ADA@Example.com ", Password = "secret1" });

        Assert.Equal("token-abc", response.Token);
    }

    [Fact]
    public async Task LoginAsync_WrongPassword_Throws()
    {
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "ada@example.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("secret1")
        };
        _userRepository
            .Setup(repository => repository.GetByEmailAsync(It.IsAny<string>()))
            .ReturnsAsync(user);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService().LoginAsync(new LoginRequest { Email = "ada@example.com", Password = "wrong" }));
    }

    [Fact]
    public async Task LoginAsync_UnknownUser_Throws()
    {
        _userRepository
            .Setup(repository => repository.GetByEmailAsync(It.IsAny<string>()))
            .ReturnsAsync((User?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService().LoginAsync(new LoginRequest { Email = "nobody@example.com", Password = "secret1" }));
    }
}
