using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Reminders;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;
using ApplicationEntity = DevTrack.Domain.Entities.Application;
using Moq;
using Xunit;

namespace DevTrack.Tests;

public class ReminderServiceTests
{
    private readonly Mock<IApplicationRepository> _applicationRepository = new();
    private readonly Mock<IEmailService> _emailService = new();
    private readonly Mock<IUserRepository> _userRepository = new();

    private ReminderService CreateService()
    {
        _emailService.SetupGet(service => service.IsConfigured).Returns(true);
        _emailService.Setup(service => service.SendAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<EmailAttachment?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        return new ReminderService(_applicationRepository.Object, _emailService.Object, _userRepository.Object);
    }

    private static ApplicationEntity BuildApplication(Guid userId, ApplicationStatus status, DateTime appliedAt, DateTime? interviewDate = null)
    {
        return new ApplicationEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = Guid.NewGuid(),
            Status = status,
            AppliedAt = appliedAt,
            InterviewDate = interviewDate,
            User = new User { Id = userId, Email = "candidate@example.com", Name = "Alex Candidate" },
            Job = new Job { Title = "Engineer", Company = "Acme", Location = "Remote", Url = "https://example.com/job" }
        };
    }

    [Fact]
    public async Task SendDueRemindersAsync_NoEmailProvider_ReturnsZeroWithoutQuerying()
    {
        _emailService.SetupGet(service => service.IsConfigured).Returns(false);
        var service = new ReminderService(_applicationRepository.Object, _emailService.Object, _userRepository.Object);

        var sent = await service.SendDueRemindersAsync(CancellationToken.None);

        Assert.Equal(0, sent);
        _applicationRepository.Verify(repository => repository.GetInterviewRemindersDueAsync(
            It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SendDueRemindersAsync_NothingDue_SendsNoEmail()
    {
        var service = CreateService();
        _applicationRepository
            .Setup(repository => repository.GetInterviewRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _applicationRepository
            .Setup(repository => repository.GetFollowUpRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        var sent = await service.SendDueRemindersAsync(CancellationToken.None);

        Assert.Equal(0, sent);
        _emailService.Verify(service => service.SendAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<EmailAttachment?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SendDueRemindersAsync_SendsDigestPerUserAndMarksItems()
    {
        var userId = Guid.NewGuid();
        var interview = BuildApplication(userId, ApplicationStatus.Interview, DateTime.UtcNow.AddDays(-5), DateTime.UtcNow.AddHours(24));
        var followUp = BuildApplication(userId, ApplicationStatus.Applied, DateTime.UtcNow.AddDays(-10));

        _applicationRepository
            .Setup(repository => repository.GetInterviewRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([interview]);
        _applicationRepository
            .Setup(repository => repository.GetFollowUpRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([followUp]);

        var service = CreateService();
        var sent = await service.SendDueRemindersAsync(CancellationToken.None);

        Assert.Equal(1, sent);
        _emailService.Verify(service => service.SendAsync(
            "candidate@example.com",
            It.Is<string>(subject => subject.Contains("1 upcoming interview") && subject.Contains("1 follow-up due")),
            It.Is<string>(html => html.Contains("Acme") && html.Contains("Time to follow up")),
            It.IsAny<EmailAttachment?>(),
            It.IsAny<CancellationToken>()), Times.Once);

        Assert.NotNull(interview.LastInterviewReminderSentAt);
        Assert.NotNull(followUp.LastFollowUpReminderSentAt);
        _applicationRepository.Verify(repository => repository.MarkRemindersSentAsync(
            It.Is<IReadOnlyCollection<ApplicationEntity>>(items => items.Count == 2),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SendDueRemindersAsync_AttachesResumeToFollowUpEmail()
    {
        var userId = Guid.NewGuid();
        var followUp = BuildApplication(userId, ApplicationStatus.Applied, DateTime.UtcNow.AddDays(-10));

        _applicationRepository
            .Setup(repository => repository.GetInterviewRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _applicationRepository
            .Setup(repository => repository.GetFollowUpRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([followUp]);
        _userRepository
            .Setup(repository => repository.GetProfileAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                ResumeFileName = "cv.pdf",
                ResumeContentType = "application/pdf",
                ResumeData = [0x25, 0x50, 0x44, 0x46]
            });

        var service = CreateService();
        await service.SendDueRemindersAsync(CancellationToken.None);

        _emailService.Verify(service => service.SendAsync(
            "candidate@example.com",
            It.IsAny<string>(),
            It.IsAny<string>(),
            It.Is<EmailAttachment?>(attachment =>
                attachment != null &&
                attachment.FileName == "cv.pdf" &&
                attachment.ContentType == "application/pdf"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SendDueRemindersAsync_EmailFails_DoesNotMarkItems()
    {
        var userId = Guid.NewGuid();
        var interview = BuildApplication(userId, ApplicationStatus.Interview, DateTime.UtcNow.AddDays(-5), DateTime.UtcNow.AddHours(24));

        _applicationRepository
            .Setup(repository => repository.GetInterviewRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([interview]);
        _applicationRepository
            .Setup(repository => repository.GetFollowUpRemindersDueAsync(It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        _emailService.SetupGet(service => service.IsConfigured).Returns(true);
        _emailService.Setup(service => service.SendAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<EmailAttachment?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var service = new ReminderService(_applicationRepository.Object, _emailService.Object, _userRepository.Object);
        var sent = await service.SendDueRemindersAsync(CancellationToken.None);

        Assert.Equal(0, sent);
        Assert.Null(interview.LastInterviewReminderSentAt);
        _applicationRepository.Verify(repository => repository.MarkRemindersSentAsync(
            It.IsAny<IReadOnlyCollection<ApplicationEntity>>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
