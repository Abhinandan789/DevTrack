using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using DevTrack.Application.DTOs.Applications;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Application;

/// <summary>
/// RFC 4180-compatible CSV parser for importing job applications with flexible header aliases.
/// </summary>
public static class CsvApplicationParser
{
    public static List<CsvApplicationRow> Parse(string csvContent)
    {
        if (string.IsNullOrWhiteSpace(csvContent))
        {
            return [];
        }

        // Strip UTF-8 BOM when exported from Excel / Google Sheets.
        var trimmed = csvContent.TrimStart('\uFEFF');
        var records = ParseRecords(trimmed);
        if (records.Count < 2)
        {
            return [];
        }

        var headerMap = BuildHeaderMap(records[0]);
        var rows = new List<CsvApplicationRow>();

        for (var i = 1; i < records.Count; i++)
        {
            var fields = records[i];
            if (fields.All(string.IsNullOrWhiteSpace))
            {
                continue;
            }

            var company = GetField(fields, headerMap, "company");
            var title = GetField(fields, headerMap, "title");
            var location = GetField(fields, headerMap, "location");
            var source = GetField(fields, headerMap, "source");
            var url = GetField(fields, headerMap, "url");
            var statusRaw = GetField(fields, headerMap, "status");
            var appliedAtRaw = GetField(fields, headerMap, "appliedat");
            var interviewDateRaw = GetField(fields, headerMap, "interviewdate");
            var notes = GetField(fields, headerMap, "notes");

            var appliedAt = ParseDate(appliedAtRaw);
            var interviewDate = ParseDate(interviewDateRaw);

            var row = new CsvApplicationRow
            {
                RowNumber = i + 1,
                Company = company,
                Title = title,
                Location = string.IsNullOrWhiteSpace(location) ? "Not specified" : location,
                SourcePlatform = string.IsNullOrWhiteSpace(source) ? "CSV" : source,
                Url = url,
                Status = ParseStatus(statusRaw),
                AppliedAt = appliedAt,
                InterviewDate = interviewDate,
                Notes = string.IsNullOrWhiteSpace(notes) ? null : notes
            };

            if (string.IsNullOrWhiteSpace(row.Company) || string.IsNullOrWhiteSpace(row.Title))
            {
                row.Error = "Company and Role/Title are required.";
            }
            else if (!string.IsNullOrWhiteSpace(appliedAtRaw) && !appliedAt.HasValue)
            {
                row.Error = $"Invalid Applied Date '{appliedAtRaw}'. Use YYYY-MM-DD format.";
            }
            else if (!string.IsNullOrWhiteSpace(interviewDateRaw) && !interviewDate.HasValue)
            {
                row.Error = $"Invalid Interview Date '{interviewDateRaw}'. Use YYYY-MM-DD format.";
            }

            rows.Add(row);
        }

        return rows;
    }

    public static string NormalizeCompany(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var cleaned = new StringBuilder(value.Length);
        foreach (var ch in value.ToLowerInvariant())
        {
            cleaned.Append(char.IsLetterOrDigit(ch) ? ch : ' ');
        }

        var tokens = cleaned.ToString()
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(token => token is not ("inc" or "llc" or "ltd" or "pvt" or "corp" or "corporation" or "gmbh" or "ag" or "co" or "company"));

        return string.Join(' ', tokens);
    }

