using System.Net;
using System.Text;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Infrastructure.Services.Jobs;
using Xunit;

namespace DevTrack.Tests;

public class RemoteOkApiProviderTests
{
    private const string FeedJson = """
        [
          {
            "id": "junk-1",
            "company": "RemoteOK",
            "position": "HOW APPLY",
            "location": "Remote",
            "tags": [],
            "url": "",
            "apply_url": ""
          },
          {
            "id": "junk-2",
            "company": "RemoteOK",
            "position": "Job Title",
            "location": "Remote",
            "tags": [],
            "url": "",
            "apply_url": ""
          },
          {
            "id": "legal",
            "legal": "API Terms of Service",
            "last_updated": 1786369745
          },
          {
            "id": "real-1",
            "company": "Acme",
            "position": "Senior React Engineer",
            "location": "Worldwide",
            "description": "Build products",
            "tags": ["react", "remote"],
            "url": "https://example.com/roles/react",
            "apply_url": "",
            "epoch": 1786360000
          },
          {
            "id": "real-2",
            "company": "Initech",
            "position": "DevOps Engineer",
            "location": "Remote",
            "description": "Keep the pipes flowing",
            "tags": ["devops"],
            "url": "https://example.com/roles/devops",
            "apply_url": "",
            "epoch": 1786350000
          }
        ]
        """;

    private static RemoteOkApiProvider BuildProvider(HttpStatusCode statusCode = HttpStatusCode.OK, string? json = null)
    {
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(statusCode)
        {
            Content = new StringContent(json ?? FeedJson, Encoding.UTF8, "application/json")
        });

        return new RemoteOkApiProvider(new HttpClient(handler) { BaseAddress = new Uri("https://remoteok.test/") });
    }

    [Fact]
    public async Task SearchJobsAsync_FiltersJunkAndPlaceholders()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Equal(2, results.Count);
        Assert.All(results, job => Assert.False(string.IsNullOrWhiteSpace(job.Url)));
    }

    [Fact]
    public async Task SearchJobsAsync_MapsTagsAndPostedDate()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        var react = results.Single(job => job.Title == "Senior React Engineer");
        Assert.Equal("Acme", react.Company);
        Assert.Contains("react", react.Tags);
        Assert.NotNull(react.PostedDate);
        Assert.Equal("Remote OK", react.Source);
    }

    [Fact]
    public async Task SearchJobsAsync_KeywordFiltersResults()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "devops", Page = "1" });

        var job = Assert.Single(results);
        Assert.Equal("DevOps Engineer", job.Title);
    }

    [Fact]
    public async Task SearchJobsAsync_FiltersNumericTrackingCodeTitles()
    {
        var json = """
            [
              {
                "id": "code-1",
                "company": "Acme",
                "position": "12650000",
                "location": "Remote",
                "tags": [],
                "url": "https://example.com/code-1",
                "apply_url": "",
                "epoch": 1786360000
              },
              {
                "id": "real-1",
                "company": "Acme",
                "position": "Senior React Engineer",
                "location": "Remote",
                "tags": ["react"],
                "url": "https://example.com/roles/react",
                "apply_url": "",
                "epoch": 1786360000
              }
            ]
            """;

        var provider = BuildProvider(json: json);
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        var job = Assert.Single(results);
        Assert.Equal("Senior React Engineer", job.Title);
    }

    [Fact]
    public async Task SearchJobsAsync_ApiFailure_Throws()
    {
        var provider = BuildProvider(HttpStatusCode.InternalServerError);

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
