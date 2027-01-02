using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Imports;

/// <summary>
/// Per-user Resend forwarding address returned to /imports and profile UI.
/// </summary>
public class InboundForwardingAddressResponse
{
    public string Token { get; set; } = string.Empty;
    public string Domain { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public bool IsConfigured { get; set; }
}

/// <summary>
/// A queued inbound email enriched with live duplicate/update/conflict matching.
/// </summary>
public class InboundImportItemDto
{
    public Guid Id { get; set; }
    public string Sender { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Location { get; set; } = "Not specified";
    public string SourcePlatform { get; set; } = "Email";
    public string Url { get; set; } = string.Empty;
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Applied;
    public DateTime EmailDate { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
    public int ConfidenceScore { get; set; }
    public string ConfidenceLevel { get; set; } = "Low";
    public List<string> MatchedSignals { get; set; } = new();
    public string ReviewState { get; set; } = "Pending";
    public Guid? ResultApplicationId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }

    // Live match info computed against the user's current Applications table.
    public string Action { get; set; } = "Create";
    public Guid? MatchedApplicationId { get; set; }
    public ApplicationStatus? ExistingStatus { get; set; }
    public string? MatchReason { get; set; }
    public bool IsDuplicate { get; set; }
    public string? DuplicateReason { get; set; }
    public bool IsConflict { get; set; }
    public string? ConflictReason { get; set; }
}

/// <summary>
/// User-reviewed edits submitted when accepting a queued inbound email into Applications.
/// </summary>
public class AcceptInboundImportRequest
{
    public string Company { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Location { get; set; } = "Not specified";
    public string SourcePlatform { get; set; } = "Email";
    public string Url { get; set; } = string.Empty;
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Applied;
    public DateTime? AppliedAt { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? Notes { get; set; }
    public string Action { get; set; } = "Create";
    public Guid? MatchedApplicationId { get; set; }
    public bool AllowDowngrade { get; set; }
}

/// <summary>
/// Summary returned by ProcessResendWebhookAsync.
/// </summary>
public class WebhookProcessResult
{
    public bool Handled { get; set; }
    public string Outcome { get; set; } = string.Empty;
    public Guid? ImportId { get; set; }
}

/// <summary>
/// Full email payload retrieved from Resend's Receiving API (GET /emails/receiving/{id}).
/// </summary>
public class ReceivedEmailPayload
{
    public string Id { get; set; } = string.Empty;
    public string From { get; set; } = string.Empty;
    public List<string> To { get; set; } = new();
    public string Subject { get; set; } = string.Empty;
    public string? MessageId { get; set; }
    public string? Text { get; set; }
    public string? Html { get; set; }
    public DateTime? CreatedAt { get; set; }
}

/// <summary>
/// Non-sensitive configuration passed from host/infrastructure into <c>InboundImportService</c>.
/// </summary>
public class InboundEmailOptions
{
    public string InboundDomain { get; set; } = string.Empty;
}
