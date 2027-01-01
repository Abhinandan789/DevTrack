namespace DevTrack.API.Common;

/// <summary>
/// Shared cookie name and option builder for HttpOnly JWT authentication cookies.
/// </summary>
public static class AuthCookies
{
    public const string CookieName = "devtrack_auth";

    public static CookieOptions BuildOptions(HttpRequest request, TimeSpan? maxAge = null)
    {
        var isHttps = request.IsHttps ||
            string.Equals(
                request.Headers["X-Forwarded-Proto"].FirstOrDefault(),
                "https",
                StringComparison.OrdinalIgnoreCase);

        var options = new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            IsEssential = true
        };

        if (maxAge.HasValue)
        {
            options.MaxAge = maxAge.Value;
            options.Expires = DateTimeOffset.UtcNow.Add(maxAge.Value);
        }

        return options;
    }
}
