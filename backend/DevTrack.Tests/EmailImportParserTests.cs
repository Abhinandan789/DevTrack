using System.Text;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Application;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;
using Moq;
using Xunit;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Tests;

public class EmailImportParserTests
{
    private readonly Mock<IApplicationRepository> _applicationRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();

    private ApplicationService CreateService() =>
        new(_applicationRepository.Object, _userRepository.Object);

    [Fact]
    public void EmlMessageParser_DecodesMultipartQuotedPrintableBase64AndEncodedSubject()
    {
        var html = """
            <html>
              <head><style>.x { color: red; }</style></head>
              <body>
                <p>Thank you for applying to <b>Acme Corp</b> for the <em>Staff Engineer</em> role.</p>
                <a href="https://acme.greenhouse.io/jobs/42">View Job</a>
                <a href="https://acme.greenhouse.io/unsubscribe">Unsubscribe</a>
              </body>
            </html>
            """;
        var htmlBase64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(html));
        var subjectEncoded = "=?UTF-8?B?" + Convert.ToBase64String(Encoding.UTF8.GetBytes("Application Received — Staff Engineer")) + "?=";

        var rawEml = $"""
            From: "Acme Recruiting" <no-reply@us.greenhouse-mail.io>
            To: dev@example.com
            Subject: {subjectEncoded}
            Date: Fri, 02 Jan 2027 10:15:00 +0530
            MIME-Version: 1.0
            Content-Type: multipart/alternative; boundary="b123"

            --b123
            Content-Type: text/plain; charset="UTF-8"
            Content-Transfer-Encoding: quoted-printable

            Thank you for applying for the Staff Engineer position at=
             Acme Corp.
            View details at https://acme.greenhouse.io/jobs/42

            --b123
            Content-Type: text/html; charset="UTF-8"
            Content-Transfer-Encoding: base64

            {htmlBase64}

            --b123--
            """;

        var parsed = EmlMessageParser.Parse(rawEml);

