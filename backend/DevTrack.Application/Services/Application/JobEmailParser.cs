using System.Globalization;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Application;

/// <summary>
/// Platform-aware parser registry that extracts structured job application details,
/// status, interview date, job URL, and confidence score from any <see cref="ParsedEmailMessage"/>.
/// Designed to be reused identically by both .eml drag-and-drop imports and Resend inbound webhooks.
/// </summary>
public static partial class JobEmailParser
{
    private static readonly string[] IgnoredUrlTokens =
    [
        "unsubscribe", "privacy", "terms", "preferences", "help.", "support.",
        "facebook.com", "twitter.com", "x.com/", "instagram.com", "youtube.com",
        "mailto:", "pixel", "/track", "open.", "click.convertkit", "optout"
    ];

    private static readonly string[] PreferredJobUrlTokens =
    [
        "/job", "/jobs", "/career", "/careers", "/apply", "/opening", "/position",
        "/role", "/view/", "greenhouse.io", "lever.co", "ashbyhq.com",
        "wellfound.com/jobs", "naukri.com/job-listings", "linkedin.com/jobs",
        "myworkdayjobs.com"
    ];

    private sealed record PlatformDetector(
        string Name,
        string[] SenderDomains,
        string[] BodyMarkers,
        Func<ParsedEmailMessage, List<string>, (string Company, string Title, string Location)> Extractor);

    private static readonly PlatformDetector[] Platforms =
    [
        new(
            "Naukri",
            ["naukri.com", "infoedge.com", "ambitionbox.com"],
            ["naukri.com", "naukri", "on naukri"],
            ExtractNaukri),
        new(
            "Wellfound",
            ["wellfound.com", "angel.co", "angellist.com"],
            ["wellfound", "angellist talent"],
            ExtractWellfound),
        new(
            "LinkedIn",
            ["linkedin.com", "e.linkedin.com"],
            ["linkedin.com/jobs", "sent via linkedin"],
            ExtractLinkedIn),
        new(
            "Greenhouse",
            ["greenhouse.io", "greenhouse-mail.io"],
            ["greenhouse.io", "powered by greenhouse"],
            ExtractGreenhouse),
        new(
            "Lever",
            ["hire.lever.co", "lever.co"],
            ["lever.co", "powered by lever"],
            ExtractLever),
        new(
            "Workday",
            ["myworkdayjobs.com", "myworkday.com", "workday.com"],
            ["myworkdayjobs.com"],
            ExtractWorkday),
        new(
            "Ashby",
            ["ashbyhq.com"],
            ["ashbyhq.com", "powered by ashby"],
            ExtractAshby)
    ];

