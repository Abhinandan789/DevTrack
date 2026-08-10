using DevTrack.Application.DTOs.SavedSearches;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;

namespace DevTrack.Application.Services.SavedSearches;

/// <summary>
/// Manages a user's saved job searches.
/// </summary>
public class SavedSearchService : ISavedSearchService
{
    private readonly IUserRepository _userRepository;

    public SavedSearchService(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<List<SavedSearchResponse>> GetSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        var searches = await _userRepository.GetSavedSearchesAsync(userId, cancellationToken);

        return searches
            .OrderByDescending(search => search.CreatedAt)
            .Select(MapResponse)
            .ToList();
    }

    public async Task<SavedSearchResponse> CreateSavedSearchAsync(Guid userId, CreateSavedSearchRequest request, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        ArgumentNullException.ThrowIfNull(request);

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new ArgumentException("Search name must be provided.", nameof(request.Name));
        }

        var search = new SavedSearch
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Name = request.Name.Trim(),
            Keyword = (request.Keyword ?? string.Empty).Trim(),
            TechOnly = request.TechOnly,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.AddSavedSearchAsync(search, cancellationToken);

        return MapResponse(search);
    }

    public async Task DeleteSavedSearchAsync(Guid userId, Guid searchId, CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("userId must be provided.", nameof(userId));
        }

        if (searchId == Guid.Empty)
        {
            throw new ArgumentException("searchId must be provided.", nameof(searchId));
        }

        var removed = await _userRepository.RemoveSavedSearchAsync(userId, searchId, cancellationToken);
        if (!removed)
        {
            throw new KeyNotFoundException($"Saved search '{searchId}' was not found.");
        }
    }

    private static SavedSearchResponse MapResponse(SavedSearch search)
    {
        return new SavedSearchResponse
        {
            Id = search.Id,
            Name = search.Name,
            Keyword = search.Keyword,
            TechOnly = search.TechOnly,
            CreatedAt = search.CreatedAt
        };
    }
}
