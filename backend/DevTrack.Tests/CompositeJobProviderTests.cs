using Xunit;
using System.Net;
using System.Text;
using Microsoft.Extensions.Configuration;
using DevTrack.Application.DTOs.Jobs;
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
        {
            var json = request.RequestUri!.PathAndQuery.Contains("remote-jobs", StringComparison.OrdinalIgnoreCase)
                ? RemotiveJson
                : RemoteOkJson;
            return JsonResponse(json);
        });

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "", Page = "1" });

        // 2 from Remotive + 2 from RemoteOK, with the shared URL deduplicated -> 3 total.
        Assert.Equal(3, results.Count);
        var shared = results.Single(job => job.Url == "https://example.com/roles/react-engineer");
        // Deduplication keeps the first-seen entry (Remotive is listed first);
        // the final ordering then prefers Remote OK by source priority.
        Assert.Equal("Remotive", shared.Source);
        var devOps = results.Single(job => job.Url == "https://example.com/roles/devops-engineer");
        Assert.Equal("Remote OK", devOps.Source);
        // Remote OK jobs sort ahead of Remotive jobs.
        Assert.Equal("Remote OK", results[0].Source);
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
            JsonResponse(request.RequestUri!.PathAndQuery.Contains("remote-jobs", StringComparison.OrdinalIgnoreCase)
                ? RemotiveJson
                : RemoteOkJson));

        var composite = BuildComposite(handler);
        var results = await composite.SearchJobsAsync(new JobSearchRequest { Keyword = "python", Page = "1" });

        Assert.Single(results);
        Assert.Equal("Data Scientist", results[0].Title);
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
