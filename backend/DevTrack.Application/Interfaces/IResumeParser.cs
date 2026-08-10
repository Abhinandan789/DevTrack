using DevTrack.Application.DTOs.Profile;

namespace DevTrack.Application.Interfaces;

/// <summary>
/// Extracts structured fields (name, email, phone, experience, skills) from a
/// resume file. The default implementation is a local heuristic parser; swap in
/// an API-backed implementation later without touching the rest of the app.
/// </summary>
public interface IResumeParser
{
    Task<ResumeParseResult> ParseAsync(
        string fileName,
        string contentType,
        byte[] data,
        CancellationToken cancellationToken = default);
}
