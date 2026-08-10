using System.Net;
using System.Text;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Infrastructure.Services.Jobs;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace DevTrack.Tests;

public class AdzunaApiProviderTests
{
    private const string FeedJson = """
        {
          "results": [
            {
              "id": "12345",
              "title": "Backend Engineer",
              "company": { "display_name": "BigTech" },
              "location": { "area": ["London", "UK"] },
              "description": "<p>Build APIs</p>",
              "created": "2026-07-01T10:00:00Z",
              "redirect_url": "https://adzuna.test/jobs/12345",
              "salary_min": 70000,
              "salary_max": 90000,
              "category": { "label": "IT Jobs" }
            }
          ]
        }
        """;

    private static AdzunaApiProvider BuildProvider(
        bool withKey = true,
        HttpStatusCode statusCode = HttpStatusCode.OK,
        string? json = null)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Adzuna:AppId"] = withKey ? "app-id" : null,
            ["Adzuna:AppKey"] = withKey ? "app-key" : null,
            ["Adzuna:Country"] = "gb"
        }).Build();

        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(statusCode)
        {
            Content = new StringContent(json ?? FeedJson, Encoding.UTF8, "application/json")
        });

        return new AdzunaApiProvider(
            new HttpClient(handler) { BaseAddress = new Uri("https://adzuna.test/") },
            config,
            NullLogger<AdzunaApiProvider>.Instance);
    }

    [Fact]
    public async Task SearchJobsAsync_MapsJobWithSalaryAndStrippedDescription()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        var job = Assert.Single(results);
        Assert.Equal("Backend Engineer", job.Title);
        Assert.Equal("BigTech", job.Company);
        Assert.Equal("70k - 90k", job.Salary);
        Assert.DoesNotContain("<p>", job.Description);
        Assert.Equal("Adzuna", job.Source);
        Assert.Equal("IT Jobs", job.Category);
    }

    [Fact]
    public async Task SearchJobsAsync_MissingKey_ReturnsEmptyWithoutCallingApi()
    {
        var provider = BuildProvider(withKey: false);
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Empty(results);
    }

    [Fact]
    public async Task SearchJobsAsync_BackgroundSync_ReturnsEmptyToPreserveQuota()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest
        {
            Keyword = "",
            Page = "1",
            IsBackgroundSync = true
        });

        Assert.Empty(results);
    }

    [Fact]
    public async Task SearchJobsAsync_ApiFailure_Throws()
    {
        var provider = BuildProvider(statusCode: HttpStatusCode.InternalServerError);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" }));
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
