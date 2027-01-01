using DevTrack.Application.DTOs.Jobs;
using DevTrack.Application.Services.Jobs;
using Xunit;

namespace DevTrack.Tests;

public class TechJobFilterTests
{
    [Theory]
    [InlineData("Senior Software Engineer")]
    [InlineData("Frontend Developer")]
    [InlineData("DevOps Engineer")]
    [InlineData("Data Scientist")]
    [InlineData("Machine Learning Engineer")]
    [InlineData("React Developer")]
    [InlineData("Backend Engineer")]
    [InlineData("IT Support Specialist")]
    [InlineData("IT Helpdesk Technician")]
    [InlineData("Security Engineer")]
    [InlineData("Security Analyst")]
    public void IsTechJob_TechTitle_ReturnsTrue(string title)
    {
        var job = new JobResponse
        {
            Id = Guid.NewGuid(),
            Title = title,
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/job",
            Tags = []
        };

        Assert.True(TechJobFilter.IsTechJob(job));
    }

    [Theory]
    [InlineData("Sales Manager")]
    [InlineData("Marketing Executive")]
    [InlineData("Nurse")]
    [InlineData("Accountant")]
    [InlineData("Customer Support Agent")]
    public void IsTechJob_NonTechTitle_ReturnsFalse(string title)
    {
        var job = new JobResponse
        {
            Id = Guid.NewGuid(),
            Title = title,
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/job",
            Tags = []
        };

        Assert.False(TechJobFilter.IsTechJob(job));
    }

    [Theory]
    [InlineData("Enterprise Account Director, Department of Defense")]
    [InlineData("Head of Product and Technology Finance")]
    [InlineData("Content Orchestrator")]
    [InlineData("Director, Account Management - Digital Partnerships & Fintech")]
    [InlineData("Security Account Executive")]
    [InlineData("Cybersecurity Sales Director")]
    public void IsTechJob_NonTechTitleWithMisleadingTags_ReturnsFalse(string title)
    {
        var job = new JobResponse
        {
            Id = Guid.NewGuid(),
            Title = title,
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/job",
            Tags = ["devops", "tech"]
        };

        Assert.False(TechJobFilter.IsTechJob(job));
    }

    [Fact]
    public void IsTechJob_MatchesOnTags_WhenTitleIsGeneric()
    {
        var job = new JobResponse
        {
            Id = Guid.NewGuid(),
            Title = "Senior Role",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/job",
            Tags = ["react", "typescript"]
        };

        Assert.True(TechJobFilter.IsTechJob(job));
    }

    [Fact]
    public void IsTechJob_NonTechTags_ReturnsFalse()
    {
        var job = new JobResponse
        {
            Id = Guid.NewGuid(),
            Title = "Senior Role",
            Company = "Acme",
            Location = "Remote",
            Url = "https://example.com/job",
            Tags = ["sales", "marketing"]
        };

        Assert.False(TechJobFilter.IsTechJob(job));
    }
}
