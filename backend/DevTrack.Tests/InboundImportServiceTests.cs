using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.DTOs.Imports;
using DevTrack.Application.Interfaces;
using DevTrack.Application.Services.Imports;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;
using DevTrack.Infrastructure.Services.Email;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Tests;

public class InboundImportServiceTests
{
    private readonly Mock<IInboundImportRepository> _inboundRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Mock<IApplicationRepository> _applicationRepository = new();
    private readonly Mock<IApplicationService> _applicationService = new();
    private readonly Mock<IResendInboundClient> _resendClient = new();
    private readonly Mock<IWebhookSignatureVerifier> _signatureVerifier = new();

    private InboundImportService CreateService(string domain = "inbound.example.app") =>
        new(
            _inboundRepository.Object,
            _userRepository.Object,
            _applicationRepository.Object,
            _applicationService.Object,
            _resendClient.Object,
            _signatureVerifier.Object,
            new InboundEmailOptions { InboundDomain = domain });

    [Fact]
    public void SvixWebhookVerifier_AcceptsValidSignatureAndRejectsTamperedOrStale()
    {
        var secretBytes = Encoding.UTF8.GetBytes("test-signing-secret-key-32-bytes!");
        var whsec = "whsec_" + Convert.ToBase64String(secretBytes);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Resend:WebhookSecret"] = whsec })
            .Build();
        var verifier = new SvixWebhookVerifier(config);

        var body = """{"type":"email.received","data":{"email_id":"re_123"}}""";
        var id = "msg_test123";
        var ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var sigPayload = $"{id}.{ts}.{body}";
        using var hmac = new HMACSHA256(secretBytes);
        var validSig = "v1," + Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(sigPayload)));

        Assert.True(verifier.IsConfigured);
        Assert.True(verifier.Verify(body, id, ts, validSig));
        Assert.False(verifier.Verify(body + " ", id, ts, validSig));
        Assert.False(verifier.Verify(body, id, "1000000000", validSig));
        Assert.False(verifier.Verify(body, id, ts, "v1,AAAA"));
    }

    [Fact]
    public async Task ProcessResendWebhookAsync_InvalidSignature_ThrowsUnauthorized()
    {
        _signatureVerifier.SetupGet(v => v.IsConfigured).Returns(true);
        _signatureVerifier.Setup(v => v.Verify(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()))
            .Returns(false);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            CreateService().ProcessResendWebhookAsync("{}", "id", "ts", "sig"));
    }

    [Fact]
    public async Task ProcessResendWebhookAsync_ValidEmailReceived_ParsesAndQueuesPendingImport()
    {
        var user = new User { Id = Guid.NewGuid(), Email = "dev@example.com", InboundEmailToken = "abc123def456" };
        _signatureVerifier.SetupGet(v => v.IsConfigured).Returns(true);
        _signatureVerifier.Setup(v => v.Verify(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()))
            .Returns(true);
        _inboundRepository.Setup(r => r.GetUserByInboundTokenAsync("abc123def456", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _inboundRepository.Setup(r => r.ExistsByMessageIdAsync(user.Id, "<msg-1@wellfound.com>", It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _resendClient.SetupGet(c => c.IsConfigured).Returns(true);
        _resendClient.Setup(c => c.GetReceivedEmailAsync("re_email_1", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ReceivedEmailPayload
            {
                Id = "re_email_1",
                From = "Wellfound <team@hi.wellfound.com>",
                To = ["abc123def456@inbound.example.app"],
                Subject = "Application to Northstar successfully submitted",
                MessageId = "<msg-1@wellfound.com>",
                Text = "Your application has been submitted!\n* Backend Engineer\n<https://wellfound.com/jobs/100055-backend-engineer>\n* Northstar · Remote",
                CreatedAt = new DateTime(2027, 1, 2, 10, 0, 0, DateTimeKind.Utc)
            });

        InboundEmailImport? saved = null;
        _inboundRepository.Setup(r => r.CreateAsync(It.IsAny<InboundEmailImport>(), It.IsAny<CancellationToken>()))
            .Callback<InboundEmailImport, CancellationToken>((e, _) => saved = e)
            .ReturnsAsync((InboundEmailImport e, CancellationToken _) => e);

        var webhookBody = JsonSerializer.Serialize(new
        {
            type = "email.received",
            data = new
            {
                email_id = "re_email_1",
                to = new[] { "abc123def456@inbound.example.app" },
                message_id = "<msg-1@wellfound.com>"
            }
        });

        var result = await CreateService().ProcessResendWebhookAsync(webhookBody, "id", "ts", "sig");

        Assert.True(result.Handled);
        Assert.NotNull(saved);
        Assert.Equal(user.Id, saved!.UserId);
        Assert.Equal("Wellfound", saved.SourcePlatform);
        Assert.Equal("Northstar", saved.Company);
        Assert.Equal("Backend Engineer", saved.Title);
        Assert.Equal(ApplicationStatus.Applied, saved.Status);
        Assert.Equal("Pending", saved.ReviewState);
        Assert.Equal("High", saved.ConfidenceLevel);
    }

    [Fact]
    public async Task GetImportsAsync_ComputesLiveConflictAgainstRejectedApplication()
    {
        var userId = Guid.NewGuid();
        var existingAppId = Guid.NewGuid();
        _inboundRepository.Setup(r => r.GetByUserIdAsync(userId, "Pending", It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new InboundEmailImport
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    Company = "Contoso",
                    Title = "Platform Engineer",
                    SourcePlatform = "Wellfound",
                    Url = "https://wellfound.com/jobs/200010-platform-engineer",
                    Status = ApplicationStatus.Applied,
                    EmailDate = new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc),
                    ReviewState = "Pending"
                }
            ]);

        _applicationRepository.Setup(r => r.GetByUserIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new ApplicationEntity
                {
                    Id = existingAppId,
                    UserId = userId,
                    Status = ApplicationStatus.Rejected,
                    AppliedAt = new DateTime(2026, 12, 10, 0, 0, 0, DateTimeKind.Utc),
                    Job = new Job
                    {
                        Company = "Contoso",
                        Title = "Platform Engineer",
                        Url = "https://wellfound.com/jobs/200010-platform-engineer"
                    }
                }
            ]);

        var list = await CreateService().GetImportsAsync(userId, "Pending");

        Assert.Single(list);
        Assert.Equal("Conflict", list[0].Action);
        Assert.True(list[0].IsConflict);
        Assert.Equal(existingAppId, list[0].MatchedApplicationId);
        Assert.Equal(ApplicationStatus.Rejected, list[0].ExistingStatus);
    }
}
