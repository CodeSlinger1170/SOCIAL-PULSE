# Facebook Page and Instagram setup

> **Status: not verified against a live Meta app.** The flow follows Meta's documented Graph API (v23.0), but field names and permissions must be checked with a real app before relying on it. Meta also requires app review before accounts you do not administer can connect.

Social Pulse connects the Facebook Pages you manage and the Instagram Business or Creator accounts linked to them. It reads follower counts. Views are not reported yet.

## Requirements

- A Facebook Page you manage. Instagram accounts must be Business or Creator accounts linked to that Page.
- A Meta developer app.

## Steps

1. Go to [developers.facebook.com](https://developers.facebook.com/) and create an app of type **Business**.
2. Add the **Facebook Login** product. Under its settings, add this redirect URI:
   `http://localhost:3000/api/oauth/callback`
3. Request these permissions: `pages_show_list`, `pages_read_engagement`, `instagram_basic`.
   Permissions for your own Pages work in Development mode. Other people's Pages need app review.
4. Copy the App ID and App Secret into `.env`:

   ```
   META_APP_ID=your-app-id
   META_APP_SECRET=your-app-secret
   ```

5. Restart the container and choose **Facebook** or **Instagram → Connect**.

**Notes**
- The first Page returned by Meta is connected. Multi-Page selection is not built yet.
- Page tokens are long-lived. If you revoke access in Meta, the card shows **Reconnect needed**.

## Fallback: read the public page (no sign-in)

If you do not want to set up the Meta app, or sign-in is not configured, you can track a Facebook Page or Instagram account from its public page. In the add-account form, choose **Facebook** or **Instagram** and enter the URL or handle, for example `facebook.com/yourpage` or `@yourname`. Leave the **Use the public page instead of signing in** box unchecked when sign-in is configured; check it to use scraping.

- Social Pulse fetches the public page once per sync and reads the follower count from the HTML. It does not log in.
- Meta often shows a login wall to non-browser clients. In that case the card shows a **Sync error** with the reason, and this method cannot read the count. Use the sign-in method instead.
- Facebook and Instagram change their markup without notice, so this can stop working at any time.
- Scraping may breach Meta's terms of service. Use it only for pages you run, and at your own risk.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
