using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace DevTrack.Application.Services.Jobs;

/// <summary>
/// Cleans raw job-feed text (HTML, HTML entities, mojibake) into display-ready strings.
/// Applied at the provider boundary so every consumer (job feed, saved jobs,
/// applications, dashboard) sees clean data.
/// </summary>
public static class JobTextCleaner
{
    /// <summary>
    /// CP1252 code points in the 0x80–0x9F range that differ from their raw byte
    /// value. Used to reverse the classic "UTF-8 bytes decoded as CP1252" mojibake.
    /// </summary>
    private static readonly IReadOnlyDictionary<char, byte> Cp1252SpecialBytes = new Dictionary<char, byte>
    {
        ['\u20AC'] = 0x80, // €
        ['\u201A'] = 0x82, // ‚
        ['\u0192'] = 0x83, // ƒ
        ['\u201E'] = 0x84, // „
        ['\u2026'] = 0x85, // …
        ['\u2020'] = 0x86, // †
        ['\u2021'] = 0x87, // ‡
        ['\u02C6'] = 0x88, // ˆ
        ['\u2030'] = 0x89, // ‰
        ['\u0160'] = 0x8A, // Š
        ['\u2039'] = 0x8B, // ‹
        ['\u0152'] = 0x8C, // Œ
        ['\u017D'] = 0x8E, // Ž
        ['\u2018'] = 0x91, // ‘
        ['\u2019'] = 0x92, // ’
        ['\u201C'] = 0x93, // “
        ['\u201D'] = 0x94, // ”
        ['\u2022'] = 0x95, // •
        ['\u2013'] = 0x96, // –
        ['\u2014'] = 0x97, // —
        ['\u02DC'] = 0x98, // ˜
        ['\u2122'] = 0x99, // ™
        ['\u0161'] = 0x9A, // š
        ['\u203A'] = 0x9B, // ›
        ['\u0153'] = 0x9C, // œ
        ['\u017E'] = 0x9E, // ž
        ['\u0178'] = 0x9F, // Ÿ
    };

    /// <summary>
    /// Reverses the "UTF-8 bytes decoded as Latin-1/CP1252" mojibake, e.g.
    /// "Itâ€™s" → "It's". Handles both variants: CP1252 (0x80-0x9F become €, ™,
    /// quotes, …) and plain Latin-1 (0x80-0x9F stay as C1 control chars). Only
    /// fires when a strong misdecode signature is present so legitimate text
    /// (e.g. French "café") is never touched.
    /// </summary>
    public static string FixMojibake(string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return text ?? string.Empty;
        }

        if (!HasMojibakeSignature(text))
        {
            return text;
        }

        var bytes = new byte[text.Length];
        var count = 0;

        foreach (var ch in text)
        {
            if (ch < 0x80)
            {
                bytes[count++] = (byte)ch;
                continue;
            }

            if (Cp1252SpecialBytes.TryGetValue(ch, out var special))
            {
                bytes[count++] = special;
                continue;
            }

            if (ch <= 0xFF)
            {
                bytes[count++] = (byte)ch;
                continue;
            }

            // A character with no byte mapping — this is not the misdecode pattern.
            return text;
        }

        try
        {
            return Encoding.UTF8.GetString(bytes, 0, count);
        }
        catch (DecoderFallbackException)
        {
            return text;
        }
    }

    private static bool HasMojibakeSignature(string text)
    {
        // Strong single characters from misread UTF-8 lead bytes (0xC2/0xC3),
        // and the CP1252 pair "â€" (0xE2 0x80).
        if (text.Contains('Ã') || text.Contains('Â') || text.Contains("â€", StringComparison.Ordinal))
        {
            return true;
        }

        // Latin-1 misdecode: 0xE2 ('â') followed by a C1 control char (0x80-0x9F).
        for (var i = 0; i + 1 < text.Length; i++)
        {
            if (text[i] == 'â' && text[i + 1] is >= '\u0080' and <= '\u009F')
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>
    /// Strips HTML tags, decodes entities, fixes mojibake and collapses whitespace.
    /// Use for long fields such as descriptions.
    /// </summary>
    public static string CleanDescription(string? html)
    {
        if (string.IsNullOrEmpty(html))
        {
            return string.Empty;
        }

        var withoutTags = Regex.Replace(html, "<[^>]*>", " ");
        return Normalize(withoutTags);
    }

    /// <summary>
    /// Decodes entities + mojibake for short fields (title, company, location, tags, category).
    /// </summary>
    public static string CleanField(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        return Normalize(value);
    }

    private static string Normalize(string value)
    {
        var decoded = WebUtility.HtmlDecode(value);
        var fixedEncoding = FixMojibake(decoded);
        return Regex.Replace(fixedEncoding, @"\s+", " ").Trim();
    }
}
