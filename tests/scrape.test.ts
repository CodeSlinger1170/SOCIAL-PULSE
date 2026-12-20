import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractPinterestFollowers,
  extractThreadsFollowers,
  pinterestScraper,
  threadsScraper,
  extractFacebookFollowers,
  extractInstagramFollowers,
  extractSubstackAuthorHandle,
  extractSubstackSubscribers,
  extractTikTokFollowers,
  facebookScraper,
  instagramScraper,
  parseCount,
  substackScraper,
  tiktokScraper,
} from "@/lib/platforms/scrape";
import { PlatformError } from "@/lib/platforms/types";
import { failureStreak, scrapeRetryDelayMs } from "@/lib/sync";

const HOUR = 60 * 60_000;

describe("parseCount", () => {
  it("handles plain and separated numbers", () => {
    expect(parseCount("1,234")).toBe(1234);
    expect(parseCount("56")).toBe(56);
  });

  it("handles K, M, and B suffixes", () => {
    expect(parseCount("1.2K")).toBe(1200);
    expect(parseCount("3.4 M")).toBe(3_400_000);
    expect(parseCount("2B")).toBe(2_000_000_000);
  });

  it("rejects text that is not a count", () => {
    expect(parseCount("followers")).toBeNull();
    expect(parseCount("1.2.3.4K")).toBeNull();
  });
});

describe("extractors", () => {
  it("Facebook reads structured follower counts and falls back to visible text", () => {
    expect(extractFacebookFollowers('{"follower_count":4321}')).toBe(4321);
    expect(extractFacebookFollowers("<span>1.2K followers</span>")).toBe(1200);
    expect(extractFacebookFollowers("<span>Log in to continue</span>")).toBeNull();
  });

  it("Instagram reads the edge count and the meta description", () => {
    expect(extractInstagramFollowers('"edge_followed_by":{"count": 980}')).toBe(980);
    expect(extractInstagramFollowers('<meta name="description" content="12.5K Followers, 300 Following, 40 Posts">')).toBe(12_500);
  });

  it("TikTok reads followerCount from embedded JSON", () => {
    expect(extractTikTokFollowers('"stats":{"followerCount":70000,"followingCount":12}')).toBe(70_000);
  });

  it("Pinterest and Threads read their follower fields", () => {
    expect(extractPinterestFollowers('{"follower_count": 640}')).toBe(640);
    expect(extractThreadsFollowers("<span>2.3K followers</span>")).toBe(2300);
  });

  it("Substack reads subscriber_count and visible subscriber text", () => {
    expect(extractSubstackSubscribers('{"subscriber_count":512}')).toBe(512);
    expect(extractSubstackSubscribers("<p>3.1K subscribers</p>")).toBe(3100);
  });
});

describe("scrape adapters", () => {
  function stubPage(body: string, status = 200) {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL) => {
      calls.push(String(url));
      return new Response(body, { status });
    }) as typeof fetch;
    return calls;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Instagram resolves a URL to a @handle and the canonical page", async () => {
    const calls = stubPage('<meta name="description" content="1.5K Followers, 2 Following">');
    const r = await instagramScraper.resolve("https://www.instagram.com/Some.User/?hl=en");
    expect(r).toEqual({ externalId: "some.user", handle: "@some.user", profileUrl: "https://www.instagram.com/some.user/" });
    expect(calls).toEqual(["https://www.instagram.com/some.user/"]);
  });

  it("TikTok resolves @name and fetches followers for the sync", async () => {
    stubPage('"stats":{"followerCount":70000}');
    const r = await tiktokScraper.resolve("@creator");
    expect(r.handle).toBe("@creator");
    const m = await tiktokScraper.fetchMetrics({ externalId: r.externalId, handle: r.handle });
    expect(m.followers).toBe(70_000);
  });

  it("Facebook resolves a page URL to its slug", async () => {
    stubPage("<span>200 followers</span>");
    const r = await facebookScraper.resolve("https://m.facebook.com/yourpage/?ref=x");
    expect(r.externalId).toBe("yourpage");
    expect(r.profileUrl).toBe("https://www.facebook.com/yourpage");
  });

  it("reports a missing count as a user-facing error", async () => {
    stubPage("<html>Log in to see this profile</html>");
    await expect(tiktokScraper.resolve("@creator")).rejects.toThrow(/Could not find a follower count/);
  });

  it("reports a missing page", async () => {
    stubPage("", 404);
    await expect(facebookScraper.resolve("nosuchpage")).rejects.toThrow(/page not found/);
  });

  it("rejects invalid handles without fetching", async () => {
    const calls = stubPage("");
    await expect(instagramScraper.resolve("bad handle!")).rejects.toThrow(PlatformError);
    expect(calls).toEqual([]);
  });
});

