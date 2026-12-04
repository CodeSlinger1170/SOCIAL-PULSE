import { describe, expect, it } from "vitest";
import { normalizeBlueskyHandle } from "@/lib/platforms/bluesky";
import { normalizeSubreddit } from "@/lib/platforms/reddit";
import { normalizeYoutubeHandle } from "@/lib/platforms/youtube";
import { substack } from "@/lib/platforms/manual";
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
