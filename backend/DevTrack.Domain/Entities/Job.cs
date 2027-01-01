namespace DevTrack.Domain.Entities;

/// <summary>
/// A job listing aggregated from a provider and cached in the database.
/// </summary>
public class Job
{
    public Guid Id { get; set; }
    public string ExternalId { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string? Salary { get; set; }
    public string? Tags { get; set; }
    public DateTime? PostedDate { get; set; }
    public string Url { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public DateTime CreatedAt { get; set; }

    public ICollection<SavedJob> SavedByUsers { get; set; } = new List<SavedJob>();
    public ICollection<Application> Applications { get; set; } = new List<Application>();
}