        Assert.Equal("Application Received — Staff Engineer", parsed.Subject);
        Assert.Equal("Acme Recruiting", parsed.FromName);
        Assert.Equal("no-reply@us.greenhouse-mail.io", parsed.FromAddress);
        Assert.NotNull(parsed.Date);
        Assert.Contains("Staff Engineer position at Acme Corp", parsed.PlainText);
        Assert.Contains("https://acme.greenhouse.io/jobs/42", parsed.ExtractedLinks);
    }

    [Fact]
    public void JobEmailParser_NaukriConfirmation_ParsesCompanyRolePlatformAndHighConfidence()
    {
        var eml = """
            From: Naukri Alerts <noreply@naukri.com>
            Subject: You have successfully applied to Senior Backend Engineer at Swiggy | Naukri.com
            Date: Thu, 01 Jan 2027 09:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Hi Candidate,
            You have successfully applied to Senior Backend Engineer at Swiggy in Bengaluru.
            Track your application: https://www.naukri.com/job-listings-123456
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "naukri-swiggy.eml");

        Assert.Equal("Naukri", row.SourcePlatform);
        Assert.Equal("Swiggy", row.Company);
        Assert.Equal("Senior Backend Engineer", row.Title);
        Assert.Equal("Bengaluru", row.Location);
        Assert.Equal(ApplicationStatus.Applied, row.Status);
        Assert.Equal("High", row.ConfidenceLevel);
        Assert.True(row.ConfidenceScore >= 75);
        Assert.Equal("https://www.naukri.com/job-listings-123456", row.Url);
        Assert.Null(row.Error);
    }

    [Fact]
    public void JobEmailParser_WellfoundAssessment_DetectsAssessmentStage()
    {
        var eml = """
            From: Wellfound <notifications@wellfound.com>
            Subject: Your application for Full Stack Engineer at Linear
            Date: Fri, 02 Jan 2027 08:30:00 +0000
            Content-Type: text/plain; charset=utf-8

            Hi there,
            Linear has invited you to complete a coding challenge on HackerRank.
            Please submit the take-home assignment within 48 hours.
            https://wellfound.com/jobs/987654
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "wellfound-linear.eml");

        Assert.Equal("Wellfound", row.SourcePlatform);
        Assert.Equal("Linear", row.Company);
        Assert.Equal("Full Stack Engineer", row.Title);
        Assert.Equal(ApplicationStatus.Assessment, row.Status);
        Assert.Equal("High", row.ConfidenceLevel);
        Assert.Null(row.Error);
    }

    [Fact]
    public void JobEmailParser_LinkedInConfirmation_ExtractsRoleFromBodyLine()
    {
        var eml = """
            From: LinkedIn <jobs-noreply@linkedin.com>
            Subject: Your application was sent to Stripe
            Date: Fri, 02 Jan 2027 07:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Your application was sent to Stripe
            Staff Software Engineer
            Bengaluru, India
            View job: https://www.linkedin.com/jobs/view/4012345678
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "linkedin-stripe.eml");

        Assert.Equal("LinkedIn", row.SourcePlatform);
        Assert.Equal("Stripe", row.Company);
        Assert.Equal("Staff Software Engineer", row.Title);
        Assert.Equal(ApplicationStatus.Applied, row.Status);
        Assert.Contains("linkedin.com/jobs/view/4012345678", row.Url);
    }

    [Fact]
    public void JobEmailParser_RejectionPrecedesAppliedPhrase()
    {
        var eml = """
            From: Talent Team <no-reply@us.greenhouse-mail.io>
            Subject: Update on your application for Backend Engineer at Datadog
            Date: Fri, 02 Jan 2027 12:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Thank you for applying for the Backend Engineer position at Datadog.
            Unfortunately, we will not be proceeding with your application at this time and have decided to move forward with other candidates.
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "datadog-reject.eml");

        Assert.Equal("Greenhouse", row.SourcePlatform);
        Assert.Equal(ApplicationStatus.Rejected, row.Status);
        Assert.Equal("Datadog", row.Company);
        Assert.Equal("Backend Engineer", row.Title);
    }

    [Fact]
    public void JobEmailParser_InterviewEmail_ExtractsInterviewDate()
    {
        var eml = """
            From: Recruiting <no-reply@ashbyhq.com>
            Subject: Interview invitation for Platform Engineer at Vercel
            Date: Fri, 02 Jan 2027 11:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            We would love to invite you to interview for the Platform Engineer role at Vercel.
            Your phone screen is scheduled for January 15, 2027 via Google Meet: https://meet.google.com/abc-defg-hij
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "vercel-interview.eml");

        Assert.Equal("Ashby", row.SourcePlatform);
        Assert.Equal(ApplicationStatus.Interview, row.Status);
        Assert.NotNull(row.InterviewDate);
        Assert.Equal(new DateTime(2027, 1, 15), row.InterviewDate!.Value.Date);
    }

    [Fact]
    public void JobEmailParser_JobAlertDigest_PenalizesConfidence()
    {
        var eml = """
            From: LinkedIn Job Alerts <jobalerts-noreply@linkedin.com>
            Subject: Daily job alert: 15 new jobs posted today
            Date: Fri, 02 Jan 2027 06:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Here are recommended jobs for you and jobs matching your search.
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "alert.eml");

        Assert.Equal("Low", row.ConfidenceLevel);
        Assert.Contains(row.MatchedSignals, s => s.Contains("Warning", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task PreviewEmailImportAsync_DetectsExistingAndBatchDuplicates()
    {
        var userId = Guid.NewGuid();
        var existing = new ApplicationEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = Guid.NewGuid(),
            Status = ApplicationStatus.Applied,
            AppliedAt = new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            Job = new Job { Id = Guid.NewGuid(), Company = "Swiggy Pvt. Ltd.", Title = "Senior Backend Engineer" }
        };

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        var naukriDup = """
            From: Naukri <noreply@naukri.com>
            Subject: You have successfully applied to Senior Backend Engineer at Swiggy
            Date: Fri, 02 Jan 2027 09:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Successfully applied.
            """;

        var newWellfound = """
            From: Wellfound <notifications@wellfound.com>
            Subject: Your application for Product Engineer at Linear
            Date: Fri, 02 Jan 2027 09:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Application received.
            """;

        var preview = await CreateService().PreviewEmailImportAsync(
            userId,
            [
                ("swiggy.eml", naukriDup),
                ("linear-1.eml", newWellfound),
                ("linear-2.eml", newWellfound)
            ],
            CancellationToken.None);

        Assert.Equal(3, preview.TotalFiles);
        Assert.Equal(1, preview.ValidNewRows);
        Assert.Equal(2, preview.DuplicateRows);
        Assert.True(preview.Rows[0].IsDuplicate);
        Assert.Equal(existing.Id, preview.Rows[0].DuplicateApplicationId);
        Assert.False(preview.Rows[1].IsDuplicate);
        Assert.True(preview.Rows[2].IsDuplicate);
    }

    [Fact]
    public void JobEmailParser_RealWellfoundConfirmationFormat_ParsesCompanyRoleLocationCleanUrlAndHighConfidence()
    {
        var eml = """
            From: "Wellfound" <team@hi.wellfound.com>
            Subject: Application to Northstar Labs successfully submitted
            Date: Sun, 13 Dec 2026 07:37:38 +0000
            MIME-Version: 1.0
            Content-Type: text/plain; charset="UTF-8"
            Content-Transfer-Encoding: quoted-printable

            Your application has been submitted! =0A=0A=
            * Software Engineer =0A<https://wellfound.com/jobs/100002-software-engineer=3Femail_uid=3D&utm_campaign=3D&utm_content=3Dsoftware-engineer&utm_medium=3D&utm_source=3D&utm_term=3D>=0A=
            * Northstar Labs =C2=B7 San Francisco =C2=B7 Bengaluru =C2=B7 Cape Town =C2=B7 Remote =0A=
            * =E2=82=B960-80K =0A=0A=
            Location =0A San Francisco, Bengaluru =0A
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "Application_to_Northstar_successfully_submitted.eml");

        Assert.Equal("Wellfound", row.SourcePlatform);
        Assert.Equal("Northstar Labs", row.Company);
        Assert.Equal("Software Engineer", row.Title);
        Assert.Equal("San Francisco, Bengaluru", row.Location);
        Assert.Equal(ApplicationStatus.Applied, row.Status);
        Assert.Equal("High", row.ConfidenceLevel);
        Assert.Equal(100, row.ConfidenceScore);
        Assert.Equal("https://wellfound.com/jobs/100002-software-engineer", row.Url);
        Assert.Null(row.Error);
    }

    [Fact]
    public void JobEmailParser_WellfoundExpiredUpdate_MapsToRejectedWithRoleAndCompany()
    {
        var eml = """
            From: Wellfound <team@hi.wellfound.com>
            Subject: An update from Contoso
            Date: Thu, 31 Dec 2026 16:29:00 +0000
            Content-Type: text/plain; charset=utf-8

            An update about your application
            Your applications to the following companies have expired.

            Full Stack Engineer
            <https://wellfound.com/jobs/100003-full-stack-engineer?email_uid=&utm_source=>
            Contoso · San Francisco · Singapore · Remote
            Expired, Applied 25 days ago
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "contoso-expired.eml");

        Assert.Equal("Wellfound", row.SourcePlatform);
        Assert.Equal("Contoso", row.Company);
        Assert.Equal("Full Stack Engineer", row.Title);
        Assert.Equal("San Francisco, Singapore, Remote", row.Location);
        Assert.Equal(ApplicationStatus.Rejected, row.Status);
        Assert.Equal("https://wellfound.com/jobs/100003-full-stack-engineer", row.Url);
        Assert.Equal("High", row.ConfidenceLevel);
    }

    [Fact]
    public void JobEmailParser_WellfoundMatchRecruiterAssignment_DetectsAssessment()
    {
        var eml = """
            From: Recruiter via Wellfound Match <conversation-123@remail.wellfound.com>
            Subject: Re: Candidate and Acme
            Date: Fri, 18 Dec 2026 19:39:06 +0000
            Content-Type: text/plain; charset=utf-8

            Hi,
            Thank you for applying for the Software Engineer role at Acme.
            As the next step, we would like you to complete a short practical assignment.
            Assignment Link: https://forms.gle/example123
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "acme-assignment.eml");

        Assert.Equal("Wellfound", row.SourcePlatform);
        Assert.Equal("Acme", row.Company);
        Assert.Equal("Software Engineer", row.Title);
        Assert.Equal(ApplicationStatus.Assessment, row.Status);
        Assert.Equal("High", row.ConfidenceLevel);
    }

    [Fact]
    public void JobEmailParser_DirectCompanyAssessmentEmail_ParsesCompanyAndAssessmentStage()
    {
        var eml = """
            From: HR Team <hr@acme.com>
            Subject: Acme | Assessment Submission – Deadline 29 December
            Date: Tue, 29 Dec 2026 15:43:49 +0530
            Content-Type: text/plain; charset=utf-8

            Congratulations on being shortlisted for the role at Acme!
            Please resubmit the assignment using the link below.
            Assignment link: https://forms.gle/example456
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "acme-direct-assessment.eml");

        Assert.Equal("Acme", row.Company);
        Assert.Equal(ApplicationStatus.Assessment, row.Status);
    }

    [Fact]
    public void JobEmailParser_NaukriThanksForApplying_ExtractsCompanyAndPlatform()
    {
        var eml = """
            From: Example AI <naukri@messages.naukri.com>
            Subject: Thanks for applying to Example AI
            Date: Tue, 17 Nov 2026 20:31:18 +0530
            Content-Type: text/plain; charset=utf-8

            Hi,
            Thank you for applying to Example AI. We have received your application.
            Applies are a click away on the Naukri app.
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "naukri-example.eml");

        Assert.Equal("Naukri", row.SourcePlatform);
        Assert.Equal("Example AI", row.Company);
        Assert.Equal(ApplicationStatus.Applied, row.Status);
    }

    [Fact]
    public void JobEmailParser_NaukriNeoEarlyAlert_IsFlaggedLowConfidence()
    {
        var eml = """
            From: Naukri <donotreply@naukri.com>
            Subject: Neo Early Alert: ExampleCorp is Hiring for .NET Developer
            Date: Wed, 30 Dec 2026 20:42:05 +0530
            Content-Type: text/plain; charset=utf-8

            ExampleCorp is hiring for .NET Developer. Apply now!
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "neo-alert.eml");

        Assert.Equal("Low", row.ConfidenceLevel);
        Assert.Contains(row.MatchedSignals, s => s.Contains("Warning", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void JobEmailParser_AmbitionBoxNaukriConfirmation_MapsPlatformToNaukri()
    {
        var eml = """
            From: AmbitionBox <reviews@ambitionbox.com>
            Subject: =?UTF-8?Q?=E2=AD=90_You_applied_to_Globex_Inc_-_see_what_employees_have_to_say!?=
            Date: Fri, 04 Dec 2026 08:57:10 +0530
            Content-Type: text/html; charset=utf-8

            <html><body><div>Hi Candidate, You've applied for a job at Globex Inc on Naukri.</div></body></html>
            """;

        var row = JobEmailParser.Parse(EmlMessageParser.Parse(eml), "ambitionbox-globex.eml");

        Assert.Equal("Naukri", row.SourcePlatform);
        Assert.Equal("Globex Inc", row.Company);
        Assert.Equal(ApplicationStatus.Applied, row.Status);
        Assert.Contains(row.MatchedSignals, s => s.Contains("AmbitionBox confirmation for Naukri", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task PreviewAndImportEmails_MatchesOlderApplicationByUrlAndUpdatesStageWithHistory()
    {
        var userId = Guid.NewGuid();
        var existingId = Guid.NewGuid();
        var existing = new ApplicationEntity
        {
            Id = existingId,
            UserId = userId,
            JobId = Guid.NewGuid(),
            SourcePlatform = "Wellfound",
            Status = ApplicationStatus.Applied,
            AppliedAt = new DateTime(2026, 12, 6, 13, 12, 39, DateTimeKind.Utc),
            Notes = "Initial application",
            Job = new Job
            {
                Id = Guid.NewGuid(),
                Company = "Contoso",
                Title = "Full Stack Engineer",
                Url = "https://wellfound.com/jobs/100003-full-stack-engineer"
            }
        };

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);
        _applicationRepository
            .Setup(repo => repo.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var updateEml = """
            From: Wellfound <team@hi.wellfound.com>
            Subject: An update from Contoso
            Date: Thu, 31 Dec 2026 16:29:00 +0000
            Content-Type: text/plain; charset=utf-8

            An update about your application
            Your applications to the following companies have expired.

            Full Stack Engineer
            <https://wellfound.com/jobs/100003-full-stack-engineer?utm_source=test>
            Contoso · San Francisco · Singapore · Remote
            Expired, Applied 25 days ago
            """;

        var service = CreateService();
        var preview = await service.PreviewEmailImportAsync(userId, [("update.eml", updateEml)], CancellationToken.None);

        Assert.Equal(1, preview.UpdateRows);
        Assert.Equal(0, preview.ValidNewRows);
        Assert.Equal(0, preview.DuplicateRows);
        Assert.Equal("Update", preview.Rows[0].Action);
        Assert.Equal(existingId, preview.Rows[0].MatchedApplicationId);
        Assert.Equal(ApplicationStatus.Applied, preview.Rows[0].ExistingStatus);
        Assert.Equal(ApplicationStatus.Rejected, preview.Rows[0].Status);

        var result = await service.ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest { Rows = preview.Rows },
            CancellationToken.None);

        Assert.Equal(1, result.UpdatedCount);
        Assert.Equal(0, result.ImportedCount);
        Assert.Equal(ApplicationStatus.Rejected, existing.Status);
        Assert.Equal(new DateTime(2026, 12, 6, 13, 12, 39, DateTimeKind.Utc), existing.AppliedAt);
        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h =>
                h.ApplicationId == existingId &&
                h.FromStatus == ApplicationStatus.Applied &&
                h.ToStatus == ApplicationStatus.Rejected &&
                h.ChangedAt.Date == new DateTime(2026, 12, 31)),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData(ApplicationStatus.Rejected, ApplicationStatus.Applied)]
    [InlineData(ApplicationStatus.Offer, ApplicationStatus.Assessment)]
    [InlineData(ApplicationStatus.Offer, ApplicationStatus.Rejected)]
    [InlineData(ApplicationStatus.Interview, ApplicationStatus.Applied)]
    [InlineData(ApplicationStatus.Assessment, ApplicationStatus.Applied)]
    public async Task PreviewEmailImportAsync_ExistingStageAheadOfEmail_FlagsConflictInsteadOfUpdating(
        ApplicationStatus existingStatus,
        ApplicationStatus incomingStatus)
    {
        var userId = Guid.NewGuid();
        var existingId = Guid.NewGuid();
        var existing = new ApplicationEntity
        {
            Id = existingId,
            UserId = userId,
            JobId = Guid.NewGuid(),
            SourcePlatform = "Wellfound",
            Status = existingStatus,
            AppliedAt = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            Job = new Job
            {
                Id = Guid.NewGuid(),
                Company = "Acme",
                Title = "Software Engineer",
                Url = "https://wellfound.com/jobs/100001-software-engineer"
            }
        };

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        var bodyPhrase = incomingStatus switch
        {
            ApplicationStatus.Applied => "Your application has been submitted!",
            ApplicationStatus.Assessment => "Please complete a coding challenge on HackerRank.",
            ApplicationStatus.Rejected => "Unfortunately, we will not be proceeding with your application.",
            _ => "Thank you for applying."
        };

        var eml = $"""
            From: Wellfound <team@hi.wellfound.com>
            Subject: Application to Acme successfully submitted
            Date: Sun, 06 Dec 2026 10:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            {bodyPhrase}
            * Software Engineer
            <https://wellfound.com/jobs/100001-software-engineer>
            """;

        var preview = await CreateService().PreviewEmailImportAsync(userId, [("conflict.eml", eml)], CancellationToken.None);

        Assert.Equal(1, preview.ConflictRows);
        Assert.Equal(0, preview.UpdateRows);
        Assert.Equal(0, preview.ValidNewRows);
        Assert.Equal("Conflict", preview.Rows[0].Action);
        Assert.True(preview.Rows[0].IsConflict);
        Assert.Equal(existingId, preview.Rows[0].MatchedApplicationId);
        Assert.Equal(existingStatus, preview.Rows[0].ExistingStatus);
        Assert.Contains("Conflict:", preview.Rows[0].ConflictReason);
    }

    [Fact]
    public async Task ImportEmailsAsync_DowngradeBlockedWithoutOverride_AndAllowedWithExplicitOverride()
    {
        var userId = Guid.NewGuid();
        var existingId = Guid.NewGuid();
        var existing = new ApplicationEntity
        {
            Id = existingId,
            UserId = userId,
            JobId = Guid.NewGuid(),
            SourcePlatform = "Wellfound",
            Status = ApplicationStatus.Rejected,
            AppliedAt = new DateTime(2026, 12, 6, 0, 0, 0, DateTimeKind.Utc),
            Job = new Job { Id = Guid.NewGuid(), Company = "Acme", Title = "Software Engineer" }
        };

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);
        _applicationRepository
            .Setup(repo => repo.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var service = CreateService();

        // Attempt downgrade without AllowDowngrade — must be blocked.
        var blocked = await service.ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest
            {
                Rows =
                [
                    new EmailApplicationRow
                    {
                        FileName = "older-applied.eml",
                        Company = "Acme",
                        Title = "Software Engineer",
                        SourcePlatform = "Wellfound",
                        Status = ApplicationStatus.Applied,
                        Action = "Update",
                        MatchedApplicationId = existingId,
                        AllowDowngrade = false
                    }
                ]
            },
            CancellationToken.None);

        Assert.Equal(0, blocked.UpdatedCount);
        Assert.Equal(1, blocked.SkippedDuplicateCount);
        Assert.Equal(ApplicationStatus.Rejected, existing.Status);

        // Now explicitly override — must update and tag history note.
        var overridden = await service.ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest
            {
                Rows =
                [
                    new EmailApplicationRow
                    {
                        FileName = "older-applied.eml",
                        Company = "Acme",
                        Title = "Software Engineer",
                        SourcePlatform = "Wellfound",
                        Status = ApplicationStatus.Applied,
                        Notes = "Reopened manually",
                        Action = "Update",
                        MatchedApplicationId = existingId,
                        AllowDowngrade = true
                    }
                ]
            },
            CancellationToken.None);

        Assert.Equal(1, overridden.UpdatedCount);
        Assert.Equal(ApplicationStatus.Applied, existing.Status);
        _applicationRepository.Verify(repo => repo.AddHistoryAsync(
            It.Is<ApplicationStatusHistory>(h =>
                h.ApplicationId == existingId &&
                h.FromStatus == ApplicationStatus.Rejected &&
                h.ToStatus == ApplicationStatus.Applied &&
                h.Note != null &&
                h.Note.Contains("manual override")),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task PreviewEmailImportAsync_PreservesIdentityQueryParamsInUrlMatching()
    {
        var userId = Guid.NewGuid();
        var existing = new ApplicationEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = Guid.NewGuid(),
            Status = ApplicationStatus.Applied,
            AppliedAt = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            Job = new Job
            {
                Id = Guid.NewGuid(),
                Company = "Acme",
                Title = "Software Engineer",
                Url = "https://www.linkedin.com/jobs/view/?currentJobId=111111"
            }
        };

        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        var distinctRoleEml = """
            From: LinkedIn <jobs-noreply@linkedin.com>
            Subject: Your application was sent to Globex
            Date: Fri, 04 Dec 2026 09:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Your application was sent to Globex
            Platform Engineer
            Remote
            https://www.linkedin.com/jobs/view/?currentJobId=222222&trk=email
            """;

        var preview = await CreateService().PreviewEmailImportAsync(userId, [("globex.eml", distinctRoleEml)], CancellationToken.None);

        Assert.Equal(1, preview.ValidNewRows);
        Assert.Equal(0, preview.DuplicateRows);
        Assert.Equal("Create", preview.Rows[0].Action);
    }

    [Fact]
    public async Task PreviewAndImportEmails_MergesSameRoleFollowUpWithinBatch()
    {
        var userId = Guid.NewGuid();
        _applicationRepository
            .Setup(repo => repo.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _applicationRepository
            .Setup(repo => repo.CreateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));
        _applicationRepository
            .Setup(repo => repo.UpdateAsync(It.IsAny<ApplicationEntity>(), It.IsAny<CancellationToken>()))
            .Returns((ApplicationEntity entity, CancellationToken _) => Task.FromResult(entity));

        var appliedEml = """
            From: Wellfound <team@hi.wellfound.com>
            Subject: Application to Contoso successfully submitted
            Date: Sun, 06 Dec 2026 10:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Your application has been submitted!
            * Full Stack Engineer
            <https://wellfound.com/jobs/777777-full-stack-engineer>
            """;

        var rejectedEml = """
            From: Wellfound <team@hi.wellfound.com>
            Subject: An update from Contoso
            Date: Thu, 31 Dec 2026 16:00:00 +0000
            Content-Type: text/plain; charset=utf-8

            Your applications to the following companies have expired.
            Full Stack Engineer
            <https://wellfound.com/jobs/777777-full-stack-engineer>
            Contoso · Remote
            """;

        var service = CreateService();
        // Deliberately pass rejected first to confirm chronological sorting merges properly.
        var preview = await service.PreviewEmailImportAsync(
            userId,
            [("rejected.eml", rejectedEml), ("applied.eml", appliedEml)],
            CancellationToken.None);

        Assert.Equal(1, preview.ValidNewRows);
        Assert.Equal(1, preview.UpdateRows);
        Assert.Equal("Create", preview.Rows[0].Action);
        Assert.Equal(ApplicationStatus.Applied, preview.Rows[0].Status);
        Assert.Equal("Update", preview.Rows[1].Action);
        Assert.Equal(ApplicationStatus.Rejected, preview.Rows[1].Status);

        var result = await service.ImportEmailsAsync(
            userId,
            new EmailImportConfirmRequest { Rows = preview.Rows },
            CancellationToken.None);

        Assert.Equal(1, result.ImportedCount);
        Assert.Equal(0, result.FailedCount);
        Assert.Single(result.ImportedApplications);
        Assert.Equal(ApplicationStatus.Rejected, result.ImportedApplications[0].Status);
    }
}
