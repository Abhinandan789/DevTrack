using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Profile;
using DevTrack.Application.Interfaces;

namespace DevTrack.Infrastructure.Services.Profile;

/// <summary>
/// Local, dependency-free resume parser. Extracts a candidate name, email,
/// phone number, years of experience and known tech skills from TXT, DOCX and
/// PDF files. PDF extraction is best-effort (raw/flate content streams) — a
/// more capable API-backed parser can be swapped in behind <see cref="IResumeParser"/>.
/// Never throws: unreadable files simply yield an empty result.
/// </summary>
public class HeuristicResumeParser : IResumeParser
{
    private static readonly Regex EmailRegex = new(
        @"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
        RegexOptions.Compiled);

    private static readonly Regex YearsRegex = new(
        @"(?<years>\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:of\s+)?experience|experience(?:\s+of)?\s*[:(]?\s*(?<years>\d{1,2})\s*\+?\s*(?:years?|yrs?)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly string[] HeaderNoise =
    [
        "resume", "curriculum vitae", "curriculum", "vitae", "cv", "résumé",
        "profile", "summary", "objective", "contact", "references",
        "experience", "education", "skills", "work history", "projects"
    ];

    /// <summary>
    /// Common tech keywords, longer phrases first so multi-word skills are
    /// matched before their single-word components.
    /// </summary>
    private static readonly string[] SkillKeywords =
    [
        "machine learning", "deep learning", "data science", "artificial intelligence",
        "react native", "next.js", "node.js", "vue.js", "typescript", "javascript",
        "python", "java", "golang", "go ", "c#", "c++", "ruby", "php", "swift",
        "kotlin", "rust", "sql", "postgresql", "postgres", "mysql", "mongodb",
        "redis", "kafka", "elasticsearch", "graphql", "rest api", "docker",
        "kubernetes", "aws", "azure", "gcp", "terraform", "jenkins", "ci/cd",
        "linux", "git", "react", "angular", "vue", "svelte", "redux", "html",
        "css", "tailwind", "sass", "django", "flask", "fastapi", "spring",
        "spring boot", "asp.net", ".net", "express", "pandas", "numpy",
        "pytorch", "tensorflow", "scikit-learn", "selenium", "jest", "cypress",
        "jira", "agile", "scrum", "microservices", "rabbitmq", "grpc"
    ];

    public Task<ResumeParseResult> ParseAsync(
        string fileName,
        string contentType,
        byte[] data,
        CancellationToken cancellationToken = default)
    {
        var text = ExtractText(fileName, data);

        var result = new ResumeParseResult
        {
            Name = ExtractName(text, fileName),
            Email = ExtractEmail(text),
            Phone = ExtractPhone(text),
            YearsOfExperience = ExtractYears(text),
            Skills = ExtractSkills(text)
        };

        return Task.FromResult(result);
    }

    private static string ExtractText(string fileName, byte[] data)
    {
        try
        {
            var extension = Path.GetExtension(fileName).ToLowerInvariant();

            return extension switch
            {
                ".txt" => DecodeText(data),
                ".docx" => ExtractDocxText(data),
                ".pdf" => ExtractPdfText(data),
                _ => string.Empty
            };
        }
        catch
        {
            // Unreadable files degrade to an empty parse instead of failing the request.
            return string.Empty;
        }
    }

    private static string DecodeText(byte[] data)
    {
        if (data.Length >= 2 && data[0] == 0xFF && data[1] == 0xFE)
        {
            return Encoding.Unicode.GetString(data, 2, data.Length - 2);
        }

        if (data.Length >= 2 && data[0] == 0xFE && data[1] == 0xFF)
        {
            return Encoding.BigEndianUnicode.GetString(data, 2, data.Length - 2);
        }

        return Encoding.UTF8.GetString(data).TrimStart('\uFEFF');
    }

    private static string ExtractDocxText(byte[] data)
    {
        using var stream = new MemoryStream(data);
        using var archive = new ZipArchive(stream, ZipArchiveMode.Read);
        var entry = archive.GetEntry("word/document.xml");
        if (entry is null)
        {
            return string.Empty;
        }

        using var reader = new StreamReader(entry.Open(), Encoding.UTF8);
        var xml = reader.ReadToEnd();

        // Paragraph boundaries -> newlines, then strip all tags. Collapse only
        // horizontal whitespace so line breaks survive for name detection.
        var withBreaks = Regex.Replace(xml, @"</w:p>", "\n", RegexOptions.IgnoreCase);
        var withoutTags = Regex.Replace(withBreaks, @"<[^>]+>", " ");
        return Regex.Replace(withoutTags, @"[ \t]+", " ").Trim();
    }

    private static string ExtractPdfText(byte[] data)
    {
        // Work on a byte-preserving Latin-1 view so binary offsets stay valid.
        var raw = Encoding.Latin1.GetString(data);
        var builder = new StringBuilder();

        foreach (Match stream in Regex.Matches(raw, @"stream\r?\n(.*?)\r?\nendstream", RegexOptions.Singleline))
        {
            var content = stream.Groups[1].Value;

            // FlateDecode streams are zlib-wrapped (2-byte header, commonly
            // 0x78 0x9C) followed by raw deflate and an Adler-32 trailer.
            // .NET's DeflateStream expects raw deflate, so skip the header
            // before inflating; the trailer is ignored at the deflate end marker.
            if (content.Length > 2 && content[0] == '\x78')
            {
                try
                {
                    var compressed = Encoding.Latin1.GetBytes(content);
                    using var input = new MemoryStream(compressed, 2, compressed.Length - 2);
                    using var deflate = new DeflateStream(input, CompressionMode.Decompress);
                    using var output = new MemoryStream();
                    deflate.CopyTo(output);
                    content = Encoding.Latin1.GetString(output.ToArray());
                }
                catch
                {
                    // Skip streams that fail to decompress.
                    continue;
                }
            }

            builder.Append(ExtractShowTextOperators(content));
        }

        return builder.ToString();
    }

    private static string ExtractShowTextOperators(string content)
    {
        var builder = new StringBuilder();
        var lastEnd = 0;

        // (Hello) Tj  and  [ (A) (B) ] TJ  — the two common text operators.
        foreach (Match match in Regex.Matches(
            content,
            @"\[(?<array>(?:[^\[\]\\]|\\.)*)\]|\((?<string>(?:[^()\\]|\\.)*)\)",
            RegexOptions.Singleline))
        {
            // Preserve line structure: a newline between operators means the
            // text moves to the next line (kept for name detection).
            if (content.AsSpan(lastEnd, match.Index - lastEnd).IndexOf('\n') >= 0)
            {
                builder.Append('\n');
            }
            lastEnd = match.Index + match.Length;

            if (match.Groups["array"].Success)
            {
                // Array form: iterate the parenthesised literals inside it.
                foreach (Match literal in Regex.Matches(
                    match.Groups["array"].Value,
                    @"\(((?:[^()\\]|\\.)*)\)"))
                {
                    builder.Append(DecodePdfLiteral(literal.Groups[1].Value)).Append(' ');
                }
            }
            else if (match.Groups["string"].Success)
            {
                // Single-literal form: the group already excludes the parens.
                builder.Append(DecodePdfLiteral(match.Groups["string"].Value)).Append(' ');
            }
        }

        return builder.ToString();
    }

    private static string DecodePdfLiteral(string value)
    {
        return value
            .Replace(@"\(", "(")
            .Replace(@"\)", ")")
            .Replace(@"\\", "\\")
            .Replace(@"\n", " ")
            .Replace(@"\r", " ")
            .Replace(@"\t", " ");
    }

    private static string ExtractName(string text, string fileName)
    {
        // Handle explicit "Name: John Doe" labels first.
        var labeled = Regex.Match(text, @"name\s*[:\-]\s*([A-Za-z][A-Za-z' .-]{2,60})", RegexOptions.IgnoreCase);
        if (labeled.Success && CountWords(labeled.Groups[1].Value) <= 4)
        {
            return labeled.Groups[1].Value.Trim();
        }

        foreach (var line in text.Split('\n'))
        {
            var candidate = line.Trim().Trim(',', '|', '-', '—', '•');

            if (candidate.Length < 2 || CountWords(candidate) is < 2 or > 4)
            {
                continue;
            }

            if (Regex.IsMatch(candidate, @"\d") ||
                candidate.Contains('@') ||
                candidate.Contains("://") ||
                Regex.IsMatch(candidate, @"[\w.-]+\.(com|io|org|net|dev|in|linkedin)", RegexOptions.IgnoreCase))
            {
                continue;
            }

            if (HeaderNoise.Contains(candidate.ToLowerInvariant()) ||
                HeaderNoise.Any(noise => candidate.ToLowerInvariant().StartsWith(noise + " ")))
            {
                continue;
            }

            // Name-like: letters, spaces, dots, hyphens, apostrophes only.
            if (Regex.IsMatch(candidate, @"^[A-Za-z][A-Za-z' .-]+$"))
            {
                return candidate;
            }
        }

        // Fall back to the file name, e.g. "John_Doe_Resume.pdf" -> "John Doe".
        var stem = Path.GetFileNameWithoutExtension(fileName)
            .Replace('_', ' ')
            .Replace('-', ' ')
            .Replace("resume", string.Empty, StringComparison.OrdinalIgnoreCase)
            .Replace("cv", string.Empty, StringComparison.OrdinalIgnoreCase)
            .Trim();

        return Regex.Replace(stem, @"\s+", " ").Trim();
    }

    private static string ExtractEmail(string text)
    {
        var match = EmailRegex.Match(text);
        return match.Success ? match.Value.Trim().ToLowerInvariant() : string.Empty;
    }

    private static string ExtractPhone(string text)
    {
        // Skip email addresses, then look for 7+ digit runs with optional separators.
        var withoutEmail = EmailRegex.Replace(text, " ");
        var match = Regex.Match(
            withoutEmail,
            @"(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3}[\s.-]?\d{3,4}(?!\d)");

        if (!match.Success)
        {
            return string.Empty;
        }

        return match.Value.Trim();
    }

    private static int? ExtractYears(string text)
    {
        var best = 0;

        foreach (Match match in YearsRegex.Matches(text))
        {
            if (int.TryParse(match.Groups["years"].Value, out var years) && years > best)
            {
                // Ignore implausible values (e.g. page numbers like "10 years" is fine,
                // but > 50 years is almost certainly a false positive).
                best = Math.Min(years, 50);
            }
        }

        return best > 0 ? best : null;
    }

    private static List<string> ExtractSkills(string text)
    {
        var lowered = text.ToLowerInvariant();
        var found = new List<string>();

        foreach (var keyword in SkillKeywords)
        {
            var pattern = Regex.Escape(keyword.Trim());

            // Boundary class excludes '.' so keywords like "aws" still match
            // before a sentence period ("AWS."). Letters, digits, '+', '#' are
            // treated as part of a token so "c#"/"c++" work and "golang" does
            // not also match "go".
            if (Regex.IsMatch(lowered, $@"(?<![A-Za-z0-9+#]){pattern}(?![A-Za-z0-9+#])"))
            {
                found.Add(keyword.Trim());
            }
        }

        // Keep the order skills appear in the resume rather than the dictionary order.
        return found
            .OrderBy(skill => lowered.IndexOf(skill, StringComparison.Ordinal))
            .Take(15)
            .ToList();
    }

    private static int CountWords(string value) =>
        value.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Length;
}