    public static EmailApplicationRow Parse(ParsedEmailMessage message, string fileName = "", int rowNumber = 1)
    {
        ArgumentNullException.ThrowIfNull(message);

        var signals = new List<string>();
        var score = 0;

        var senderDomain = ExtractDomain(message.FromAddress);
        var combinedText = $"{message.Subject}\n{message.PlainText}";

        // 1. Detect platform (sender domain takes priority over body markers).
        var matchedPlatform = DetectPlatform(senderDomain, message.PlainText, message.FromAddress, signals, out var strongPlatformMatch);
        var platformName = matchedPlatform?.Name ?? "Email";
        if (strongPlatformMatch)
        {
            score += 30;
        }
        else if (matchedPlatform is not null)
        {
            score += 18;
        }

        // 2. Extract company, title, and location using platform strategy + generic fallback.
        var (company, title, location) = matchedPlatform is not null
            ? matchedPlatform.Extractor(message, signals)
            : ExtractGeneric(message, signals);

        if (string.IsNullOrWhiteSpace(company) || string.IsNullOrWhiteSpace(title))
        {
            var (fallbackCompany, fallbackTitle, fallbackLocation) = ExtractGeneric(message, new List<string>());
            if (string.IsNullOrWhiteSpace(company) && !string.IsNullOrWhiteSpace(fallbackCompany))
            {
                company = fallbackCompany;
                signals.Add("Company extracted via generic pattern");
            }
            if (string.IsNullOrWhiteSpace(title) && !string.IsNullOrWhiteSpace(fallbackTitle))
            {
                title = fallbackTitle;
                signals.Add("Role extracted via generic pattern");
            }
            if (string.IsNullOrWhiteSpace(location) && !string.IsNullOrWhiteSpace(fallbackLocation))
            {
                location = fallbackLocation;
            }
        }

        // Last-resort company fallback from sender display name (e.g. "Stripe Careers").
        if (string.IsNullOrWhiteSpace(company))
        {
            var senderCompany = CleanSenderCompany(message.FromName, platformName);
            if (!string.IsNullOrWhiteSpace(senderCompany))
            {
                company = senderCompany;
                signals.Add($"Company inferred from sender name: {senderCompany}");
                score += 12;
            }
        }
        else
        {
            score += 25;
        }

        if (!string.IsNullOrWhiteSpace(title))
        {
            score += 25;
        }

        // 3. Detect status / hiring stage.
        var (status, statusSignal) = DetectStatus(message.Subject, message.PlainText);
        if (statusSignal is not null)
        {
            signals.Add(statusSignal);
            score += 15;
        }

        // 4. Detect interview date when stage is Interview.
        var interviewDate = status == ApplicationStatus.Interview
            ? ExtractInterviewDate(combinedText)
            : null;
        if (interviewDate.HasValue)
        {
            signals.Add($"Detected interview date: {interviewDate.Value:yyyy-MM-dd}");
        }

        // 5. Extract best job link.
        var bestUrl = PickBestJobUrl(message.ExtractedLinks);
        if (!string.IsNullOrWhiteSpace(bestUrl))
        {
            signals.Add("Extracted job/application URL");
            score += 5;
        }

        // 6. Penalize bulk job-alert / digest newsletters.
        if (IsLikelyJobAlertDigest(combinedText))
        {
            score -= 35;
            signals.Add("Warning: Looks like a job alert/digest rather than an application email");
        }

        score = Math.Clamp(score, 0, 100);
        var confidenceLevel = score >= 75 ? "High" : score >= 45 ? "Medium" : "Low";

        var appliedAt = message.Date ?? DateTime.UtcNow;
        var notes = BuildNotes(message.Subject, fileName, message.FromAddress);

        var error = string.IsNullOrWhiteSpace(company) && string.IsNullOrWhiteSpace(title)
            ? "Could not detect company or role. Edit inline before importing or skip."
            : string.IsNullOrWhiteSpace(company)
                ? "Company missing — please fill in before importing."
                : string.IsNullOrWhiteSpace(title)
                    ? "Role/title missing — please fill in before importing."
                    : null;

        return new EmailApplicationRow
        {
            RowNumber = rowNumber,
            FileName = fileName,
            Sender = string.IsNullOrWhiteSpace(message.FromName) ? message.FromAddress : $"{message.FromName} <{message.FromAddress}>",
            Subject = message.Subject,
            Company = CleanExtractedField(company),
            Title = CleanExtractedField(title),
            Location = string.IsNullOrWhiteSpace(location) ? "Not specified" : CleanExtractedField(location),
            SourcePlatform = platformName,
            Url = bestUrl,
            Status = status,
            AppliedAt = appliedAt,
            InterviewDate = interviewDate,
            Notes = notes,
            ConfidenceScore = score,
            ConfidenceLevel = confidenceLevel,
            MatchedSignals = signals,
            Error = error
        };
    }

    private static PlatformDetector? DetectPlatform(
        string senderDomain,
        string plainText,
        string fromAddress,
        List<string> signals,
        out bool strongMatch)
    {
        strongMatch = false;

        foreach (var platform in Platforms)
        {
            if (platform.SenderDomains.Any(domain =>
                senderDomain.Equals(domain, StringComparison.OrdinalIgnoreCase) ||
                senderDomain.EndsWith($".{domain}", StringComparison.OrdinalIgnoreCase)))
            {
                signals.Add($"Sender domain: {senderDomain}");
                strongMatch = true;
                return platform;
            }
        }

        // Check body markers when emails were forwarded manually by the user.
        foreach (var platform in Platforms)
        {
            var matchedMarker = platform.BodyMarkers.FirstOrDefault(marker =>
                plainText.Contains(marker, StringComparison.OrdinalIgnoreCase) ||
                fromAddress.Contains(marker, StringComparison.OrdinalIgnoreCase));
            if (matchedMarker is not null)
            {
                signals.Add($"Forwarded/body platform marker: {matchedMarker}");
                return platform;
            }
        }

        return null;
    }

