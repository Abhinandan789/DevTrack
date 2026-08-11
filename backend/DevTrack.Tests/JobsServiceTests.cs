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

    private static List<JobResponse> BuildJobs(int count)
    {
        return Enumerable.Range(1, count)
            .Select(index => new JobResponse
            {
                Id = Guid.NewGuid(),
                Title = $"Job {index}",
                Company = "Acme",
                Location = "Remote",
                Url = $"https://example.com/jobs/{index}"
            })
            .ToList();
    }

    [Fact]
    public async Task SearchJobsAsync_PaginatesResults()
    {
        _jobProvider
            .Setup(provider => provider.SearchJobsAsync(It.IsAny<JobSearchRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildJobs(25));

        var result = await CreateService().SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "2", PageSize = 10 });

        Assert.Equal(10, result.Items.Count);
        Assert.Equal("Job 11", result.Items[0].Title);
        Assert.Equal("Job 20", result.Items[^1].Title);
        Assert.Equal(25, result.Total);
        Assert.Equal(3, result.TotalPages);
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
    }

    [Fact]
    public async Task SearchJobsAsync_DefaultsPageSizeToTwelve()
    {
        _jobProvider
            .Setup(provider => provider.SearchJobsAsync(It.IsAny<JobSearchRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildJobs(25));

        var result = await CreateService().SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Equal(12, result.Items.Count);
        Assert.Equal(3, result.TotalPages);
    }

    [Fact]
    public async Task SearchJobsAsync_ClampsInvalidPageToOne()
    {
        _jobProvider
            .Setup(provider => provider.SearchJobsAsync(It.IsAny<JobSearchRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildJobs(5));

        var result = await CreateService().SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "0" });

        Assert.Equal(1, result.Page);
        Assert.Equal(5, result.Items.Count);
    }

    [Fact]
    public async Task SearchJobsAsync_EmptyFeed_ReturnsEmptyPage()
    {
        _jobProvider
            .Setup(provider => provider.SearchJobsAsync(It.IsAny<JobSearchRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<JobResponse>());

        var result = await CreateService().SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1", PageSize = 6 });

        Assert.Empty(result.Items);
        Assert.Equal(0, result.Total);
        Assert.Equal(1, result.TotalPages);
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
