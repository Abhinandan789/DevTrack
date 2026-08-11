namespace DevTrack.Application.DTOs.Common;

/// <summary>
/// A page of results plus the metadata clients need to render pagination.
/// </summary>
public class PagedResult<T>
{
    public required List<T> Items { get; set; }

    public int Page { get; set; }

    public int PageSize { get; set; }

    public int Total { get; set; }

    public int TotalPages { get; set; }
}
