using DevTrack.Application.DTOs.SavedSearches;

namespace DevTrack.Application.Interfaces;

/// <summary>
/// Service contract for saved job searches.
/// </summary>
public interface ISavedSearchService
{
    Task<List<SavedSearchResponse>> GetSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<SavedSearchResponse> CreateSavedSearchAsync(Guid userId, CreateSavedSearchRequest request, CancellationToken cancellationToken = default);

    Task DeleteSavedSearchAsync(Guid userId, Guid searchId, CancellationToken cancellationToken = default);
}
