namespace DevTrack.Application.DTOs.Profile;

/// <summary>
/// Fields extracted from a resume by a resume parser. The current parser is a
/// local heuristic; a more capable parsing API can be plugged in later via
/// IResumeParser without changing the rest of the app.
/// </summary>
public class ResumeParseResult
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public int? YearsOfExperience { get; set; }
    public List<string> Skills { get; set; } = [];
}
