namespace DevTrack.Application.DTOs.SavedSearches;

/// <summary>
/// A saved job search as returned to the client.
/// </summary>
public class SavedSearchResponse
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Keyword { get; set; } = string.Empty;
    public bool TechOnly { get; set; }
    public DateTime CreatedAt { get; set; }
}
