namespace DevTrack.Domain.Entities;

/// <summary>
/// A user's saved job search that can be re-run with one click.
/// </summary>
public class SavedSearch
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Keyword { get; set; } = string.Empty;
    public bool TechOnly { get; set; }
    public DateTime CreatedAt { get; set; }

    public User User { get; set; } = null!;
}
