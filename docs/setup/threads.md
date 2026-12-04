# Threads setup

Threads has no API integration in Social Pulse yet, so the only option is the public profile fallback.

In the add-account form, choose **Threads** and enter `@yourname` or the profile URL. Social Pulse reads the follower count from the public page on each sync. It does not log in.

- Threads may block automated requests or change its page data without notice. The card then shows a **Sync error** with the reason.
- Scraping may breach Threads' terms of service. Use it only for accounts you run, and at your own risk.
- Set `SCRAPE_USER_AGENT` in `.env` to change the User-Agent sent with these requests.
