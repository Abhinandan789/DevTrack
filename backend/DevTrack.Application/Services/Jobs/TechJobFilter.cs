using DevTrack.Application.DTOs.Jobs;

namespace DevTrack.Application.Services.Jobs;

/// <summary>
/// Shared heuristics for deciding whether a job is a software/tech role.
/// Used by the composite provider to power the "Tech only" search toggle.
/// </summary>
public static class TechJobFilter
{
    private static readonly string[] CoreTechTitleKeywords =
    [
        "software", "developer", "engineer", "engineering", "frontend", "front-end",
        "backend", "back-end", "fullstack", "full-stack", "full stack", "devops", "sre",
        "architect", "programmer", "coding", "data scientist", "data science",
        "data engineer", "machine learning", "sysadmin", "system administrator",
        "cybersecurity", "security", "qa ", "test automation", "tech lead",
    ];

    private static readonly string[] NonTechTitleKeywords =
    [
        "account director", "account executive", "account manager", "account management",
        "sales", "finance", "accountant", "accounting", "customer service", "customer support",
        "analyst relations", "recruiter", "talent acquisition", "human resources",
        "content orchestrator", "copywriter", "marketing", "legal", "counsel", "office manager",
    ];

    private static readonly string[] TechKeywords =
    [
        "software", "developer", "engineer", "engineering", "frontend", "front-end",
        "backend", "back-end", "fullstack", "full-stack", "full stack", "devops", "sre",
        "data scientist", "data science", "data engineer", "machine learning", "ml",
        "artificial intelligence", "ai ", "python", "javascript", "typescript", "react",
        "node", "java", "golang", "rust", "c#", "c++", "php", "ruby", "kotlin", "swift",
        "sql", "database", "cloud", "aws", "azure", "gcp", "kubernetes", "docker",
        "security", "cybersecurity", "qa", "test automation", "mobile", "ios", "android",
        "embedded", "hardware", "linux", "sysadmin", "system administrator", "infra",
        "infrastructure", "blockchain", "analytics", "product manager", "scrum master",
        "tech lead", "programmer", "coding", "saas", "api",
    ];

    /// <summary>
    /// Returns true when the job looks like a tech/software role based on its
    /// title, tags and category.
    /// </summary>
    public static bool IsTechJob(JobResponse job)
    {
        if (string.IsNullOrWhiteSpace(job.Title) &&
            job.Tags.Count == 0 &&
            string.IsNullOrWhiteSpace(job.Category))
        {
            return false;
        }

        var title = job.Title ?? string.Empty;
        var hasCoreTechTitle = CoreTechTitleKeywords.Any(keyword =>
            title.Contains(keyword, StringComparison.OrdinalIgnoreCase));

        // Reject clearly non-engineering business roles even if a feed tags them "devops" or "tech".
        if (!hasCoreTechTitle && NonTechTitleKeywords.Any(keyword =>
                title.Contains(keyword, StringComparison.OrdinalIgnoreCase)))
        {
            return false;
        }

        var haystack = $"{title} {job.Category} {string.Join(" ", job.Tags)}";

        return TechKeywords.Any(keyword =>
            haystack.Contains(keyword, StringComparison.OrdinalIgnoreCase));
    }
}