    public static string NormalizeTitle(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var cleaned = new StringBuilder(value.Length);
        foreach (var ch in value.ToLowerInvariant())
        {
            cleaned.Append(char.IsLetterOrDigit(ch) ? ch : ' ');
        }

        return string.Join(' ', cleaned.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private static ApplicationStatus ParseStatus(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return ApplicationStatus.Applied;
        }

        var normalized = raw.Trim().ToLowerInvariant();
        if (normalized.Contains("offer"))
        {
            return ApplicationStatus.Offer;
        }
        if (normalized.Contains("reject") || normalized.Contains("declin") || normalized.Contains("withdraw"))
        {
            return ApplicationStatus.Rejected;
        }
        if (normalized.Contains("assess") || normalized.Contains("test") || normalized.Contains("challenge") || normalized.Contains("take-home") || Regex.IsMatch(normalized, @"\boa\b"))
        {
            return ApplicationStatus.Assessment;
        }
        if (normalized.Contains("interview") || normalized.Contains("screen") || normalized.Contains("phone") || normalized.Contains("onsite"))
        {
            return ApplicationStatus.Interview;
        }

        return ApplicationStatus.Applied;
    }

    private static DateTime? ParseDate(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var trimmed = raw.Trim();
        // Date-only values (e.g. "2027-01-02") are anchored at noon UTC so the
        // calendar date stays intact across time zones (UTC-11 through UTC+11)
        // for both display and ReminderService 7-day follow-up comparisons.
        if (Regex.IsMatch(trimmed, @"^\d{4}-\d{2}-\d{2}$") &&
            DateTime.TryParseExact(trimmed, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dateOnly))
        {
            return DateTime.SpecifyKind(dateOnly.Date.AddHours(12), DateTimeKind.Utc);
        }

        if (DateTimeOffset.TryParse(trimmed, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsed))
        {
            return parsed.UtcDateTime;
        }

        return null;
    }

    private static Dictionary<string, int> BuildHeaderMap(List<string> headers)
    {
        var map = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        for (var i = 0; i < headers.Count; i++)
        {
            var key = headers[i].Trim().ToLowerInvariant()
                .Replace("_", string.Empty)
                .Replace("-", string.Empty)
                .Replace(" ", string.Empty);

            var canonical = key switch
            {
                "company" or "companyname" or "employer" or "organization" => "company",
                "title" or "role" or "jobtitle" or "position" => "title",
                "location" or "city" => "location",
                "source" or "platform" or "sourceplatform" or "origin" or "board" => "source",
                "url" or "link" or "joburl" or "applicationurl" => "url",
                "status" or "stage" => "status",
                "appliedat" or "applieddate" or "dateapplied" or "date" or "applied" => "appliedat",
                "interviewdate" or "interview" => "interviewdate",
                "notes" or "note" or "comments" => "notes",
                _ => string.Empty
            };

            if (!string.IsNullOrEmpty(canonical) && !map.ContainsKey(canonical))
            {
                map[canonical] = i;
            }
        }

        return map;
    }

    private static string GetField(List<string> fields, Dictionary<string, int> headerMap, string key)
    {
        if (!headerMap.TryGetValue(key, out var index) || index >= fields.Count)
        {
            return string.Empty;
        }

        return fields[index].Trim();
    }

    private static List<List<string>> ParseRecords(string content)
    {
        var records = new List<List<string>>();
        var currentRecord = new List<string>();
        var currentField = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < content.Length; i++)
        {
            var ch = content[i];

            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (i + 1 < content.Length && content[i + 1] == '"')
                    {
                        currentField.Append('"');
                        i++;
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    currentField.Append(ch);
                }
                continue;
            }

            if (ch == '"')
            {
                inQuotes = true;
            }
            else if (ch == ',')
            {
                currentRecord.Add(currentField.ToString());
                currentField.Clear();
            }
            else if (ch == '\r' || ch == '\n')
            {
                if (ch == '\r' && i + 1 < content.Length && content[i + 1] == '\n')
                {
                    i++;
                }

                currentRecord.Add(currentField.ToString());
                currentField.Clear();
                records.Add(currentRecord);
                currentRecord = new List<string>();
            }
            else
            {
                currentField.Append(ch);
            }
        }

        if (currentField.Length > 0 || currentRecord.Count > 0)
        {
            currentRecord.Add(currentField.ToString());
            records.Add(currentRecord);
        }

        return records;
    }
}
