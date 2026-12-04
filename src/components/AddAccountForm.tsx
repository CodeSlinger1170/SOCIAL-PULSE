"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export interface PlatformOption {
  id: string;
  name: string;
  auth: "public" | "manual" | "oauth" | "unsupported";
  available: boolean;
  note: string;
  scrape: boolean;
  defaultReady: boolean;
}

export function AddAccountForm({ platforms }: { platforms: PlatformOption[] }) {
  const router = useRouter();
  const firstAvailable = platforms.find((p) => p.available && p.auth !== "oauth") ?? platforms.find((p) => p.available);
  const [platform, setPlatform] = useState(firstAvailable?.id ?? "");
  const [handle, setHandle] = useState("");
  const [wantScrape, setWantScrape] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = platforms.find((p) => p.id === platform);
  const isOAuth = selected?.auth === "oauth";

  // Scraping is the only route when sign-in is not configured. Otherwise it is an opt-in alternative.
  const scrapeMode = !!selected?.scrape && (!selected.defaultReady || wantScrape);
  const showToggle = !!selected?.scrape && selected.defaultReady;
  const showConnect = isOAuth && !scrapeMode;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ platform, handle, ...(scrapeMode ? { mode: "scrape" } : {}) }),
    });
    setBusy(false);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Could not add account.");
      return;
    }
    if (body.initialSync && !body.initialSync.ok) {
      setError(`Added, but the first sync failed: ${body.initialSync.error}`);
    } else {
      setHandle("");
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-[12rem_1fr_auto] sm:items-end dark:bg-slate-900">
      <label className="text-sm">
        Platform
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
        >
          {platforms.map((p) => (
            <option key={p.id} value={p.id} disabled={!p.available}>
              {p.name}{p.available ? (p.auth === "oauth" ? " (connect)" : "") : " (unavailable)"}
            </option>
          ))}
        </select>
      </label>

      {showConnect ? (
        <div className="sm:col-span-2">
          {selected?.available ? (
            <a
              href={`/api/oauth/${selected.id}/start`}
              className="inline-block rounded-md bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-700"
            >
              Connect {selected.name}
            </a>
          ) : (
            <p className="text-sm text-slate-500">Not configured. {selected?.note}</p>
          )}
        </div>
      ) : (
        <>
          <label className="text-sm">
            {scrapeMode ? "Profile URL or handle" : "Handle or URL"}
            <input
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder={scrapeMode ? scrapePlaceholderFor(platform) : placeholderFor(platform)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <button
            disabled={busy || !selected?.available}
            className="rounded-md bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {busy ? "Adding..." : "Add account"}
          </button>
        </>
      )}

      {showToggle && (
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <input
            type="checkbox"
            checked={scrapeMode}
            onChange={(e) => setWantScrape(e.target.checked)}
          />
          {isOAuth
            ? "Use the public page instead of signing in"
            : selected?.auth === "manual"
              ? "Read the public page instead of entering counts"
              : "Read the public page instead of the API"}
        </label>
      )}

      <p className="text-sm text-slate-500 sm:col-span-3">{selected?.note}</p>
      {scrapeMode && (
        <p className="text-sm text-amber-700 dark:text-amber-400 sm:col-span-3">
          Reads follower counts from the public page. This is less reliable than sign-in: the page layout can change, and the site may block or require login.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-3">{error}</p>}
    </form>
  );
}

function placeholderFor(platform: string): string {
  switch (platform) {
    case "youtube": return "@yourchannel";
    case "bluesky": return "name.bsky.social";
    case "reddit": return "r/yoursubreddit";
    case "substack": return "yourname.substack.com";
    default: return "";
  }
}

function scrapePlaceholderFor(platform: string): string {
  switch (platform) {
    case "facebook": return "facebook.com/yourpage";
    case "instagram": return "@yourname";
    case "tiktok": return "@yourname";
    case "reddit": return "r/yoursubreddit";
    case "pinterest": return "@yourname";
    case "x": return "@yourname";
    case "threads": return "@yourname";
    case "substack": return "yourname.substack.com";
    default: return "";
  }
}
