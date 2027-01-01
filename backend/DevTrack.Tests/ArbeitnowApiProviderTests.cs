using System.Net;
using System.Text;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Infrastructure.Services.Jobs;
using Xunit;

namespace DevTrack.Tests;

public class ArbeitnowApiProviderTests
{
    private const string FeedJson = """
        {
          "data": [
            {
              "slug": "senior-frontend",
              "company_name": "TechCorp",
              "title": "Senior Frontend Developer",
              "description": "Build web apps",
              "remote": true,
              "url": "https://arbeitnow.com/jobs/senior-frontend",
              "tags": ["react", "typescript"],
              "location": "Berlin",
              "created_at": "2026-07-01T10:00:00Z",
              "salary": "70k - 90k"
            },
            {
              "slug": "sales-exec",
              "company_name": "SalesCo",
              "title": "Sales Executive",
              "description": "Sell things",
              "remote": false,
              "url": "https://arbeitnow.com/jobs/sales-exec",
              "tags": ["sales"],
              "location": "London",
              "created_at": "2026-07-02T10:00:00Z",
              "salary": null
            }
          ]
        }
        """;

    private static ArbeitnowApiProvider BuildProvider(HttpStatusCode statusCode = HttpStatusCode.OK, string? json = null)
    {
        var handler = new FakeHttpMessageHandler(_ => new HttpResponseMessage(statusCode)
        {
            Content = new StringContent(json ?? FeedJson, Encoding.UTF8, "application/json")
        });

        return new ArbeitnowApiProvider(new HttpClient(handler) { BaseAddress = new Uri("https://arbeitnow.test/") });
    }

    [Fact]
    public async Task SearchJobsAsync_MapsJobWithEnrichedFields()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Equal(2, results.Count);

        var frontend = results.Single(job => job.Title == "Senior Frontend Developer");
        Assert.Equal("TechCorp", frontend.Company);
        Assert.Equal("70k - 90k", frontend.Salary);
        Assert.Equal(["react", "typescript"], frontend.Tags);
        Assert.Equal("Arbeitnow", frontend.Source);
        Assert.NotNull(frontend.PostedDate);
    }

    [Fact]
    public async Task SearchJobsAsync_KeywordFiltersResults()
    {
        var provider = BuildProvider();
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "sales", Page = "1" });

        var job = Assert.Single(results);
        Assert.Equal("Sales Executive", job.Title);
    }

    [Fact]
    public async Task SearchJobsAsync_ParsesUnixTimestampCreatedAt()
    {
        const string unixFeed = """
            {
              "data": [
                {
                  "slug": "backend-go",
                  "company_name": "Acme GmbH",
                  "title": "Backend Engineer",
                  "description": "Build APIs",
                  "remote": true,
                  "url": "https://arbeitnow.com/jobs/backend-go",
                  "tags": ["go", "backend"],
                  "location": "Berlin",
                  "created_at": 1798698711,
                  "salary": null
                }
              ]
            }
            """;

        var provider = BuildProvider(json: unixFeed);
        var results = await provider.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        var job = Assert.Single(results);
        Assert.Equal("Backend Engineer", job.Title);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1798698711).UtcDateTime, job.PostedDate);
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
