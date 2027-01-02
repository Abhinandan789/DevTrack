using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

/// <summary>
/// Transport-agnostic representation of an email message.
/// Shared by the .eml file importer today and the Resend inbound webhook tomorrow.
/// </summary>
public class ParsedEmailMessage
{
    public string From { get; set; } = string.Empty;
    public string FromName { get; set; } = string.Empty;
    public string FromAddress { get; set; } = string.Empty;
    public string To { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public DateTime? Date { get; set; }
    public string MessageId { get; set; } = string.Empty;
    public string TextBody { get; set; } = string.Empty;
    public string HtmlBody { get; set; } = string.Empty;
    public string PlainText { get; set; } = string.Empty;
    public List<string> ExtractedLinks { get; set; } = new();
}

/// <summary>
/// A single parsed email candidate returned during .eml preview or submitted on import confirmation.
/// </summary>
public class EmailApplicationRow
{
    public int RowNumber { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string Sender { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Location { get; set; } = "Not specified";
    public string SourcePlatform { get; set; } = "Email";
    public string Url { get; set; } = string.Empty;
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Applied;
    public DateTime? AppliedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
    public int ConfidenceScore { get; set; }
    public string ConfidenceLevel { get; set; } = "Low";
    public List<string> MatchedSignals { get; set; } = new();
    public bool IsDuplicate { get; set; }
    public Guid? DuplicateApplicationId { get; set; }
    public string? DuplicateReason { get; set; }
    public string Action { get; set; } = "Create";
    public Guid? MatchedApplicationId { get; set; }
    public ApplicationStatus? ExistingStatus { get; set; }
    public string? MatchReason { get; set; }
    public bool IsConflict { get; set; }
    public string? ConflictReason { get; set; }
    public bool AllowDowngrade { get; set; }
    public string? Error { get; set; }
}

/// <summary>
/// Summary returned when previewing one or more uploaded .eml files.
/// </summary>
public class EmailImportPreviewResponse
{
    public List<EmailApplicationRow> Rows { get; set; } = new();
    public int TotalFiles { get; set; }
    public int ValidNewRows { get; set; }
    public int UpdateRows { get; set; }
    public int ConflictRows { get; set; }
    public int DuplicateRows { get; set; }
    public int LowConfidenceRows { get; set; }
    public int InvalidRows { get; set; }
}

/// <summary>
/// Request payload containing user-reviewed email rows to commit as applications.
/// </summary>
public class EmailImportConfirmRequest
{
    public List<EmailApplicationRow> Rows { get; set; } = new();
}

/// <summary>
/// Summary returned after committing an .eml import batch.
/// </summary>
public class EmailImportResultResponse
{
    public int ImportedCount { get; set; }
    public int UpdatedCount { get; set; }
    public int SkippedDuplicateCount { get; set; }
    public int FailedCount { get; set; }
    public List<string> Errors { get; set; } = new();
    public List<ApplicationResponse> ImportedApplications { get; set; } = new();
    public List<ApplicationResponse> UpdatedApplications { get; set; } = new();
}
