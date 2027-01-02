using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

/// <summary>
/// A single parsed row from a CSV import preview or confirm request.
/// </summary>
public class CsvApplicationRow
{
    public int RowNumber { get; set; }
    public string Company { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string SourcePlatform { get; set; } = "CSV";
    public string Url { get; set; } = string.Empty;
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Applied;
    public DateTime? AppliedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
    public bool IsDuplicate { get; set; }
    public string? Error { get; set; }
}

/// <summary>
/// Response returned when previewing a CSV file before committing changes.
/// </summary>
public class CsvImportPreviewResponse
{
    public List<CsvApplicationRow> Rows { get; set; } = new();
    public int TotalRows { get; set; }
    public int ValidNewRows { get; set; }
    public int DuplicateRows { get; set; }
    public int InvalidRows { get; set; }
}

/// <summary>
/// Request payload containing user-confirmed rows to import.
/// </summary>
public class CsvImportConfirmRequest
{
    public List<CsvApplicationRow> Rows { get; set; } = new();
}

/// <summary>
/// Summary returned after committing a CSV import.
/// </summary>
public class CsvImportResultResponse
{
    public int ImportedCount { get; set; }
    public int SkippedDuplicateCount { get; set; }
    public int FailedCount { get; set; }
    public List<string> Errors { get; set; } = new();
    public List<ApplicationResponse> ImportedApplications { get; set; } = new();
}
