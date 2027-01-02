using System.Globalization;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Applications;

namespace DevTrack.Application.Services.Application;

/// <summary>
/// Dependency-free RFC 5322 / MIME parser that turns raw .eml content into a
/// normalized <see cref="ParsedEmailMessage"/> (headers, decoded plain text, and links).
/// </summary>
public static partial class EmlMessageParser
{
    private const int MaxMimeDepth = 6;

    public static ParsedEmailMessage Parse(string rawEml)
    {
        if (string.IsNullOrWhiteSpace(rawEml))
        {
            return new ParsedEmailMessage();
        }

        // Normalize CRLF/LF and strip optional UTF-8 BOM.
        var normalized = rawEml.TrimStart('\uFEFF').Replace("\r\n", "\n").Replace("\r", "\n");
        var (headers, body) = SplitHeadersAndBody(normalized);

        var fromRaw = DecodeHeaderValue(GetHeader(headers, "from"));
        var (fromName, fromAddress) = ParseMailbox(fromRaw);
        var toRaw = DecodeHeaderValue(GetHeader(headers, "to"));
        var subject = DecodeHeaderValue(GetHeader(headers, "subject")).Trim();
        var messageId = GetHeader(headers, "message-id").Trim().Trim('<', '>');
        var date = ParseEmailDate(GetHeader(headers, "date"));

        var textParts = new List<string>();
        var htmlParts = new List<string>();

        ExtractMimeParts(headers, body, textParts, htmlParts, depth: 0);

        var textBody = string.Join("\n\n", textParts.Where(p => !string.IsNullOrWhiteSpace(p))).Trim();
        var htmlBody = string.Join("\n\n", htmlParts.Where(p => !string.IsNullOrWhiteSpace(p))).Trim();

        var plainText = !string.IsNullOrWhiteSpace(textBody)
            ? CleanWhitespace(textBody)
            : (!string.IsNullOrWhiteSpace(htmlBody) ? ConvertHtmlToText(htmlBody) : string.Empty);

        var links = ExtractLinks(htmlBody, plainText);

        return new ParsedEmailMessage
        {
            From = fromRaw,
            FromName = fromName,
            FromAddress = fromAddress,
            To = toRaw,
            Subject = subject,
            Date = date,
            MessageId = messageId,
            TextBody = textBody,
            HtmlBody = htmlBody,
            PlainText = plainText,
            ExtractedLinks = links
        };
    }

    public static string ConvertHtmlToText(string html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return string.Empty;
        }

