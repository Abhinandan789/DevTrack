using System.Net;
using System.Text.Json;
using DevTrack.Application.Interfaces;
using DevTrack.Infrastructure.Services.Email;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace DevTrack.Tests;

public class ResendEmailServiceTests
{
    private static ResendEmailService BuildService(
        bool withKey = true,
        Func<HttpRequestMessage, HttpResponseMessage>? responder = null)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Resend:ApiKey"] = withKey ? "re_test-key" : null,
            ["Resend:FromEmail"] = "DevTrack <onboarding@resend.dev>"
        }).Build();

        var handler = new FakeHttpMessageHandler(responder ?? (_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("""{ "id": "email_123" }""", System.Text.Encoding.UTF8, "application/json")
        }));

        return new ResendEmailService(
            new HttpClient(handler) { BaseAddress = new Uri("https://api.resend.com/") },
            config,
            NullLogger<ResendEmailService>.Instance);
    }

    [Fact]
    public void IsConfigured_MissingKey_ReturnsFalse()
    {
        Assert.False(BuildService(withKey: false).IsConfigured);
    }

    [Fact]
    public void IsConfigured_WithKey_ReturnsTrue()
    {
        Assert.True(BuildService(withKey: true).IsConfigured);
    }

    [Fact]
    public async Task SendAsync_NoKey_ReturnsFalseWithoutCallingApi()
    {
        var called = false;
        var service = BuildService(withKey: false, responder: _ =>
        {
            called = true;
            return new HttpResponseMessage(HttpStatusCode.OK);
        });

        var sent = await service.SendAsync("to@example.com", "Subject", "<p>Hi</p>", null, CancellationToken.None);

        Assert.False(sent);
        Assert.False(called);
    }

    [Fact]
    public async Task SendAsync_Success_PostsExpectedPayload()
    {
        HttpRequestMessage? captured = null;

        var service = BuildService(responder: request =>
        {
            captured = request;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{ "id": "email_123" }""", System.Text.Encoding.UTF8, "application/json")
            };
        });

        var sent = await service.SendAsync("to@example.com", "Hello", "<p>Hi</p>", null, CancellationToken.None);

        Assert.True(sent);
        Assert.NotNull(captured);
        Assert.Equal(HttpMethod.Post, captured.Method);
        Assert.Equal("/emails", captured.RequestUri!.PathAndQuery);
        Assert.Equal("Bearer re_test-key", captured.Headers.Authorization?.ToString());

        var body = JsonSerializer.Deserialize<JsonElement>(await captured.Content!.ReadAsStringAsync());
        Assert.Equal("DevTrack <onboarding@resend.dev>", body.GetProperty("from").GetString());
        Assert.Equal("to@example.com", body.GetProperty("to")[0].GetString());
        Assert.Equal("Hello", body.GetProperty("subject").GetString());
        Assert.Equal("<p>Hi</p>", body.GetProperty("html").GetString());
    }

    [Fact]
    public async Task SendAsync_ApiFailure_ReturnsFalse()
    {
        var service = BuildService(responder: _ => new HttpResponseMessage(HttpStatusCode.InternalServerError)
        {
            Content = new StringContent("failed", System.Text.Encoding.UTF8)
        });

        var sent = await service.SendAsync("to@example.com", "Subject", "<p>Hi</p>", null, CancellationToken.None);

        Assert.False(sent);
    }

    [Fact]
    public async Task SendAsync_WithAttachment_SendsBase64Content()
    {
        HttpRequestMessage? captured = null;

        var service = BuildService(responder: request =>
        {
            captured = request;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{ "id": "email_123" }""", System.Text.Encoding.UTF8, "application/json")
            };
        });

        var attachment = new EmailAttachment("cv.pdf", "application/pdf", [0x25, 0x50, 0x44, 0x46]);
        var sent = await service.SendAsync("to@example.com", "Hello", "<p>Hi</p>", attachment, CancellationToken.None);

        Assert.True(sent);
        var body = JsonSerializer.Deserialize<JsonElement>(await captured!.Content!.ReadAsStringAsync());
        var attachments = body.GetProperty("attachments");
        Assert.Equal(1, attachments.GetArrayLength());
        Assert.Equal("cv.pdf", attachments[0].GetProperty("filename").GetString());
        Assert.Equal("application/pdf", attachments[0].GetProperty("content_type").GetString());
        Assert.Equal("JVBERg==", attachments[0].GetProperty("content").GetString());
    }

    private sealed class FakeHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _responder;

        public FakeHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder)
        {
            _responder = responder;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(_responder(request));
    }
}
