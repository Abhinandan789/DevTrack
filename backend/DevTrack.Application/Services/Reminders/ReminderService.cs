using DevTrack.Application.Interfaces;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Application.Services.Reminders;

/// <summary>
/// Builds and sends per-user digest emails for interviews and follow-ups.
/// </summary>
public class ReminderService : IReminderService
{
    private readonly IApplicationRepository _applicationRepository;
    private readonly IEmailService _emailService;
    private readonly IUserRepository _userRepository;

    public ReminderService(
        IApplicationRepository applicationRepository,
        IEmailService emailService,
        IUserRepository userRepository)
    {
        _applicationRepository = applicationRepository;
        _emailService = emailService;
        _userRepository = userRepository;
    }

    public async Task<int> SendDueRemindersAsync(CancellationToken cancellationToken = default)
    {
        if (!_emailService.IsConfigured)
        {
            return 0;
        }

        var now = DateTime.UtcNow;
        var interviewWindowEnd = now.AddHours(48);
        var followUpCutoff = now.AddDays(-7);

        // A follow-up is only sent once per application while it stays in the
        // Applied stage; moving a status away and back does not re-arm it.

        var dueInterviews = await _applicationRepository.GetInterviewRemindersDueAsync(
            now, interviewWindowEnd, cancellationToken);
        var dueFollowUps = await _applicationRepository.GetFollowUpRemindersDueAsync(
            followUpCutoff, cancellationToken);

        if (dueInterviews.Count == 0 && dueFollowUps.Count == 0)
        {
            return 0;
        }

        var sent = 0;
        var marked = new List<ApplicationEntity>();

        foreach (var group in dueInterviews.Concat(dueFollowUps).GroupBy(item => item.UserId))
        {
            var user = group.First().User;
            var userInterviews = dueInterviews.Where(item => item.UserId == group.Key).ToList();
            var userFollowUps = dueFollowUps.Where(item => item.UserId == group.Key).ToList();

            // Attach the user's resume to follow-up nudges so they can forward
            // it along; interview reminders don't need the file.
            EmailAttachment? attachment = null;
            if (userFollowUps.Count > 0)
            {
                var profile = await _userRepository.GetProfileAsync(group.Key, cancellationToken);
                if (profile is not null && profile.ResumeData.Length > 0)
                {
                    attachment = new EmailAttachment(
                        profile.ResumeFileName,
                        profile.ResumeContentType,
                        profile.ResumeData);
                }
            }

            var (subject, html) = BuildDigest(user.Name, userInterviews, userFollowUps);
            var delivered = await _emailService.SendAsync(user.Email, subject, html, attachment, cancellationToken);

            if (delivered)
            {
                sent++;

                foreach (var interview in userInterviews)
                {
                    interview.LastInterviewReminderSentAt = DateTime.UtcNow;
                    marked.Add(interview);
                }
                foreach (var followUp in userFollowUps)
                {
                    followUp.LastFollowUpReminderSentAt = DateTime.UtcNow;
                    marked.Add(followUp);
                }
            }
        }

        if (marked.Count > 0)
        {
            await _applicationRepository.MarkRemindersSentAsync(marked, cancellationToken);
        }

        return sent;
    }

    private static (string Subject, string Html) BuildDigest(
        string userName,
        List<ApplicationEntity> interviews,
        List<ApplicationEntity> followUps)
    {
        var name = string.IsNullOrWhiteSpace(userName) ? "there" : userName.Split(' ')[0];

        var sections = new List<string>
        {
            $"<p>Hi {Escape(name)},</p>"
        };

        if (interviews.Count > 0)
        {
            var items = string.Join("", interviews.Select(interview => $"""
                <li style="margin-bottom:10px">
                  <strong>{Escape(interview.Job?.Company)}</strong> — {Escape(interview.Job?.Title)}<br/>
                  <span style="color:#64748b">{FormatDate(interview.InterviewDate)}</span>
                </li>
                """));
            sections.Add($"""
                <h3 style="margin:20px 0 8px;color:#1e40af">Upcoming interviews</h3>
                <ul style="padding-left:20px;margin:0;color:#0f172a">{items}</ul>
                """);
        }

        if (followUps.Count > 0)
        {
            var items = string.Join("", followUps.Select(followUp => $"""
                <li style="margin-bottom:10px">
                  <strong>{Escape(followUp.Job?.Company)}</strong> — {Escape(followUp.Job?.Title)}<br/>
                  <span style="color:#64748b">Applied {DaysAgo(followUp.AppliedAt)} day(s) ago</span>
                </li>
                """));
            sections.Add($"""
                <h3 style="margin:20px 0 8px;color:#b45309">Time to follow up</h3>
                <ul style="padding-left:20px;margin:0;color:#0f172a">{items}</ul>
                """);
        }

        sections.Add("""
            <p style="margin-top:24px;color:#64748b;font-size:13px">
              Log in to DevTrack to update statuses and plan your next move.
            </p>
            """);

        var html = $"""
            <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto">
              <div style="padding:8px 0 16px;border-bottom:2px solid #2563eb">
                <strong style="font-size:18px;color:#0f172a">DevTrack</strong>
              </div>
              {string.Join("", sections)}
            </div>
            """;

        var interviewCount = interviews.Count;
        var followUpCount = followUps.Count;
        var parts = new List<string>();
        if (interviewCount > 0)
        {
            parts.Add($"{interviewCount} upcoming interview{(interviewCount == 1 ? "" : "s")}");
        }
        if (followUpCount > 0)
        {
            parts.Add($"{followUpCount} follow-up{(followUpCount == 1 ? "" : "s")} due");
        }

        var subject = $"DevTrack: {string.Join(" and ", parts)}";

        return (subject, html);
    }

    private static string FormatDate(DateTime? value)
    {
        if (value is null)
        {
            return "Date not set";
        }

        // Interview dates are stored as UTC; show them as UTC in the email so
        // recipients can convert to their own timezone reliably.
        return value.Value.ToString("ddd, MMM d 'at' h:mm tt") + " UTC";
    }

    private static string DaysAgo(DateTime value)
    {
        return Math.Max(0, (int)Math.Floor((DateTime.UtcNow - value).TotalDays)).ToString();
    }

    private static string Escape(string? value)
    {
        return System.Net.WebUtility.HtmlEncode(value ?? string.Empty);
    }
}