        // Drop non-visible sections.
        var text = ScriptStyleHeadRegex().Replace(html, " ");
        text = HtmlCommentRegex().Replace(text, " ");
        text = BlockBreakRegex().Replace(text, "\n");
        text = HtmlTagRegex().Replace(text, " ");
        text = WebUtility.HtmlDecode(text);
        return CleanWhitespace(text);
    }

    private static (Dictionary<string, string> Headers, string Body) SplitHeadersAndBody(string content)
    {
        var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var separatorIndex = content.IndexOf("\n\n", StringComparison.Ordinal);

        string headerSection;
        string bodySection;
        if (separatorIndex >= 0)
        {
            headerSection = content[..separatorIndex];
            bodySection = content[(separatorIndex + 2)..];
        }
        else
        {
            headerSection = content;
            bodySection = string.Empty;
        }

        var lines = headerSection.Split('\n');
        var unfolded = new List<string>();
        foreach (var line in lines)
        {
            if ((line.StartsWith(' ') || line.StartsWith('\t')) && unfolded.Count > 0)
            {
                unfolded[^1] += " " + line.Trim();
            }
            else
            {
                unfolded.Add(line);
            }
        }

        foreach (var line in unfolded)
        {
            var colon = line.IndexOf(':');
            if (colon <= 0)
            {
                continue;
            }

            var name = line[..colon].Trim();
            var value = line[(colon + 1)..].Trim();
            if (!headers.ContainsKey(name))
            {
                headers[name] = value;
            }
            else
            {
                headers[name] = $"{headers[name]}, {value}";
            }
        }

        return (headers, bodySection);
    }

    private static void ExtractMimeParts(
        Dictionary<string, string> headers,
        string body,
        List<string> textParts,
        List<string> htmlParts,
        int depth)
    {
        if (depth > MaxMimeDepth || string.IsNullOrWhiteSpace(body))
        {
            return;
        }

        var contentType = GetHeader(headers, "content-type");
        var mediaType = ParseMediaType(contentType);
        var disposition = GetHeader(headers, "content-disposition");

        if (disposition.Contains("attachment", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        if (mediaType.StartsWith("multipart/", StringComparison.OrdinalIgnoreCase))
        {
            var boundary = ParseParameter(contentType, "boundary");
            if (string.IsNullOrWhiteSpace(boundary))
            {
                return;
            }

            var delimiter = $"--{boundary}";
            var endDelimiter = $"--{boundary}--";
            var sections = body.Split(delimiter, StringSplitOptions.None);

            // Skip preamble (index 0) and stop at closing delimiter.
            for (var i = 1; i < sections.Length; i++)
            {
                var section = sections[i];
                if (section.StartsWith("--", StringComparison.Ordinal))
                {
                    break;
                }

                var trimmedSection = section.TrimStart('\n');
                if (trimmedSection.Contains(endDelimiter, StringComparison.Ordinal))
                {
                    trimmedSection = trimmedSection.Replace(endDelimiter, string.Empty, StringComparison.Ordinal);
                }

                var (partHeaders, partBody) = SplitHeadersAndBody(trimmedSection);
                ExtractMimeParts(partHeaders, partBody.TrimEnd('\n'), textParts, htmlParts, depth + 1);
            }

            return;
        }

        var encoding = GetHeader(headers, "content-transfer-encoding");
        var charset = ParseParameter(contentType, "charset");
        var decoded = DecodeBody(body, encoding, charset);

        if (string.Equals(mediaType, "text/html", StringComparison.OrdinalIgnoreCase))
        {
            htmlParts.Add(decoded);
        }
        else if (string.IsNullOrWhiteSpace(mediaType) ||
                 string.Equals(mediaType, "text/plain", StringComparison.OrdinalIgnoreCase))
        {
            textParts.Add(decoded);
        }
    }

    private static string DecodeBody(string body, string transferEncoding, string? charset)
    {
        var enc = transferEncoding.Trim().ToLowerInvariant();
        var encoding = ResolveEncoding(charset);

        if (enc == "base64")
        {
            try
            {
                var compact = Regex.Replace(body, @"\s+", string.Empty);
                var bytes = Convert.FromBase64String(compact);
                return encoding.GetString(bytes);
            }
            catch (FormatException)
            {
                return body;
            }
        }

        if (enc == "quoted-printable")
        {
            return DecodeQuotedPrintable(body, encoding);
        }

        return body;
    }

    private static string DecodeQuotedPrintable(string input, Encoding encoding)
    {
        // Remove soft line breaks first.
        var withoutSoftBreaks = input.Replace("=\n", string.Empty, StringComparison.Ordinal);
        var bytes = new List<byte>(withoutSoftBreaks.Length);

        for (var i = 0; i < withoutSoftBreaks.Length; i++)
        {
            var ch = withoutSoftBreaks[i];
            if (ch == '=' && i + 2 < withoutSoftBreaks.Length &&
                IsHex(withoutSoftBreaks[i + 1]) && IsHex(withoutSoftBreaks[i + 2]))
            {
                var value = Convert.ToByte(withoutSoftBreaks.Substring(i + 1, 2), 16);
                bytes.Add(value);
                i += 2;
            }
            else
            {
                // Non-ASCII literal characters preserved as UTF-8 bytes.
                if (ch < 128)
                {
                    bytes.Add((byte)ch);
                }
                else
                {
                    bytes.AddRange(encoding.GetBytes(new[] { ch }));
                }
            }
        }

        return encoding.GetString(bytes.ToArray());
    }

    private static string DecodeHeaderValue(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || !value.Contains("=?", StringComparison.Ordinal))
        {
            return value;
        }

        return EncodedWordRegex().Replace(value, match =>
        {
            var charset = match.Groups["charset"].Value;
            var mode = match.Groups["mode"].Value.ToUpperInvariant();
            var payload = match.Groups["data"].Value;
            var encoding = ResolveEncoding(charset);

            try
            {
                if (mode == "B")
                {
                    return encoding.GetString(Convert.FromBase64String(payload));
                }

                if (mode == "Q")
                {
                    return DecodeQuotedPrintable(payload.Replace('_', ' '), encoding);
                }
            }
            catch
            {
                // Keep raw segment if malformed.
            }

            return match.Value;
        });
    }

    private static (string Name, string Address) ParseMailbox(string fromHeader)
    {
        if (string.IsNullOrWhiteSpace(fromHeader))
        {
            return (string.Empty, string.Empty);
        }

        var angleMatch = AngleMailboxRegex().Match(fromHeader);
        if (angleMatch.Success)
        {
            var name = angleMatch.Groups["name"].Value.Trim().Trim('"');
            var address = angleMatch.Groups["addr"].Value.Trim().ToLowerInvariant();
            return (name, address);
        }

        var emailMatch = BareEmailRegex().Match(fromHeader);
        if (emailMatch.Success)
        {
            return (string.Empty, emailMatch.Value.Trim().ToLowerInvariant());
        }

        return (fromHeader.Trim(), string.Empty);
    }

    private static DateTime? ParseEmailDate(string rawDate)
    {
        if (string.IsNullOrWhiteSpace(rawDate))
        {
            return null;
        }

        // Strip trailing timezone comments like "(IST)" or "(UTC)" and optional day-of-week prefix.
        var cleaned = DateCommentRegex().Replace(rawDate, " ").Trim();
        cleaned = Regex.Replace(cleaned, @"^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,\s*", string.Empty, RegexOptions.IgnoreCase);
        cleaned = Regex.Replace(cleaned, @"\s+", " ");
        cleaned = Regex.Replace(cleaned, @"\b(IST|GMT|UTC|EST|EDT|CST|CDT|MST|MDT|PST|PDT)\b$", match =>
        {
            return match.Value.ToUpperInvariant() switch
            {
                "IST" => "+0530",
                "GMT" or "UTC" => "+0000",
                "EST" => "-0500",
                "EDT" => "-0400",
                "CST" => "-0600",
                "CDT" => "-0500",
                "MST" => "-0700",
                "MDT" => "-0600",
                "PST" => "-0800",
                "PDT" => "-0700",
                _ => match.Value
            };
        }, RegexOptions.IgnoreCase);

        if (DateTimeOffset.TryParse(cleaned, CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out var parsed))
        {
            return parsed.UtcDateTime;
        }

        return null;
    }

    private static List<string> ExtractLinks(string htmlBody, string plainText)
    {
        var links = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void TryAdd(string raw)
        {
            var decoded = WebUtility.HtmlDecode(raw).Trim().TrimEnd('.', ',', ';', ')', '>', '"', '\'');
            if (!Uri.TryCreate(decoded, UriKind.Absolute, out var uri))
            {
                return;
            }

            if (uri.Scheme is not ("http" or "https"))
            {
                return;
            }

            if (seen.Add(decoded))
            {
                links.Add(decoded);
            }
        }

        foreach (Match match in HtmlHrefRegex().Matches(htmlBody))
        {
            TryAdd(match.Groups["url"].Value);
        }

        foreach (Match match in PlainUrlRegex().Matches(plainText))
        {
            TryAdd(match.Value);
        }

        return links;
    }

    private static string GetHeader(Dictionary<string, string> headers, string name) =>
        headers.TryGetValue(name, out var value) ? value : string.Empty;

    private static string ParseMediaType(string contentType)
    {
        if (string.IsNullOrWhiteSpace(contentType))
        {
            return string.Empty;
        }

        var semicolon = contentType.IndexOf(';');
        return (semicolon >= 0 ? contentType[..semicolon] : contentType).Trim().ToLowerInvariant();
    }

    private static string? ParseParameter(string headerValue, string parameterName)
    {
        if (string.IsNullOrWhiteSpace(headerValue))
        {
            return null;
        }

        var pattern = $@"(?:^|;)\s*{Regex.Escape(parameterName)}\s*=\s*(?:""(?<quoted>[^""]*)""|(?<bare>[^;\s]+))";
        var match = Regex.Match(headerValue, pattern, RegexOptions.IgnoreCase);
        if (!match.Success)
        {
            return null;
        }

        return match.Groups["quoted"].Success
            ? match.Groups["quoted"].Value.Trim()
            : match.Groups["bare"].Value.Trim();
    }

    private static Encoding ResolveEncoding(string? charset)
    {
        if (string.IsNullOrWhiteSpace(charset))
        {
            return Encoding.UTF8;
        }

        try
        {
            return Encoding.GetEncoding(charset.Trim());
        }
        catch (ArgumentException)
        {
            return Encoding.UTF8;
        }
    }

    private static string CleanWhitespace(string text)
    {
        var sb = new StringBuilder(text.Length);
        var blankRun = 0;

        foreach (var rawLine in text.Replace("\u00A0", " ").Split('\n'))
        {
            var line = MultiSpaceRegex().Replace(rawLine, " ").Trim();
            if (line.Length == 0)
            {
                blankRun++;
                if (blankRun <= 1 && sb.Length > 0)
                {
                    sb.Append('\n');
                }
                continue;
            }

            blankRun = 0;
            sb.AppendLine(line);
        }

        return sb.ToString().Trim();
    }

    private static bool IsHex(char c) =>
        (c >= '0' && c <= '9') ||
        (c >= 'a' && c <= 'f') ||
        (c >= 'A' && c <= 'F');

    [GeneratedRegex(@"<(script|style|head)[^>]*>.*?</\1>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex ScriptStyleHeadRegex();

    [GeneratedRegex(@"<!--.*?-->", RegexOptions.Singleline)]
    private static partial Regex HtmlCommentRegex();

    [GeneratedRegex(@"</?(br|p|div|li|tr|h[1-6]|table|section|article|blockquote)[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex BlockBreakRegex();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"=\?(?<charset>[^?]+)\?(?<mode>[bBqQ])\?(?<data>[^?]*)\?=")]
    private static partial Regex EncodedWordRegex();

    [GeneratedRegex(@"^(?<name>.*?)<(?<addr>[^>]+)>\s*$")]
    private static partial Regex AngleMailboxRegex();

    [GeneratedRegex(@"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")]
    private static partial Regex BareEmailRegex();

    [GeneratedRegex(@"\([^)]*\)")]
    private static partial Regex DateCommentRegex();

    [GeneratedRegex(@"href\s*=\s*[""'](?<url>https?://[^""'\s]+)[""']", RegexOptions.IgnoreCase)]
    private static partial Regex HtmlHrefRegex();

    [GeneratedRegex(@"https?://[^\s<>""']+")]
    private static partial Regex PlainUrlRegex();

    [GeneratedRegex(@"[ \t]{2,}")]
    private static partial Regex MultiSpaceRegex();
}
