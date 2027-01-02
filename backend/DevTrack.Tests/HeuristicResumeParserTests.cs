using System.IO.Compression;
using System.Text;
using DevTrack.Infrastructure.Services.Profile;
using Xunit;

namespace DevTrack.Tests;

public class HeuristicResumeParserTests
{
    private static readonly HeuristicResumeParser Parser = new();

    private static async Task<DevTrack.Application.DTOs.Profile.ResumeParseResult> ParseText(string text)
    {
        return await Parser.ParseAsync("resume.txt", "text/plain", Encoding.UTF8.GetBytes(text));
    }

    [Fact]
    public async Task Parse_TypicalTxtResume_ExtractsAllFields()
    {
        var resume = """
            Jane Doe
            jane.doe@example.com
            +1 (555) 123-4567

            Full-stack developer with 5 years of experience building web apps.
            Skills: TypeScript, React, Node.js, Docker and AWS.

            Education
            B.Sc. Computer Science
            """;

        var result = await ParseText(resume);

        Assert.Equal("Jane Doe", result.Name);
        Assert.Equal("jane.doe@example.com", result.Email);
        Assert.Equal("+1 (555) 123-4567", result.Phone);
        Assert.Equal(5, result.YearsOfExperience);
        Assert.Contains("typescript", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("react", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("docker", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("aws", result.Skills, StringComparer.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Parse_LabeledName_ExtractsName()
    {
        var result = await ParseText("Name: John Smith\njohn@example.com\n10+ years of experience");

        Assert.Equal("John Smith", result.Name);
        Assert.Equal(10, result.YearsOfExperience);
    }

    [Fact]
    public async Task Parse_NameLineSkipsEmailAndHeaders()
    {
        var resume = """
            Email: dev@example.com
            Phone: 555-123-4567
            Summary
            Priya Patel
            python developer
            """;

        var result = await ParseText(resume);

        Assert.Equal("Priya Patel", result.Name);
        Assert.Equal("dev@example.com", result.Email);
        Assert.Equal("555-123-4567", result.Phone);
    }

    [Fact]
    public async Task Parse_ExperiencePhrasingVariants_AreDetected()
    {
        Assert.Equal(7, (await ParseText("7 years experience with Java")).YearsOfExperience);
        Assert.Equal(3, (await ParseText("3+ years of experience")).YearsOfExperience);
        Assert.Equal(12, (await ParseText("experience: 12 years")).YearsOfExperience);
        Assert.Null((await ParseText("no experience stated here")).YearsOfExperience);
    }

    [Fact]
    public async Task Parse_NoNameInText_FallsBackToFileName()
    {
        var result = await Parser.ParseAsync(
            "John_Doe_Resume.pdf",
            "application/pdf",
            [0x25, 0x50, 0x44, 0x46]); // "%PDF" without real streams

        Assert.Equal("John Doe", result.Name);
        Assert.Equal(string.Empty, result.Email);
    }

    [Fact]
    public async Task Parse_GarbagePdf_DoesNotThrow()
    {
        var garbage = new byte[] { 0x00, 0x01, 0xFF, 0xFE, 0x7F, 0x80 };

        var result = await Parser.ParseAsync("weird.pdf", "application/pdf", garbage);

        Assert.NotNull(result);
        Assert.Equal(string.Empty, result.Email);
        Assert.Null(result.YearsOfExperience);
    }

    [Fact]
    public async Task Parse_PdfWithZlibCompressedStream_ExtractsText()
    {
        // Real PDFs wrap FlateDecode content in zlib (2-byte header + raw deflate).
        var pageText = "BT /F1 12 Tf (Sarah Chen) Tj ET\nBT (sarah.chen@work.io) Tj ET\nBT (6 years of experience) Tj ET";
        var compressed = ZlibCompress(pageText);

        var pdf = new StringBuilder();
        pdf.AppendLine("%PDF-1.4");
        pdf.AppendLine("1 0 obj");
        pdf.AppendLine("<< /Length 1234 >>");
        pdf.AppendLine("stream");
        pdf.Append(Encoding.Latin1.GetString(compressed));
        pdf.AppendLine();
        pdf.AppendLine("endstream");
        pdf.AppendLine("endobj");
        pdf.AppendLine("trailer");
        pdf.AppendLine("%%EOF");

        // Latin-1 round trip keeps binary bytes intact.
        var bytes = Encoding.Latin1.GetBytes(pdf.ToString());
        var result = await Parser.ParseAsync("resume.pdf", "application/pdf", bytes);

        Assert.Equal("Sarah Chen", result.Name);
        Assert.Equal("sarah.chen@work.io", result.Email);
        Assert.Equal(6, result.YearsOfExperience);
    }

    [Fact]
    public async Task Parse_PdfWithXmpContentCredentialsAndTimestamp_IgnoresMetadata()
    {
        var xmpMetadata = "<x:xmpmeta><rdf:Description>Content Credentials 260422155105</rdf:Description></x:xmpmeta>";
        var pageText = "BT /F1 12 Tf (Alex Mercer) Tj ET\nBT (+91-9876543210 | alex.mercer@example.com | Bengaluru) Tj ET\nBT (Backend Software Engineer with 2 years of experience) Tj ET\nBT (C#, ASP.NET Core, Entity Framework Core, PostgreSQL, Azure Functions) Tj ET";

        var pdf = new StringBuilder();
        pdf.AppendLine("%PDF-1.4");
        pdf.AppendLine("1 0 obj");
        pdf.AppendLine("<< /Length 200 >>");
        pdf.AppendLine("stream");
        pdf.AppendLine(xmpMetadata);
        pdf.AppendLine("endstream");
        pdf.AppendLine("endobj");
        pdf.AppendLine("2 0 obj");
        pdf.AppendLine("<< /Length 200 >>");
        pdf.AppendLine("stream");
        pdf.Append(Encoding.Latin1.GetString(ZlibCompress(pageText)));
        pdf.AppendLine();
        pdf.AppendLine("endstream");
        pdf.AppendLine("endobj");
        pdf.AppendLine("%%EOF");

        var result = await Parser.ParseAsync("Alex_Mercer_Resume.pdf", "application/pdf", Encoding.Latin1.GetBytes(pdf.ToString()));

        Assert.Equal("Alex Mercer", result.Name);
        Assert.Equal("alex.mercer@example.com", result.Email);
        Assert.Equal("+91-9876543210", result.Phone);
        Assert.Equal(2, result.YearsOfExperience);
        Assert.DoesNotContain("Content Credentials", result.Name);
        Assert.Contains("c#", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("asp.net core", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("postgresql", result.Skills, StringComparer.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Parse_Docx_ExtractsText()
    {
        var docx = BuildMinimalDocx("Alex Kim\nalex.kim@mail.com\n4 years of experience\nSkills: Go, Kubernetes");

        var result = await Parser.ParseAsync("resume.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", docx);

        Assert.Equal("Alex Kim", result.Name);
        Assert.Equal("alex.kim@mail.com", result.Email);
        Assert.Equal(4, result.YearsOfExperience);
        Assert.Contains("go", result.Skills, StringComparer.OrdinalIgnoreCase);
        Assert.Contains("kubernetes", result.Skills, StringComparer.OrdinalIgnoreCase);
    }

    private static byte[] BuildMinimalDocx(string body)
    {
        using var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, true))
        {
            var entry = archive.CreateEntry("word/document.xml");
            using var writer = new StreamWriter(entry.Open());
            writer.Write($"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{body.Replace("\n", "</w:p><w:p>")}</w:body></w:document>""");
        }

        return stream.ToArray();
    }

    private static byte[] ZlibCompress(string text)
    {
        var raw = Encoding.UTF8.GetBytes(text);
        using var output = new MemoryStream();
        output.WriteByte(0x78);
        output.WriteByte(0x9C);
        using (var deflate = new DeflateStream(output, CompressionLevel.Fastest, true))
        {
            deflate.Write(raw, 0, raw.Length);
        }

        return output.ToArray();
    }
}
