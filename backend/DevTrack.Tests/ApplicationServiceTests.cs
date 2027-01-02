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
    public async Task ApplyAsync_EmptyJobIdWithoutTitleOrCompany_Throws()
    {
        var request = new CreateApplicationRequest { JobId = Guid.Empty, Title = "", Company = "" };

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

    [Fact]
    public async Task ApplyAsync_ManualEntryWithoutJobId_CreatesJobApplicationAndInitialHistory()
    {
        var userId = Guid.NewGuid();
        _applicationRepository
            .Setup(repository => repository.GetByUserIdAndJobIdAsync(userId, It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ApplicationEntity?)null);
        _applicationRepository
            .Setup(repository => repository.CreateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity application, CancellationToken _) => Task.FromResult(application));

        var request = new CreateApplicationRequest
        {
            JobId = Guid.Empty,
            Title = "Backend Engineer",
            Company = "Stripe",
            Source = "Naukri",
            Status = ApplicationStatus.Assessment,
            Notes = "OA link received"
        };

        var response = await CreateService().ApplyAsync(userId, request, CancellationToken.None);

        Assert.Equal(ApplicationStatus.Assessment, response.Status);
        Assert.Equal("Naukri", response.SourcePlatform);
        Assert.Equal("Stripe", response.Company);
        Assert.NotEqual(Guid.Empty, response.JobId);

        _userRepository.Verify(repo => repo.CreateJobAsync(It.Is<Job>(j => j.Company == "Stripe" && j.Source == "Naukri"), It.IsAny<CancellationToken>()), Times.Once);
        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h => h.FromStatus == null && h.ToStatus == ApplicationStatus.Assessment && h.ChangeSource == "Naukri"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task UpdateStatusAsync_StatusChanged_RecordsHistoryEntry()
    {
        var userId = Guid.NewGuid();
        var application = BuildApplication(userId, Guid.NewGuid(), ApplicationStatus.Applied);
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);
        _applicationRepository
            .Setup(repository => repository.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        await CreateService().UpdateStatusAsync(
            userId,
            application.Id,
            new UpdateApplicationStatusRequest { Status = ApplicationStatus.Assessment, Notes = "HackerRank" },
            CancellationToken.None);

        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h =>
                h.ApplicationId == application.Id &&
                h.FromStatus == ApplicationStatus.Applied &&
                h.ToStatus == ApplicationStatus.Assessment),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task UpdateStatusAsync_SameStatusNotesOnly_DoesNotRecordDuplicateHistory()
    {
        var userId = Guid.NewGuid();
        var application = BuildApplication(userId, Guid.NewGuid(), ApplicationStatus.Applied);
        _applicationRepository
            .Setup(repository => repository.GetByIdAsync(application.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(application);
        _applicationRepository
            .Setup(repository => repository.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        await CreateService().UpdateStatusAsync(
            userId,
            application.Id,
            new UpdateApplicationStatusRequest { Status = ApplicationStatus.Applied, Notes = "Updated note only" },
            CancellationToken.None);

        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.IsAny<ApplicationStatusHistory>(),
            It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task PreviewCsvImportAsync_FlagsDuplicatesAndInvalidRows()
    {
        var userId = Guid.NewGuid();
        var existing = BuildApplication(userId, Guid.NewGuid(), ApplicationStatus.Applied);
        existing.Job.Company = "Acme Inc.";
        existing.Job.Title = "Senior Engineer";
        existing.AppliedAt = new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc);

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        const string csv = """
            Company,Role,Platform,Status,Applied Date,Notes
            Acme,Senior Engineer,Naukri,Applied,2027-01-03,"Already tracked"
            Linear,Product Engineer,Wellfound,Assessment,2027-01-02,"Take-home, due Friday"
            ,,Manual,Applied,2027-01-02,Missing fields
            Linear,Product Engineer,Wellfound,Applied,2027-01-04,Duplicate within file
            """;

        var preview = await CreateService().PreviewCsvImportAsync(userId, csv, CancellationToken.None);

        Assert.Equal(4, preview.TotalRows);
        Assert.Equal(1, preview.ValidNewRows);
        Assert.Equal(2, preview.DuplicateRows);
        Assert.Equal(1, preview.InvalidRows);
        Assert.Equal(ApplicationStatus.Assessment, preview.Rows[1].Status);
        Assert.Equal("Take-home, due Friday", preview.Rows[1].Notes);
    }

    [Fact]
    public void CsvApplicationParser_FlagsInvalidDatesAndMatchesOaAsStandaloneToken()
    {
        const string csv = """
            Company,Role,Status,Applied Date
            Acme,Engineer,Onboarding,2027-01-02
            Contoso,Developer,OA round,2027-01-02
            Northstar,SRE,Applied,not-a-date
            """;

        var rows = CsvApplicationParser.Parse(csv);

        Assert.Equal(3, rows.Count);
        Assert.Equal(ApplicationStatus.Applied, rows[0].Status); // "Onboarding" must NOT match "oa"
        Assert.Equal(ApplicationStatus.Assessment, rows[1].Status); // standalone "OA" matches
        Assert.NotNull(rows[2].Error);
        Assert.Contains("Invalid Applied Date", rows[2].Error);
    }

    [Fact]
    public async Task ApplyAsync_LongSourcePlatform_ClampsHistoryChangeSourceTo40Chars()
    {
        var userId = Guid.NewGuid();
        var longSource = new string('S', 55);
        _applicationRepository
            .Setup(repo => repo.GetByUserIdAndJobIdAsync(userId, It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ApplicationEntity?)null);
        _applicationRepository
            .Setup(repo => repo.CreateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity application, CancellationToken _) => Task.FromResult(application));

        var response = await CreateService().ApplyAsync(userId, new CreateApplicationRequest
        {
            JobId = Guid.Empty,
            Title = "Backend Engineer",
            Company = "Acme",
            Source = longSource
        }, CancellationToken.None);

        Assert.Equal(55, response.SourcePlatform.Length);
        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h => h.ChangeSource.Length == 40),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public void CsvApplicationParser_DateOnlyAppliedDate_AnchoredAtNoonUtc()
    {
        const string csv = """
            Company,Role,Status,Applied Date
            Acme,Backend Engineer,Applied,2027-01-02
            """;

        var rows = CsvApplicationParser.Parse(csv);

        Assert.Single(rows);
        Assert.Equal(new DateTime(2027, 1, 2, 12, 0, 0, DateTimeKind.Utc), rows[0].AppliedAt);
    }

    [Fact]
    public async Task ImportEmailsAsync_LongHistoryNote_ClampsTo1000Chars()
    {
        var userId = Guid.NewGuid();
        var existingId = Guid.NewGuid();
        var existing = BuildApplication(userId, Guid.NewGuid(), ApplicationStatus.Applied);
        existing.Id = existingId;
        existing.Job.Company = "Acme";
        existing.Job.Title = "Engineer";

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);
        _applicationRepository
            .Setup(repo => repo.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var result = await CreateService().ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest
            {
                Rows =
                [
                    new EmailApplicationRow
                    {
                        FileName = "long.eml",
                        Company = "Acme",
                        Title = "Engineer",
                        SourcePlatform = "Email",
                        Status = ApplicationStatus.Assessment,
                        Notes = new string('N', 1500),
                        Action = "Update",
                        MatchedApplicationId = existingId
                    }
                ]
            },
            CancellationToken.None);

        Assert.Equal(1, result.UpdatedCount);
        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h => h.Note != null && h.Note.Length == 1000),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
