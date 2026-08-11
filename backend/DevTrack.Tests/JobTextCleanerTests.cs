using DevTrack.Application.Services.Jobs;
using Xunit;

namespace DevTrack.Tests;

public class JobTextCleanerTests
{
    [Theory]
    [InlineData("Itâ€™s a great role", "It\u2019s a great role")]
    [InlineData("â€œwowâ€\u201D experiences", "\u201Cwow\u2014 experiences")]
    [InlineData("â€œwowâ€\u009D experiences", "\u201Cwow\u201D experiences")]
    [InlineData("â€\u201D really", "\u2014 really")]
    [InlineData("cafÃ© in Paris", "café in Paris")]
    [InlineData("It\u00E2\u0080\u0099s a great role", "It\u2019s a great role")]
    [InlineData("the process\u00E2\u0080\u0094the joy", "the process\u2014the joy")]
    [InlineData("\u00E2\u0080\u009Cwow\u00E2\u0080\u009D", "\u201Cwow\u201D")]
    public void FixMojibake_ReversesUtf8AsCp1252MangledText(string input, string expected)
    {
        Assert.Equal(expected, JobTextCleaner.FixMojibake(input));
    }

    [Theory]
    [InlineData("café au lait", "café au lait")]
    [InlineData("Salary €60k", "Salary €60k")]
    [InlineData("", "")]
    [InlineData(null, "")]
    public void FixMojibake_LeavesLegitimateTextUntouched(string? input, string expected)
    {
        Assert.Equal(expected, JobTextCleaner.FixMojibake(input));
    }

    [Theory]
    [InlineData("J&amp;D Quality Smash Repairs", "J&D Quality Smash Repairs")]
    [InlineData("Ulta 3 Cosmetics &amp; Salon", "Ulta 3 Cosmetics & Salon")]
    [InlineData("Tom &amp; Jerry's", "Tom & Jerry's")]
    public void CleanField_DecodesHtmlEntities(string input, string expected)
    {
        Assert.Equal(expected, JobTextCleaner.CleanField(input));
    }

    [Fact]
    public void CleanDescription_StripsTagsAndDecodesEntities()
    {
        var html = "<p>Hello <strong>world</strong> &amp; welcome &#8212; apply now</p>";

        Assert.Equal("Hello world & welcome — apply now", JobTextCleaner.CleanDescription(html));
    }

    [Fact]
    public void CleanDescription_CollapsesWhitespaceAndTrims()
    {
        Assert.Equal("Remote full time role", JobTextCleaner.CleanDescription("  Remote \n full   time role  "));
    }

    [Fact]
    public void CleanDescription_CleansMojibakeInsideHtml()
    {
        var html = "<p>Itâ€™s a <b>great</b> opportunity</p>";

        Assert.Equal("It\u2019s a great opportunity", JobTextCleaner.CleanDescription(html));
    }

    [Theory]
    [InlineData(null, "")]
    [InlineData("", "")]
    [InlineData("   ", "")]
    public void CleanField_HandlesEmptyInput(string? input, string expected)
    {
        Assert.Equal(expected, JobTextCleaner.CleanField(input));
    }
}