    private static (string Company, string Title, string Location) ExtractNaukri(ParsedEmailMessage message, List<string> signals)
    {
        var subject = StripPlatformSuffix(message.Subject, "naukri");
        var body = message.PlainText;

        var patterns = new[]
        {
            // "You have successfully applied to Senior Backend Engineer at Swiggy"
            @"successfully applied (?:to|for)\s+(?:the\s+)?(?<title>.+?)\s+(?:at|with|-|–)\s+(?<company>.+?)(?:\s+in\s+(?<loc>[^.,|\n]+))?(?:$|[.!\n|])",
            // "Your application for .NET Developer - Infosys"
            @"(?:application|interview invite|shortlisted)\s+(?:for|to)\s+(?<title>.+?)\s+(?:at|with|-|–)\s+(?<company>.+?)(?:\s+in\s+(?<loc>[^.,|\n]+))?(?:$|[.!\n|])",
            // "Acme Corp has shortlisted your profile for Backend Developer"
            @"^(?<company>.+?)\s+has\s+(?:shortlisted|viewed|invited).*?for\s+(?<title>.+?)(?:$|[.!\n|])",
            // "Thanks for applying to Walled AI" / "Thank you for applying to Acme Corp"
            @"thank(?:s| you)\s+for\s+applying\s+to\s+(?<company>[^.,!|\n]+?)(?:$|[.!\n|])",
            // AmbitionBox confirmation sent for Naukri applications:
            // "You applied to CGI Inc - see what employees have to say!"
            // "You've applied for a job at CGI Inc on Naukri."
            @"you(?:'ve|\s+have)?\s+applied\s+(?:for\s+a\s+job\s+at|to)\s+(?<company>[^.,!|\n\-–—]+?)(?:\s+on\s+naukri|\s*[\-–—|]|$)"
        };

        foreach (var pattern in patterns)
        {
            var match = MatchFirst(pattern, subject, body);
            if (match is not null)
            {
                var location = match.Groups["loc"].Value;
                if (string.IsNullOrWhiteSpace(location) && !string.IsNullOrWhiteSpace(body))
                {
                    var bodyMatch = Regex.Match(body, pattern, RegexOptions.IgnoreCase);
                    if (bodyMatch.Success && bodyMatch.Groups["loc"].Success)
                    {
                        location = bodyMatch.Groups["loc"].Value;
                    }
                    if (string.IsNullOrWhiteSpace(location))
                    {
                        location = ExtractLabeledValue(body, "Location");
                    }
                }
                var isAmbitionBox = message.FromAddress.Contains("ambitionbox", StringComparison.OrdinalIgnoreCase);
                signals.Add(isAmbitionBox
                    ? "AmbitionBox confirmation for Naukri application"
                    : "Matched Naukri application format");
                return (
                    match.Groups["company"].Value,
                    match.Groups["title"].Value,
                    location);
            }
        }

        return (ExtractLabeledValue(body, "Company", "Hiring Company"), ExtractLabeledValue(body, "Role", "Job Title", "Position"), ExtractLabeledValue(body, "Location"));
    }

