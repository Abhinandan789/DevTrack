using DevTrack.Application.DTOs.SavedSearches;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.SavedSearches;
using DevTrack.Domain.Entities;
using Moq;
using Xunit;

namespace DevTrack.Tests;

public class SavedSearchServiceTests
{
    private readonly Mock<IUserRepository> _userRepository = new();

    private SavedSearchService CreateService() => new(_userRepository.Object);

    [Fact]
    public async Task GetSavedSearchesAsync_MapsAndOrdersByCreatedAt()
    {
        var userId = Guid.NewGuid();
        var older = new SavedSearch { Id = Guid.NewGuid(), UserId = userId, Name = "Older", Keyword = "python", TechOnly = true, CreatedAt = DateTime.UtcNow.AddDays(-2) };
        var newer = new SavedSearch { Id = Guid.NewGuid(), UserId = userId, Name = "Newer", Keyword = "react", TechOnly = true, CreatedAt = DateTime.UtcNow };

        _userRepository
            .Setup(repository => repository.GetSavedSearchesAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([older, newer]);

        var result = await CreateService().GetSavedSearchesAsync(userId, CancellationToken.None);

        Assert.Equal(2, result.Count);
        Assert.Equal("Newer", result[0].Name);
        Assert.Equal("Older", result[1].Name);
    }

    [Fact]
    public async Task CreateSavedSearchAsync_EmptyUserId_Throws()
    {
        var request = new CreateSavedSearchRequest { Name = "Python roles", Keyword = "python" };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().CreateSavedSearchAsync(Guid.Empty, request, CancellationToken.None));
    }

    [Fact]
    public async Task CreateSavedSearchAsync_BlankName_Throws()
    {
        var request = new CreateSavedSearchRequest { Name = "  ", Keyword = "python" };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().CreateSavedSearchAsync(Guid.NewGuid(), request, CancellationToken.None));
    }

    [Fact]
    public async Task CreateSavedSearchAsync_ValidRequest_PersistsSearch()
    {
        var userId = Guid.NewGuid();
        var request = new CreateSavedSearchRequest { Name = "Python roles", Keyword = "python", TechOnly = true };

        var result = await CreateService().CreateSavedSearchAsync(userId, request, CancellationToken.None);

        _userRepository.Verify(repository => repository.AddSavedSearchAsync(
            It.Is<SavedSearch>(search =>
                search.UserId == userId &&
                search.Name == "Python roles" &&
                search.Keyword == "python" &&
                search.TechOnly),
            It.IsAny<CancellationToken>()), Times.Once);
        Assert.Equal("Python roles", result.Name);
    }

    [Fact]
    public async Task DeleteSavedSearchAsync_NotFound_Throws()
    {
        var userId = Guid.NewGuid();
        var searchId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.RemoveSavedSearchAsync(userId, searchId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            CreateService().DeleteSavedSearchAsync(userId, searchId, CancellationToken.None));
    }

    [Fact]
    public async Task DeleteSavedSearchAsync_Found_RemovesSearch()
    {
        var userId = Guid.NewGuid();
        var searchId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.RemoveSavedSearchAsync(userId, searchId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await CreateService().DeleteSavedSearchAsync(userId, searchId, CancellationToken.None);

        _userRepository.Verify(repository => repository.RemoveSavedSearchAsync(
            userId, searchId, It.IsAny<CancellationToken>()), Times.Once);
    }
}
