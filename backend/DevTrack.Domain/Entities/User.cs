namespace DevTrack.Domain.Entities;

/// <summary>
/// A registered user account.
/// </summary>
public class User
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public ICollection<SavedJob> SavedJobs { get; set; } = new List<SavedJob>();
    public ICollection<SavedSearch> SavedSearches { get; set; } = new List<SavedSearch>();
    public ICollection<Application> Applications { get; set; } = new List<Application>();
    public UserProfile? Profile { get; set; }
}
