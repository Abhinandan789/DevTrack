using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.SavedSearches;

/// <summary>
/// Request body for creating a saved job search.
/// </summary>
public class CreateSavedSearchRequest
{
    [Required]
    [MaxLength(80)]
    public required string Name { get; set; }

    [MaxLength(200)]
    public string Keyword { get; set; } = string.Empty;

    public bool TechOnly { get; set; }
}
