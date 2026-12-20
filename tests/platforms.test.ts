import { describe, expect, it } from "vitest";
import { normalizeBlueskyHandle } from "@/lib/platforms/bluesky";
import { normalizeSubreddit } from "@/lib/platforms/reddit";
import { normalizeYoutubeHandle } from "@/lib/platforms/youtube";
import { normalizeRedditUser, normalizeX, redditManual, substack, xManual } from "@/lib/platforms/manual";
import { PlatformError } from "@/lib/platforms/types";

describe("handle normalization", () => {
  it("Bluesky accepts handles, @handles, and profile URLs", () => {
    expect(normalizeBlueskyHandle("@Name.bsky.social")).toBe("name.bsky.social");
    expect(normalizeBlueskyHandle("https://bsky.app/profile/name.bsky.social/")).toBe("name.bsky.social");
  });

  it("YouTube accepts @handles and channel URLs", () => {
    expect(normalizeYoutubeHandle("yourchannel")).toBe("@yourchannel");
    expect(normalizeYoutubeHandle("https://www.youtube.com/@yourchannel?sub=1")).toBe("@yourchannel");
    expect(normalizeYoutubeHandle("https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv")).toBe("UCabcdefghijklmnopqrstuv");
  });

  it("Reddit accepts r/name and URLs", () => {
    expect(normalizeSubreddit("r/programming")).toBe("programming");
    expect(normalizeSubreddit("https://www.reddit.com/r/programming/")).toBe("programming");
  });

  it("Reddit rejects invalid names", () => {
    expect(() => normalizeSubreddit("a")).toThrow(PlatformError);
    expect(() => normalizeSubreddit("bad name!")).toThrow(PlatformError);
  });

  it("Substack accepts publication names and subdomains", () => {
    expect(substack.resolve).toBeDefined();
    return Promise.all([
      substack.resolve("yourname"),
      substack.resolve("https://yourname.substack.com/p/some-post"),
    ]).then(([a, b]) => {
      expect(a.handle).toBe("yourname");
      expect(b.handle).toBe("yourname");
      expect(a.profileUrl).toBe("https://yourname.substack.com");
    });
  });
});

describe("manual entry for X and Reddit", () => {
  it("X accepts @handles and profile URLs and stores the bare username", () => {
    expect(normalizeX("@yourname")).toBe("yourname");
    expect(normalizeX("https://x.com/yourname?lang=en")).toBe("yourname");
    expect(normalizeX("https://twitter.com/yourname/")).toBe("yourname");
    expect(() => normalizeX("not a handle!")).toThrow(PlatformError);
  });

  it("X resolves to @handle and the profile URL without fetching", async () => {
    const r = await xManual.resolve("https://x.com/yourname");
    expect(r).toEqual({ externalId: "yourname", handle: "@yourname", profileUrl: "https://x.com/yourname" });
    await expect(xManual.fetchMetrics({ externalId: "yourname", handle: "@yourname" })).rejects.toThrow(PlatformError);
  });

  it("Reddit accepts u/name, user/name, and profile URLs", () => {
    expect(normalizeRedditUser("u/yourname")).toBe("yourname");
    expect(normalizeRedditUser("/u/your-name_1")).toBe("your-name_1");
    expect(normalizeRedditUser("https://www.reddit.com/user/yourname/?sort=new")).toBe("yourname");
    expect(normalizeRedditUser("https://old.reddit.com/u/yourname")).toBe("yourname");
  });

  it("Reddit rejects names that are too short or contain other characters", () => {
    expect(() => normalizeRedditUser("ab")).toThrow(PlatformError);
    expect(() => normalizeRedditUser("r/programming")).toThrow(PlatformError);
    expect(() => normalizeRedditUser("bad name!")).toThrow(PlatformError);
  });

  it("Reddit user resolves to u/name and the profile URL without fetching", async () => {
    const r = await redditManual.resolve("u/yourname");
    expect(r).toEqual({ externalId: "yourname", handle: "u/yourname", profileUrl: "https://www.reddit.com/user/yourname" });
    expect(redditManual.authMode).toBe("manual");
  });
});

