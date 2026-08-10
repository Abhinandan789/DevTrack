using Xunit;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Jobs;
using DevTrack.Domain.Entities;
using Moq;

namespace DevTrack.Tests;

public class JobsServiceTests
{
    private readonly Mock<IJobProvider> _jobProvider = new();
    private readonly Mock<IUserRepository> _userRepository = new();

    private JobsService CreateService() => new(_jobProvider.Object, _userRepository.Object);

    [Fact]
    public async Task SaveJobAsync_EmptyUserId_Throws()
    {
        var request = new SaveJobRequest
        {
            JobId = Guid.NewGuid(),
            Title = "Engineer",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/jobs/1"
        };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().SaveJobAsync(Guid.Empty, request, CancellationToken.None));
    }

    [Fact]
    public async Task SaveJobAsync_EmptyJobId_Throws()
    {
        var request = new SaveJobRequest
        {
            JobId = Guid.Empty,
            Title = "Engineer",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/jobs/1"
        };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().SaveJobAsync(Guid.NewGuid(), request, CancellationToken.None));
    }

    [Fact]
    public async Task SaveJobAsync_ValidRequest_PersistsJobAndSavedJob()
    {
        var userId = Guid.NewGuid();
        var request = new SaveJobRequest
        {
            JobId = Guid.NewGuid(),
            Title = "Engineer",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/jobs/1",
            Source = "Remotive"
        };

        var response = await CreateService().SaveJobAsync(userId, request, CancellationToken.None);

        _userRepository.Verify(repository => repository.UpsertJobAsync(
            It.Is<Job>(job => job.Id == request.JobId && job.Source == "Remotive"),
            It.IsAny<CancellationToken>()), Times.Once);
        _userRepository.Verify(repository => repository.SaveJobAsync(
            userId,
            It.Is<SavedJob>(savedJob => savedJob.JobId == request.JobId),
            It.IsAny<CancellationToken>()), Times.Once);
        Assert.Equal(request.JobId, response.JobId);
        Assert.Equal("Engineer", response.Title);
    }

    [Fact]
    public async Task DeleteSavedJobAsync_UserNotFound_Throws()
    {
        var userId = Guid.NewGuid();
        _userRepository
            .Setup(repository => repository.GetByIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            CreateService().DeleteSavedJobAsync(userId, Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public async Task GetSavedJobsAsync_MapsJobs()
    {
        var userId = Guid.NewGuid();
        var savedJob = new SavedJob
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = Guid.NewGuid(),
            SavedAt = DateTime.UtcNow,
            Job = new Job { Title = "Engineer", Company = "Acme", Location = "Remote", Url = "https://example.com/jobs/1" }
        };
        _userRepository
            .Setup(repository => repository.GetSavedJobsAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([savedJob]);

        var response = await CreateService().GetSavedJobsAsync(userId, CancellationToken.None);

        var item = Assert.Single(response);
        Assert.Equal(savedJob.JobId, item.JobId);
        Assert.Equal("Engineer", item.Title);
        Assert.Equal("Acme", item.Company);
    }
}