    private static (string Company, string Title, string Location) ExtractWellfound(ParsedEmailMessage message, List<string> signals)
    {
        var subject = StripPlatformSuffix(message.Subject, "wellfound", "angellist");
        var body = message.PlainText;

        var patterns = new[]
        {
            // "Your application for Full Stack Engineer at Linear"
            @"(?:application|applied)\s+(?:for|to)\s+(?<title>.+?)\s+(?:at|with)\s+(?<company>.+?)(?:$|[.!\n|])",
            // "Application to AveFold successfully submitted" / "Application to Linear submitted"
            @"application\s+to\s+(?<company>.+?)\s+(?:successfully\s+)?(?:submitted|received|sent)",
            // "Your application to AveFold was accepted!"
            @"application\s+to\s+(?<company>.+?)\s+was\s+(?:accepted|viewed|rejected|archived|expired)",
            // "An update from Taskade"
            @"^an\s+update\s+from\s+(?<company>[^.,!|\n]+?)(?:$|[.!\n|])",
            // "Re: Abhinandan and AveFold" (Wellfound Match conversation thread)
            @"^(?:re:\s*)?[A-Za-z][A-Za-z .'\-]{1,40}\s+and\s+(?<company>[A-Za-z0-9&.,' \-]{2,50})$",
            // "Alex at Linear sent you a message"
            @"\bat\s+(?<company>[A-Z][A-Za-z0-9&.,' \-]{1,40})\s+(?:sent you|wants to|invited you|replied)",
            // "You applied to Linear for Software Engineer"
            @"applied to\s+(?<company>.+?)\s+for\s+(?<title>.+?)(?:$|[.!\n|])"
        };

        var location = ExtractLabeledValue(body, "Location");
        if (string.IsNullOrWhiteSpace(location))
        {
            var nextLineLoc = Regex.Match(body, @"(?:^|\n)\s*Location\s*\n\s*(?<loc>[^\n]{2,80})", RegexOptions.IgnoreCase);
            if (nextLineLoc.Success)
            {
                location = nextLineLoc.Groups["loc"].Value.Trim();
            }
        }

        foreach (var pattern in patterns)
        {
            var match = MatchFirst(pattern, subject, body);
            if (match is not null)
            {
                var company = match.Groups["company"].Value;
                var title = match.Groups["title"].Value;

                // Real Wellfound confirmation/expiration body format:
                // (* )Software Engineer
                // <https://wellfound.com/jobs/5243205-software-engineer?...>
                // (* )AveFold · San Francisco · Bengaluru · Remote
                if (string.IsNullOrWhiteSpace(title))
                {
                    var cardMatch = Regex.Match(
                        body,
                        @"(?:^|\n)\s*\*?\s*(?<title>[^\n<*]{2,80}?)\s*\n\s*<?https?://(?:www\.)?wellfound\.com/jobs/\d+[^>\n]*>?",
                        RegexOptions.IgnoreCase);
                    if (cardMatch.Success)
                    {
                        title = cardMatch.Groups["title"].Value.Trim();
                    }
                }

                // Body line used by Wellfound Match recruiter messages:
                // "Thank you for applying for the Software Engineer role at AveFold."
                if (string.IsNullOrWhiteSpace(title))
                {
                    var roleMatch = Regex.Match(
                        body,
                        @"applying\s+for\s+the\s+(?<title>[A-Za-z0-9/()&.,+\- ]{2,70}?)\s+(?:role|position|opening)(?:\s+at\s+(?<company>[A-Za-z0-9&.,' \-]{2,50}))?",
                        RegexOptions.IgnoreCase);
                    if (roleMatch.Success)
                    {
                        title = roleMatch.Groups["title"].Value.Trim();
                        if (string.IsNullOrWhiteSpace(company) && roleMatch.Groups["company"].Success)
                        {
                            company = roleMatch.Groups["company"].Value.Trim();
                        }
                    }
                }

                if (string.IsNullOrWhiteSpace(title))
                {
                    title = ExtractLabeledValue(body, "Role", "Job", "Position");
                }

                if (string.IsNullOrWhiteSpace(title))
                {
                    title = ExtractTitleFromWellfoundUrl(message.ExtractedLinks);
                }

                if (string.IsNullOrWhiteSpace(location) && !string.IsNullOrWhiteSpace(company))
                {
                    var metaMatch = Regex.Match(
                        body,
                        $@"(?:^|\n)\s*\*?\s*{Regex.Escape(company.Trim())}\s*[·•]\s*(?<loc>[^\n]{{2,100}})",
                        RegexOptions.IgnoreCase);
                    if (metaMatch.Success)
                    {
                        location = string.Join(", ", metaMatch.Groups["loc"].Value
                            .Split(['·', '•'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
                    }
                }

                signals.Add("Matched Wellfound application format");
                return (company, title, location);
            }
        }

        return (ExtractLabeledValue(body, "Company", "Startup"), ExtractLabeledValue(body, "Role", "Position", "Job"), location);
    }

    private static string ExtractTitleFromWellfoundUrl(List<string> links)
    {
        foreach (var link in links)
        {
            var match = Regex.Match(link, @"wellfound\.com/jobs/\d+-(?<slug>[a-z0-9-]+)", RegexOptions.IgnoreCase);
            if (!match.Success)
            {
                continue;
            }

            var words = match.Groups["slug"].Value.Replace('-', ' ').Trim();
            if (words.Length >= 3)
            {
                return CultureInfo.InvariantCulture.TextInfo.ToTitleCase(words);
            }
        }

        return string.Empty;
    }

    private static (string Company, string Title, string Location) ExtractLinkedIn(ParsedEmailMessage message, List<string> signals)
    {
        var subject = StripPlatformSuffix(message.Subject, "linkedin");
        var body = message.PlainText;

        var patterns = new[]
        {
            // "Your application was sent to Stripe"
            @"application was sent to\s+(?<company>.+?)(?:$|[.!\n|])",
            // "Your application to Software Engineer at Stripe"
            @"application\s+(?:to|for)\s+(?<title>.+?)\s+at\s+(?<company>.+?)(?:$|[.!\n|])",
            // "Update on your application for Software Engineer at Stripe"
            @"update on your application\s+(?:for|to)\s+(?<title>.+?)\s+at\s+(?<company>.+?)(?:$|[.!\n|])",
            // "Stripe viewed your application"
            @"^(?<company>.+?)\s+(?:viewed|downloaded|rejected|accepted)\s+your application"
        };

        foreach (var pattern in patterns)
        {
            var match = MatchFirst(pattern, subject, body);
            if (match is not null)
            {
                var company = match.Groups["company"].Value;
                var title = match.Groups["title"].Value;
                if (string.IsNullOrWhiteSpace(title))
                {
                    // LinkedIn confirmation emails put the role on the line right after "Your application was sent to <Company>".
                    var lineMatch = Regex.Match(body, $@"{Regex.Escape(company.Trim())}\s*\n(?<title>[^\n]{{3,80}})\n", RegexOptions.IgnoreCase);
                    if (lineMatch.Success && !lineMatch.Groups["title"].Value.Contains("http", StringComparison.OrdinalIgnoreCase))
                    {
                        title = lineMatch.Groups["title"].Value;
                    }
                }
                signals.Add("Matched LinkedIn application format");
                return (company, title, ExtractLabeledValue(body, "Location"));
            }
        }

        return (string.Empty, string.Empty, string.Empty);
    }

    private static (string Company, string Title, string Location) ExtractGreenhouse(ParsedEmailMessage message, List<string> signals)
    {
        var subject = message.Subject;
        var body = message.PlainText;

        var company = string.Empty;
        var title = string.Empty;

        var subjectMatch = Regex.Match(subject, @"thank you for applying to\s+(?<company>.+?)(?:$|[.!\n|—\-])", RegexOptions.IgnoreCase);
        if (subjectMatch.Success)
        {
            company = subjectMatch.Groups["company"].Value;
            signals.Add("Matched Greenhouse subject format");
        }

        var roleMatch = Regex.Match(body, @"(?:applying|application|interest)\s+(?:for|in)\s+(?:the\s+)?(?<title>[A-Za-z0-9/()&.,+\- ]{3,70}?)\s+(?:position|role|opening|opportunity)(?:\s+at\s+(?<company>[A-Za-z0-9&.,' \-]{2,50}))?", RegexOptions.IgnoreCase);
        if (roleMatch.Success)
        {
            title = roleMatch.Groups["title"].Value;
            if (string.IsNullOrWhiteSpace(company) && roleMatch.Groups["company"].Success)
            {
                company = roleMatch.Groups["company"].Value;
            }
            signals.Add("Extracted role from Greenhouse body");
        }

        if (string.IsNullOrWhiteSpace(title))
        {
            var dashMatch = Regex.Match(subject, @"^(?<company>[^\-—|]+?)\s*[\-—|]\s*(?:application for|interview for|update:?)?\s*(?<title>.+)$", RegexOptions.IgnoreCase);
            if (dashMatch.Success)
            {
                if (string.IsNullOrWhiteSpace(company))
                {
                    company = dashMatch.Groups["company"].Value;
                }
                title = dashMatch.Groups["title"].Value;
            }
        }

        return (company, title, ExtractLabeledValue(body, "Location"));
    }

    private static (string Company, string Title, string Location) ExtractLever(ParsedEmailMessage message, List<string> signals)
    {
        var subject = message.Subject;
        var body = message.PlainText;

        var match = MatchFirst(
            @"thank you for (?:applying|your interest) (?:to|in)\s+(?<company>.+?)(?:$|[.!\n|])",
            subject,
            body);
        var company = match?.Groups["company"].Value ?? string.Empty;

        var roleMatch = Regex.Match(body, @"application for\s+(?:the\s+)?(?<title>[^\n.,!]{3,70}?)(?:\s+(?:role|position|at)\b|[.,!\n])", RegexOptions.IgnoreCase);
        var title = roleMatch.Success ? roleMatch.Groups["title"].Value : string.Empty;

        if (!string.IsNullOrWhiteSpace(company) || !string.IsNullOrWhiteSpace(title))
        {
            signals.Add("Matched Lever application format");
        }

        return (company, title, ExtractLabeledValue(body, "Location"));
    }

    private static (string Company, string Title, string Location) ExtractWorkday(ParsedEmailMessage message, List<string> signals)
    {
        var subject = message.Subject;
        var body = message.PlainText;

        var match = MatchFirst(
            @"application for\s+(?<title>.+?)(?:\s*\(REQ[^\)]*\))?\s+at\s+(?<company>.+?)(?:$|[.!\n|])",
            subject,
            body);

        var company = match?.Groups["company"].Value ?? string.Empty;
        var title = match?.Groups["title"].Value ?? string.Empty;

        if (string.IsNullOrWhiteSpace(company) && message.FromAddress.Contains("@", StringComparison.Ordinal))
        {
            var localPart = message.FromAddress.Split('@')[0];
            if (!localPart.Equals("noreply", StringComparison.OrdinalIgnoreCase) &&
                !localPart.Equals("no-reply", StringComparison.OrdinalIgnoreCase))
            {
                company = CultureInfo.InvariantCulture.TextInfo.ToTitleCase(localPart.Replace('.', ' ').Replace('-', ' '));
            }
        }

        if (!string.IsNullOrWhiteSpace(company) || !string.IsNullOrWhiteSpace(title))
        {
            signals.Add("Matched Workday application format");
        }

        return (company, title, ExtractLabeledValue(body, "Location"));
    }

    private static (string Company, string Title, string Location) ExtractAshby(ParsedEmailMessage message, List<string> signals)
    {
        var (company, title, location) = ExtractGreenhouse(message, signals);
        if (!string.IsNullOrWhiteSpace(company) || !string.IsNullOrWhiteSpace(title))
        {
            signals.Add("Matched Ashby application format");
        }
        return (company, title, location);
    }

    private static (string Company, string Title, string Location) ExtractGeneric(ParsedEmailMessage message, List<string> signals)
    {
        var subject = message.Subject;
        var body = message.PlainText;

        var patterns = new[]
        {
            @"(?:application|applied|interview|assessment|offer)\s+(?:for|to)\s+(?:the\s+)?(?<title>.+?)\s+(?:at|with)\s+(?<company>[^.,!|\n]{2,50})",
            @"thank you for applying to\s+(?:the\s+)?(?<title>.+?)\s+(?:at|with)\s+(?<company>[^.,!|\n]{2,50})",
            @"thank you for applying to\s+(?<company>[^.,!|\n—\-]{2,50})",
            @"shortlisted for the role at\s+(?<company>[^.,!|\n—\-]{2,50})",
            // "Avefold | Assessment Submission – Deadline 29 December"
            @"^(?<company>[A-Za-z0-9&.,' \-]{2,45})\s*\|\s*(?:assessment|assignment|interview|offer|application|update)",
            @"^(?<title>[A-Za-z0-9/()&.,+\- ]{3,60})\s+at\s+(?<company>[A-Za-z0-9&.,' \-]{2,45})(?:$|[|\-—])"
        };

        foreach (var pattern in patterns)
        {
            var match = MatchFirst(pattern, subject, body);
            if (match is not null)
            {
                signals.Add("Extracted details from email subject/body");
                return (
                    match.Groups["company"].Value,
                    match.Groups["title"].Value,
                    ExtractLabeledValue(body, "Location"));
            }
        }

        return (
            ExtractLabeledValue(body, "Company", "Organization", "Employer"),
            ExtractLabeledValue(body, "Job Title", "Role", "Position"),
            ExtractLabeledValue(body, "Location"));
    }

    private static (ApplicationStatus Status, string? Signal) DetectStatus(string subject, string body)
    {
        var subjectLower = subject.ToLowerInvariant();
        var bodyLower = body.ToLowerInvariant();

        // Ordered from strongest/most specific outcome down to initial application confirmation
        // so e.g. "Thank you for applying... unfortunately we won't move forward" becomes Rejected.
        var rules = new (ApplicationStatus Status, string Label, string[] Phrases)[]
        {
            (ApplicationStatus.Offer, "Offer", ["pleased to offer", "offer letter", "extend an offer", "job offer", "formal offer", "congratulations on your offer"]),
            (ApplicationStatus.Rejected, "Rejected", ["not moving forward", "will not be proceeding", "move forward with other candidates", "regret to inform", "unfortunately", "position has been filled", "application was not selected", "unable to offer", "decided not to proceed", "have expired", "has expired", "expired, applied"]),
            (ApplicationStatus.Assessment, "Assessment", ["coding challenge", "online assessment", "technical assessment", "assessment submission", "hackerrank", "codility", "codesignal", "take-home", "take home assignment", "practical assignment", "assignment link", "complete the assignment", "resubmit the assignment", "aptitude test", "complete the assessment", "online test"]),
            (ApplicationStatus.Interview, "Interview", ["invite you to interview", "interview invitation", "schedule an interview", "schedule a call", "phone screen", "technical round", "hiring manager call", "next round", "calendly.com", "zoom.us/j/", "meet.google.com/", "teams.microsoft.com"]),
            (ApplicationStatus.Applied, "Applied", ["thank you for applying", "thanks for applying", "you applied to", "applied for a job at", "application received", "application submitted", "successfully submitted", "application has been submitted", "successfully applied", "we received your application", "application was sent", "confirming your application", "thank you for your interest"])
        };

        // Prefer subject matches over body matches.
        foreach (var rule in rules)
        {
            var hit = rule.Phrases.FirstOrDefault(p => subjectLower.Contains(p, StringComparison.Ordinal));
            if (hit is not null)
            {
                return (rule.Status, $"Status keyword in subject: \"{hit}\" → {rule.Label}");
            }
        }

        foreach (var rule in rules)
        {
            var hit = rule.Phrases.FirstOrDefault(p => bodyLower.Contains(p, StringComparison.Ordinal));
            if (hit is not null)
            {
                return (rule.Status, $"Status keyword in body: \"{hit}\" → {rule.Label}");
            }
        }

        return (ApplicationStatus.Applied, null);
    }

    private static DateTime? ExtractInterviewDate(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        var datePatterns = new[]
        {
            @"\b(?<date>(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4})\b",
            @"\b(?<date>\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\b",
            @"\b(?<date>\d{4}-\d{2}-\d{2})\b"
        };

        foreach (var pattern in datePatterns)
        {
            var match = Regex.Match(text, pattern, RegexOptions.IgnoreCase);
            if (match.Success &&
                DateTimeOffset.TryParse(match.Groups["date"].Value, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsed))
            {
                return parsed.UtcDateTime;
            }
        }

        return null;
    }

    private static string PickBestJobUrl(List<string> links)
    {
        var candidates = links
            .Where(url => !IgnoredUrlTokens.Any(token => url.Contains(token, StringComparison.OrdinalIgnoreCase)))
            .ToList();

        var preferred = candidates.FirstOrDefault(url =>
            PreferredJobUrlTokens.Any(token => url.Contains(token, StringComparison.OrdinalIgnoreCase)));

        return string.IsNullOrWhiteSpace(preferred) ? string.Empty : StripTrackingParams(preferred);
    }

    private static string StripTrackingParams(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || string.IsNullOrWhiteSpace(uri.Query))
        {
            return url;
        }

        var kept = uri.Query.TrimStart('?')
            .Split('&', StringSplitOptions.RemoveEmptyEntries)
            .Where(pair =>
            {
                var eq = pair.IndexOf('=');
                var key = (eq >= 0 ? pair[..eq] : pair).ToLowerInvariant();
                return !key.StartsWith("utm_", StringComparison.Ordinal) &&
                       key is not ("email_uid" or "mc_cid" or "mc_eid" or "trk" or "trackingid" or "refid");
            })
            .ToList();

        var builder = new UriBuilder(uri)
        {
            Query = string.Join('&', kept)
        };
        return builder.Uri.ToString();
    }

    private static bool IsLikelyJobAlertDigest(string text)
    {
        var lower = text.ToLowerInvariant();
        return lower.Contains("jobs matching your search") ||
               lower.Contains("recommended jobs for you") ||
               lower.Contains("new jobs posted today") ||
               lower.Contains("daily job alert") ||
               lower.Contains("weekly job alert") ||
               lower.Contains("neo early alert") ||
               lower.Contains("new jobs:") ||
               lower.Contains("is hiring for") ||
               lower.Contains("you have a new job in your inbox") ||
               lower.Contains("your daily update: jobs found") ||
               lower.Contains("ready to ace your interview") ||
               lower.Contains("naukri minis") ||
               lower.Contains("email verification") ||
               lower.Contains("rate ") && lower.Contains("anonymously") ||
               lower.Contains("reviews of ") ||
               lower.Contains("reviews & salaries") ||
               lower.Contains("salary & interview insights") ||
               lower.Contains("take action: your") ||
               lower.Contains("reminder: complete your");
    }

    private static Match? MatchFirst(string pattern, string subject, string body)
    {
        if (!string.IsNullOrWhiteSpace(subject))
        {
            var subjectMatch = Regex.Match(subject, pattern, RegexOptions.IgnoreCase);
            if (subjectMatch.Success)
            {
                return subjectMatch;
            }
        }

        if (!string.IsNullOrWhiteSpace(body))
        {
            var bodyMatch = Regex.Match(body, pattern, RegexOptions.IgnoreCase);
            if (bodyMatch.Success)
            {
                return bodyMatch;
            }
        }

        return null;
    }

    private static string ExtractLabeledValue(string body, params string[] labels)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return string.Empty;
        }

        foreach (var label in labels)
        {
            var match = Regex.Match(body, $@"^\s*{Regex.Escape(label)}\s*:\s*(?<val>[^\n]{{2,80}})$", RegexOptions.IgnoreCase | RegexOptions.Multiline);
            if (match.Success)
            {
                return match.Groups["val"].Value.Trim();
            }
        }

        return string.Empty;
    }

