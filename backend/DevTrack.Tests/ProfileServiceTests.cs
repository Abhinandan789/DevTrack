using DevTrack.Application.DTOs.Profile;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Profile;
using DevTrack.Domain.Entities;
using Moq;
using Xunit;

namespace DevTrack.Tests;

public class ProfileServiceTests
{
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Mock<IResumeParser> _resumeParser = new();

    private ProfileService CreateService() => new(_userRepository.Object, _resumeParser.Object);

    [Fact]
    public async Task GetResumeAsync_NoProfile_ReturnsNull()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserProfile?)null);

        var result = await CreateService().GetResumeAsync(userId, CancellationToken.None);

        Assert.Null(result);
    }

    [Fact]
    public async Task UploadResumeAsync_EmptyFile_Throws()
    {
        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().UploadResumeAsync(Guid.NewGuid(), "cv.pdf", "application/pdf", [], CancellationToken.None));
    }

    [Theory]
    [InlineData("cv.exe")]
    [InlineData("cv.png")]
    [InlineData("notes.zip")]
    public async Task UploadResumeAsync_UnsupportedExtension_Throws(string fileName)
    {
        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().UploadResumeAsync(Guid.NewGuid(), fileName, "application/octet-stream", [1, 2, 3], CancellationToken.None));
    }

    [Fact]
    public async Task UploadResumeAsync_TooLarge_Throws()
    {
        var oversized = new byte[5 * 1024 * 1024 + 1];

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().UploadResumeAsync(Guid.NewGuid(), "cv.pdf", "application/pdf", oversized, CancellationToken.None));
    }

    [Fact]
    public async Task UploadResumeAsync_ValidPdf_PersistsProfile()
    {
        var userId = Guid.NewGuid();
        var data = new byte[] { 0x25, 0x50, 0x44, 0x46 };

        var result = await CreateService().UploadResumeAsync(
            userId, "my-resume.pdf", "application/pdf", data, CancellationToken.None);

        _userRepository.Verify(repository => repository.UpsertProfileAsync(
            It.Is<UserProfile>(profile =>
                profile.UserId == userId &&
                profile.ResumeFileName == "my-resume.pdf" &&
                profile.ResumeData == data),
            It.IsAny<CancellationToken>()), Times.Once);
        Assert.Equal("my-resume.pdf", result.ResumeFileName);
        Assert.Equal("application/pdf", result.ResumeContentType);
    }

    [Fact]
    public async Task DownloadResumeAsync_ReturnsBytes()
    {
        var userId = Guid.NewGuid();
        var data = new byte[] { 0x25, 0x50, 0x44, 0x46 };
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                ResumeFileName = "cv.pdf",
                ResumeContentType = "application/pdf",
                ResumeData = data,
                UpdatedAt = DateTime.UtcNow
            });

        var result = await CreateService().DownloadResumeAsync(userId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal("cv.pdf", result.Value.Meta.ResumeFileName);
        Assert.Equal(data, result.Value.Data);
    }

    [Fact]
    public async Task DeleteResumeAsync_RemovesProfile()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.RemoveProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await CreateService().DeleteResumeAsync(userId, CancellationToken.None);

        _userRepository.Verify(repository => repository.RemoveProfileAsync(userId, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ParseResumeAsync_NoProfile_ReturnsNull()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserProfile?)null);

        var result = await CreateService().ParseResumeAsync(userId, CancellationToken.None);

        Assert.Null(result);
        _resumeParser.Verify(parser => parser.ParseAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<byte[]>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task ParseResumeAsync_WithResume_DelegatesToParser()
    {
        var userId = Guid.NewGuid();
        var data = new byte[] { 0x25, 0x50, 0x44, 0x46 };
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                ResumeFileName = "cv.txt",
                ResumeContentType = "text/plain",
                ResumeData = data,
                UpdatedAt = DateTime.UtcNow
            });
        _resumeParser
            .Setup(parser => parser.ParseAsync("cv.txt", "text/plain", data, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ResumeParseResult { Email = "jane@example.com" });

        var result = await CreateService().ParseResumeAsync(userId, CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal("jane@example.com", result!.Email);
        _resumeParser.Verify(parser => parser.ParseAsync(
            "cv.txt", "text/plain", data, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task GetProfileDetailsAsync_NoProfile_ReturnsEmptyDefaults()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserProfile?)null);

        var result = await CreateService().GetProfileDetailsAsync(userId, CancellationToken.None);

        Assert.Equal(string.Empty, result.Name);
        Assert.Equal(string.Empty, result.Email);
        Assert.Null(result.ResumeFileName);
        Assert.Null(result.UpdatedAt);
    }

    [Fact]
    public async Task UpdateProfileDetailsAsync_TrimsAndPersistsDetails()
    {
        var userId = Guid.NewGuid();
        var request = new UpdateProfileRequest
        {
            Name = "  Ada Lovelace  ",
            Email = "  ada@example.com ",
            Phone = " 555-0100 ",
            Resume = " 5+ years .NET ",
            CoverLetter = " Excited to apply "
        };

        var result = await CreateService().UpdateProfileDetailsAsync(userId, request, CancellationToken.None);

        _userRepository.Verify(repository => repository.UpsertProfileDetailsAsync(
            It.Is<UserProfile>(p =>
                p.UserId == userId &&
                p.FullName == "Ada Lovelace" &&
                p.ContactEmail == "ada@example.com" &&
                p.Phone == "555-0100" &&
                p.ResumeSummary == "5+ years .NET" &&
                p.CoverLetter == "Excited to apply"),
            It.IsAny<CancellationToken>()), Times.Once);
        Assert.Equal("Ada Lovelace", result.Name);
        Assert.Equal("ada@example.com", result.Email);
    }

    [Fact]
    public async Task GetResumeAsync_DetailsOnlyNoResume_ReturnsNull()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.GetProfileMetaAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                FullName = "Ada",
                ResumeFileName = string.Empty
            });

        var result = await CreateService().GetResumeAsync(userId, CancellationToken.None);

        Assert.Null(result);
    }
}

