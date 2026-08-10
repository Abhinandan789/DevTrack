using Xunit;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Application;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;
using Moq;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Tests;

public class ApplicationServiceTests
{
    private readonly Mock<IApplicationRepository> _applicationRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();

    private ApplicationService CreateService() =>
        new(_applicationRepository.Object, _userRepository.Object);

    private static ApplicationEntity BuildApplication(Guid userId, Guid jobId, ApplicationStatus status = ApplicationStatus.Applied) =>
        new()
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = jobId,
            Status = status,
            AppliedAt = DateTime.UtcNow,
            InterviewDate = null,
            Notes = null,
            Job = new Job { Id = jobId, Title = "Engineer", Company = "Acme" }
        };

    [Fact]
    public async Task ApplyAsync_NewApplication_CreatesWithAppliedStatus()
    {
        var userId = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        _applicationRepository
            .Setup(repository => repository.GetByUserIdAndJobIdAsync(userId, jobId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((ApplicationEntity?)null);
        _applicationRepository
            .Setup(repository => repository.CreateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity application, CancellationToken _) => Task.FromResult(application));

        var request = new CreateApplicationRequest
        {
            JobId = jobId,
            Title = "Engineer",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/jobs/1",
            Notes = "applied"
        };

        var response = await CreateService().ApplyAsync(userId, request, CancellationToken.None);

        Assert.Equal(ApplicationStatus.Applied, response.Status);
        Assert.Equal("Engineer", response.Title);
        Assert.Equal("Acme", response.Company);
        _applicationRepository.Verify(repository => repository.CreateAsync(
            It.Is<ApplicationEntity>(application => application.UserId == userId && application.JobId == jobId),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ApplyAsync_DuplicateApplication_Throws()
    {
        var userId = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        _applicationRepository
            .Setup(repository => repository.GetByUserIdAndJobIdAsync(userId, jobId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildApplication(userId, jobId));

        var request = new CreateApplicationRequest { JobId = jobId, Title = "Engineer", Company = "Acme" };

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService().ApplyAsync(userId, request, CancellationToken.None));
    }

    [Fact]
    public async Task ApplyAsync_EmptyJobId_Throws()
    {
        var request = new CreateApplicationRequest { JobId = Guid.Empty, Title = "Engineer", Company = "Acme" };

        await Assert.ThrowsAsync<ArgumentException>(() =>
            CreateService().ApplyAsync(Guid.NewGuid(), request, CancellationToken.None));
    }

    [Fact]
    public async Task GetApplicationAsync_OtherUsersApplication_Throws()
    {
        var ownerId = Guid.NewGuid();
        var application = BuildApplication(ownerId, Guid.NewGuid());
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService().GetApplicationAsync(Guid.NewGuid(), application.Id, CancellationToken.None));
    }

    [Fact]
    public async Task UpdateStatusAsync_Interview_SetsNormalizedUtcInterviewDate()
    {
        var userId = Guid.NewGuid();
        var application = BuildApplication(userId, Guid.NewGuid());
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);
        _applicationRepository
            .Setup(repository => repository.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var request = new UpdateApplicationStatusRequest
        {
            Status = ApplicationStatus.Interview,
            InterviewDate = new DateTime(2026, 8, 20, 10, 0, 0, DateTimeKind.Unspecified),
            Notes = "call scheduled"
        };

        var response = await CreateService().UpdateStatusAsync(userId, application.Id, request, CancellationToken.None);

        Assert.Equal(ApplicationStatus.Interview, response.Status);
        Assert.NotNull(response.InterviewDate);
        Assert.Equal(DateTimeKind.Utc, response.InterviewDate.Value.Kind);
        Assert.Equal(10, response.InterviewDate.Value.Hour);
    }

    [Fact]
    public async Task UpdateStatusAsync_NotInterview_ClearsInterviewDate()
    {
        var userId = Guid.NewGuid();
        var application = BuildApplication(userId, Guid.NewGuid(), ApplicationStatus.Interview);
        application.InterviewDate = DateTime.UtcNow;
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);
        _applicationRepository
            .Setup(repository => repository.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var request = new UpdateApplicationStatusRequest { Status = ApplicationStatus.Rejected };

        var response = await CreateService().UpdateStatusAsync(userId, application.Id, request, CancellationToken.None);

        Assert.Equal(ApplicationStatus.Rejected, response.Status);
        Assert.Null(response.InterviewDate);
    }

    [Fact]
    public async Task DeleteApplicationAsync_NotOwner_Throws()
    {
        var application = BuildApplication(Guid.NewGuid(), Guid.NewGuid());
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            CreateService().DeleteApplicationAsync(Guid.NewGuid(), application.Id, CancellationToken.None));
    }
}
