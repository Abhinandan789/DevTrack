using DevTrack.Domain.Enums;

namespace DevTrack.Domain.Entities;

/// <summary>
/// A parsed job email received via Resend inbound webhook awaiting user review in /imports.
/// </summary>
public class InboundEmailImport
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? ResendEmailId { get; set; }
    public string? MessageId { get; set; }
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
    public string MatchedSignalsJson { get; set; } = "[]";
    public string ReviewState { get; set; } = "Pending";
    public Guid? ResultApplicationId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public User User { get; set; } = null!;
}