    private static string StripPlatformSuffix(string subject, params string[] names)
    {
        var result = subject;
        foreach (var name in names)
        {
            result = Regex.Replace(result, $@"\s*[\|\-–—]\s*{Regex.Escape(name)}(?:\.com)?\s*$", string.Empty, RegexOptions.IgnoreCase);
        }
        return result.Trim();
    }

    private static string CleanSenderCompany(string fromName, string platformName)
    {
        if (string.IsNullOrWhiteSpace(fromName))
        {
            return string.Empty;
        }

        if (fromName.Contains(platformName, StringComparison.OrdinalIgnoreCase) && platformName != "Email")
        {
            return string.Empty;
        }

        var cleaned = SenderNoiseRegex().Replace(fromName, string.Empty).Trim(" -|–—,".ToCharArray());
        if (cleaned.Length < 2 || cleaned.Equals("no-reply", StringComparison.OrdinalIgnoreCase) || cleaned.Equals("noreply", StringComparison.OrdinalIgnoreCase))
        {
            return string.Empty;
        }

        return cleaned;
    }

    private static string CleanExtractedField(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var cleaned = value
            .Replace('\r', ' ')
            .Replace('\n', ' ')
            .Trim(" .,;:-–—|\"'".ToCharArray());

        cleaned = Regex.Replace(cleaned, @"\s{2,}", " ");
        return cleaned.Length > 120 ? cleaned[..120].Trim() : cleaned;
    }

    private static string ExtractDomain(string emailAddress)
    {
        var at = emailAddress.LastIndexOf('@');
        return at >= 0 && at < emailAddress.Length - 1
            ? emailAddress[(at + 1)..].Trim().ToLowerInvariant()
            : string.Empty;
    }

    private static string BuildNotes(string subject, string fileName, string fromAddress)
    {
        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(subject))
        {
            parts.Add($"Subject: {subject}");
        }
        if (!string.IsNullOrWhiteSpace(fromAddress))
        {
            parts.Add($"From: {fromAddress}");
        }
        if (!string.IsNullOrWhiteSpace(fileName))
        {
            parts.Add($"Imported from {fileName}");
        }

        return string.Join(" · ", parts);
    }

    [GeneratedRegex(@"\b(careers?|recruiting|recruitment|talent|hiring|team|jobs?|no[\-\s]?reply|notifications?|hr)\b", RegexOptions.IgnoreCase)]
    private static partial Regex SenderNoiseRegex();
}
