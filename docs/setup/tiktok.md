# TikTok setup

> **Status: not verified against a live TikTok app.** TikTok's Login Kit (v2) is implemented from its documentation. TikTok requires app review and, in practice, HTTPS redirect URIs on a domain you verify. That usually rules out the localhost-only setup described in the spec, so TikTok connect may need a public HTTPS address. Verify before relying on it.

1. Create an app at [developers.tiktok.com](https://developers.tiktok.com/) and add the **Login Kit** product.
2. Request scopes `user.info.basic` and `user.info.stats`.
3. Set the redirect URI to `<APP_BASE_URL>/api/oauth/callback`.
4. Put the credentials in `.env`:

   ```
   TIKTOK_CLIENT_KEY=your-client-key
   TIKTOK_CLIENT_SECRET=your-client-secret
   ```

Views are not reported for TikTok yet, because TikTok reports them per video.

## Fallback: read the public profile (no sign-in)

If you do not want to set up TikTok Login Kit, or it is not configured, you can track an account from its public profile. In the add-account form, choose **TikTok** and enter `@yourname` or the profile URL.

- Social Pulse fetches the public profile page once per sync and reads `followerCount` from the page's embedded data. It does not log in.
- TikTok may block automated requests or change its page data without notice. The card then shows a **Sync error** with the reason.
- Scraping may breach TikTok's terms of service. Use it only for accounts you run, and at your own risk.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
