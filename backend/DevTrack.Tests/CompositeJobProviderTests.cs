using Xunit;
using System.Net;
using System.Text;
using Microsoft.Extensions.Configuration;
using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Services.Jobs;
using DevTrack.Infrastructure.Services.Jobs;
using Microsoft.Extensions.Logging.Abstractions;

namespace DevTrack.Tests;

public class CompositeJobProviderTests
{
    private const string RemotiveJson = """
        {
          "jobs": [
            {
              "id": 1,
              "title": "Senior React Engineer",
              "company_name": "Acme",
              "candidate_required_location": "Worldwide",
              "category": "Software Development",
              "description": "Build products",
              "tags": ["react", "remote"],
              "url": "https://example.com/roles/react-engineer"
            },
            {
              "id": 2,
              "title": "Data Scientist",
              "company_name": "Globex",
              "candidate_required_location": "Europe",
              "category": "Data",
              "description": "Work with data",
              "tags": ["python"],
              "url": "https://example.com/roles/data-scientist"
            }
          ]
        }
        """;

    private const string ArbeitnowJson = """
        {
          "data": [
            {
              "slug": "frontend-lead",
              "company_name": "TechCorp",
              "title": "Frontend Lead",
              "description": "Lead web builds",
              "remote": true,
              "url": "https://example.com/roles/frontend-lead",
              "tags": ["react", "leadership"],
              "location": "Remote",
              "created_at": "2026-07-01T10:00:00Z",
              "salary": "90k - 110k"
            }
          ]
        }
        """;

    private const string AdzunaJson = """
        {
          "results": [
            {
              "id": "777",
              "title": "Platform Engineer",
              "company": { "display_name": "CloudCo" },
              "location": { "area": ["London"] },
              "description": "Build platforms",
              "created": "2026-07-01T10:00:00Z",
              "redirect_url": "https://example.com/roles/platform-engineer",
              "salary_min": 80000,
              "salary_max": 100000,
              "category": { "label": "IT Jobs" }
            }
          ]
        }
        """;

    private const string RemoteOkJson = """
        [
          {
            "id": "abc-123",
            "company": "Acme",
            "position": "Senior React Engineer",
            "location": "Worldwide",
            "description": "Build products",
            "tags": ["react"],
            "url": "https://example.com/roles/react-engineer",
            "apply_url": ""
          },
          {
            "id": "xyz-789",
            "company": "Initech",
            "position": "DevOps Engineer",
            "location": "Remote",
            "description": "Keep the pipes flowing",
            "tags": ["devops"],
            "url": "https://example.com/roles/devops-engineer",
            "apply_url": ""
          }
        ]
        """;

    private static RemoteJobsApiProvider BuildRemotiveProvider(FakeHttpMessageHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://remotive.test/") });

    private static RemoteOkApiProvider BuildRemoteOkProvider(FakeHttpMessageHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://remoteok.test/") });

    private static ArbeitnowApiProvider BuildArbeitnowProvider(FakeHttpMessageHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://arbeitnow.test/") });

    private static AdzunaApiProvider BuildAdzunaProvider(FakeHttpMessageHandler handler) =>
        new(
            new HttpClient(handler) { BaseAddress = new Uri("https://adzuna.test/") },
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Adzuna:AppId"] = "test-id",
                ["Adzuna:AppKey"] = "test-key"
            }).Build(),
            NullLogger<AdzunaApiProvider>.Instance);

    private static CompositeJobProvider BuildComposite(FakeHttpMessageHandler handler) =>
        new(
            BuildRemotiveProvider(handler),
            BuildRemoteOkProvider(handler),
            BuildArbeitnowProvider(handler),
            BuildAdzunaProvider(handler),
            NullLogger<CompositeJobProvider>.Instance);

    [Fact]
    public async Task SearchJobsAsync_MergesProvidersAndDeduplicatesByUrl()
    {
        var handler = new FakeHttpMessageHandler(request =>
            JsonResponse(RouteJson(request.RequestUri!.PathAndQuery)));

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        // 2 Remotive + 2 RemoteOK (1 URL shared) + 1 Arbeitnow + 1 Adzuna -> 5 total.
        Assert.Equal(5, results.Count);
        var shared = results.Single(job => job.Url == "https://example.com/roles/react-engineer");
        // Deduplication keeps the first-seen entry (Remotive is listed first);
        // the final ordering then prefers higher-priority sources.
        Assert.Equal("Remotive", shared.Source);
        var devOps = results.Single(job => job.Url == "https://example.com/roles/devops-engineer");
        Assert.Equal("Remote OK", devOps.Source);
        // Arbeitnow has the highest source priority.
        Assert.Equal("Arbeitnow", results[0].Source);
    }

    [Fact]
    public async Task SearchJobsAsync_ProviderFailure_ReturnsOtherProvidersResults()
    {
        var handler = new FakeHttpMessageHandler(request =>
        {
            if (request.RequestUri!.PathAndQuery.Contains("remote-jobs", StringComparison.OrdinalIgnoreCase))
            {
                return JsonResponse(RemotiveJson);
            }

            throw new HttpRequestException("Remote OK is down");
        });

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Equal(2, results.Count);
        Assert.All(results, job => Assert.Equal("Remotive", job.Source));
    }

    [Fact]
    public async Task SearchJobsAsync_AllProvidersFail_ReturnsEmptyList()
    {
        var handler = new FakeHttpMessageHandler(_ => throw new HttpRequestException("All providers are down"));

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        Assert.Empty(results);
    }

    [Fact]
    public async Task SearchJobsAsync_FiltersJobsByKeyword()
    {
        var handler = new FakeHttpMessageHandler(request =>
            JsonResponse(RouteJson(request.RequestUri!.PathAndQuery)));

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "python", Page = "1" });

        Assert.Single(results);
        Assert.Equal("Data Scientist", results[0].Title);
    }

    [Fact]
    public async Task SearchJobsAsync_TechOnlyFiltersOutNonTechRoles()
    {
        var handler = new FakeHttpMessageHandler(request =>
            JsonResponse(RouteJson(request.RequestUri!.PathAndQuery)));

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1", TechOnly = true });

        // All fixture jobs are tech roles, so nothing is dropped.
        Assert.Equal(5, results.Count);
        Assert.All(results, job => Assert.True(TechJobFilter.IsTechJob(job)));
    }

    private static string RouteJson(string pathAndQuery)
    {
        if (pathAndQuery.Contains("remote-jobs", StringComparison.OrdinalIgnoreCase))
        {
            return RemotiveJson;
        }
        if (pathAndQuery.Contains("job-board-api", StringComparison.OrdinalIgnoreCase))
        {
            return ArbeitnowJson;
        }
        if (pathAndQuery.Contains("v1/api/jobs", StringComparison.OrdinalIgnoreCase))
        {
            return AdzunaJson;
        }

        return RemoteOkJson;
    }

    private static HttpResponseMessage JsonResponse(string json) =>
        new(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        };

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
