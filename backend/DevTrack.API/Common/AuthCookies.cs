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

        var isCrossSite = IsCrossSiteRequest(request);
        var useSameSiteNone = isHttps && isCrossSite;

        var options = new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = useSameSiteNone ? SameSiteMode.None : SameSiteMode.Lax,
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

    private static bool IsCrossSiteRequest(HttpRequest request)
    {
        var origin = request.Headers.Origin.FirstOrDefault();
        if (string.IsNullOrWhiteSpace(origin) || !Uri.TryCreate(origin, UriKind.Absolute, out var originUri))
        {
            return false;
        }

        var forwardedHost = request.Headers["X-Forwarded-Host"].FirstOrDefault()?.Split(',')[0].Trim();
        var requestHost = !string.IsNullOrWhiteSpace(forwardedHost)
            ? forwardedHost.Split(':')[0]
            : request.Host.Host;

        if (string.IsNullOrWhiteSpace(requestHost))
        {
            return false;
        }

        return !string.Equals(originUri.Host, requestHost, StringComparison.OrdinalIgnoreCase);
    }
}