describe("new scrape adapters", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function stubPage(body: string, status = 200) {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL) => {
      calls.push(String(url));
      return new Response(body, { status });
    }) as typeof fetch;
    return calls;
  }

  it("Pinterest resolves a profile URL", async () => {
    stubPage('{"follower_count": 12}');
    const r = await pinterestScraper.resolve("https://www.pinterest.com/yourname/");
    expect(r.externalId).toBe("yourname");
    expect(r.handle).toBe("@yourname");
  });

  it("Threads strips @ and profile URLs", async () => {
    stubPage("<span>5K followers</span>");
    const t = await threadsScraper.resolve("@yourname");
    expect(t.profileUrl).toBe("https://www.threads.net/@yourname");
  });
});

describe("Substack subscribers plus author followers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Serves each URL from its own body. Unlisted URLs return 404. */
  function stubRoutes(routes: Record<string, string>) {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL) => {
      const u = String(url);
      calls.push(u);
      const body = routes[u];
      return body === undefined ? new Response("", { status: 404 }) : new Response(body, { status: 200 });
    }) as typeof fetch;
    return calls;
  }

  const publicationPage =
    '<p>175,000 subscribers</p><script>{"primaryUser":{"id":1,"name":"Tim","handle":"unmade","photo_url":"x"}}</script>';

  it("extracts the author handle from the publication page", () => {
    expect(extractSubstackAuthorHandle(publicationPage)).toBe("unmade");
    expect(extractSubstackAuthorHandle('"displayProfile":{"userId":3,"name":"N","handle":"noahpinion"}')).toBe("noahpinion");
    expect(extractSubstackAuthorHandle("<p>no profile here</p>")).toBeNull();
  });

  it("adds the author's followerCount to the subscriber count", async () => {
    const calls = stubRoutes({
      "https://platformer.substack.com": publicationPage,
      "https://substack.com/api/v1/user/unmade/public_profile": '{"followerCount":28962,"handle":"unmade"}',
    });
    const m = await substackScraper.fetchMetrics({ externalId: "platformer", handle: "platformer" });
    expect(m.followers).toBe(175_000 + 28_962);
    expect(m.raw).toEqual({ subscribers: 175_000, authorFollowers: 28_962 });
    expect(calls).toEqual([
      "https://platformer.substack.com",
      "https://substack.com/api/v1/user/unmade/public_profile",
    ]);
  });

  it("falls back to the publication slug when the page has no author handle", async () => {
    const calls = stubRoutes({
      "https://noahpinion.substack.com": "<p>482,000 subscribers</p>",
      "https://substack.com/api/v1/user/noahpinion/public_profile": '{"followerCount":718420}',
    });
    const r = await substackScraper.resolve("https://noahpinion.substack.com/p/post");
    expect(r).toEqual({ externalId: "noahpinion", handle: "noahpinion", profileUrl: "https://noahpinion.substack.com" });
    expect(calls).toContain("https://substack.com/api/v1/user/noahpinion/public_profile");
  });

  it("fails rather than storing only the subscriber count when the follower lookup fails", async () => {
    stubRoutes({ "https://platformer.substack.com": publicationPage });
    await expect(substackScraper.fetchMetrics({ externalId: "platformer", handle: "platformer" })).rejects.toThrow(PlatformError);
  });
});

describe("scrape backoff", () => {
  it("does not back off before the threshold", () => {
    expect(scrapeRetryDelayMs(0, HOUR)).toBe(0);
    expect(scrapeRetryDelayMs(2, HOUR)).toBe(0);
  });

  it("doubles the wait for each failure past the threshold, capped at 24 hours", () => {
    expect(scrapeRetryDelayMs(3, HOUR)).toBe(2 * HOUR);
    expect(scrapeRetryDelayMs(4, HOUR)).toBe(4 * HOUR);
    expect(scrapeRetryDelayMs(5, HOUR)).toBe(8 * HOUR);
    expect(scrapeRetryDelayMs(20, HOUR)).toBe(24 * HOUR);
  });

  it("counts only the most recent failures, ignoring running and older runs", () => {
    const runs = [
      { status: "error", startedAt: 4000 },
      { status: "running", startedAt: 3500 },
      { status: "error", startedAt: 3000 },
      { status: "ok", startedAt: 2000 },
      { status: "error", startedAt: 1000 },
    ];
    expect(failureStreak(runs)).toEqual({ failures: 2, lastAttemptAt: 4000 });
    expect(failureStreak([])).toEqual({ failures: 0, lastAttemptAt: null });
  });
});
