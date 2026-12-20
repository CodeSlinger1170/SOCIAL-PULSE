"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AccountCard as Card, WindowHours } from "@/lib/dashboard";
import { ImportCsv } from "./ImportCsv";
import { PlatformIcon } from "./PlatformIcon";

const toneClass: Record<Card["badge"]["tone"], string> = {
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  error: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
  muted: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
};

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString());
const fmtSigned = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : ""}${n.toLocaleString()}`);

function timeAgo(ms: number | null): string {
  if (!ms) return "never";
  const mins = Math.round((Date.now() - ms) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  return `${Math.round(mins / 60)} h ago`;
}

/** Props for the handle that starts a drag. Supplied by the sortable list; omitted for a static card. */
export interface DragHandleProps {
  onDragStart: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}

export function AccountCardView({ card, windowHours, dragHandle }: { card: Card; windowHours: WindowHours; dragHandle?: DragHandleProps }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [manualCount, setManualCount] = useState("");
  // Manual count entry on X and Reddit cards stays hidden until the caret is opened, so these cards match the others.
  const [countOpen, setCountOpen] = useState(false);

  async function call(label: string, url: string, init?: RequestInit) {
    setBusy(label);
    setMessage(null);
    const res = await fetch(url, init);
    setBusy(null);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) setMessage(body.error ?? "Request failed.");
    else if (body.ok === false) setMessage(body.error ?? "Sync failed.");
    router.refresh();
  }

  const isManual = card.authMode === "manual";
  // X and Reddit user profiles report followers. Subreddits and other platforms report subscribers.
  const countLabel = card.platform === "x" || card.handle.startsWith("u/") ? "Follower count" : "Subscriber count";

  return (
    <article className="flex flex-1 flex-col gap-4 rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900" aria-label={`${card.platformName} ${card.handle}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <PlatformIcon platform={card.platform} name={card.platformName} />
          <div className="min-w-0">
            <h2 className="font-semibold">{card.platformName}</h2>
            {card.profileUrl ? (
              <a href={card.profileUrl} target="_blank" rel="noreferrer" className="block truncate text-sm text-sky-700 hover:underline dark:text-sky-500">
                {card.handle}
              </a>
            ) : (
              <p className="truncate text-sm text-slate-600 dark:text-slate-400">{card.handle}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {dragHandle && (
            <button
              type="button"
              draggable
              onDragStart={dragHandle.onDragStart}
              onDragEnd={dragHandle.onDragEnd}
              aria-label={`Drag to reorder ${card.platformName} ${card.handle}`}
              title="Drag to reorder"
              className="cursor-grab px-1 text-lg leading-none text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:hover:text-slate-200"
            >
              <span aria-hidden="true">⠿</span>
            </button>
          )}
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${toneClass[card.badge.tone]}`}>
            {card.badge.label}
          </span>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-4">
        <Metric label="Followers" value={fmt(card.followers)} />
        <Metric label={`New followers (${windowHours}h)`} value={fmtSigned(card.newFollowers)} />
        {card.platform === "youtube" && (
          <Metric
            label={`Views (${windowHours}h)`}
            value={fmt(card.views)}
            hint={card.viewsSource === "derived" ? "Calculated from totals" : undefined}
          />
        )}
        <Metric label="Last synced" value={timeAgo(card.lastSyncedAt)} className="col-start-2 text-right" />
      </dl>

      {card.lastError && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {card.lastError}
        </p>
      )}
      {message && <p role="status" className="text-sm text-red-600">{message}</p>}

      {card.reconnectUrl && (
        <a
          href={card.reconnectUrl}
          className="rounded-md bg-red-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-red-700"
        >
          Reconnect {card.platformName}
        </a>
      )}

      {isManual && card.platform === "substack" && <ImportCsv accountId={card.id} />}

      {isManual && card.platform !== "substack" && countOpen && (
        <form
          id={`count-form-${card.id}`}
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            call("manual", `/api/accounts/${card.id}/snapshot`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ followers: Number(manualCount) }),
            }).then(() => setManualCount(""));
          }}
        >
          <label className="sr-only" htmlFor={`count-${card.id}`}>{countLabel}</label>
          <input
            id={`count-${card.id}`}
            required
            inputMode="numeric"
            pattern="[0-9]*"
            value={manualCount}
            onChange={(e) => setManualCount(e.target.value)}
            placeholder={countLabel}
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button disabled={!!busy} className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-60">
            {busy === "manual" ? "Saving..." : "Save"}
          </button>
        </form>
      )}

      <footer className="mt-auto flex items-center justify-between gap-2 text-sm">
        <div className="flex gap-3">
          <Link href={`/accounts/${card.id}`} className="text-sky-700 hover:underline dark:text-sky-500">History</Link>
          {isManual && card.platform !== "substack" && (
            <button
              type="button"
              onClick={() => setCountOpen((open) => !open)}
              aria-expanded={countOpen}
              aria-controls={`count-form-${card.id}`}
              aria-label={countOpen ? `Hide ${countLabel.toLowerCase()} input` : `Enter ${countLabel.toLowerCase()}`}
              title={countOpen ? "Hide count input" : "Enter count"}
              className="px-1 leading-none text-slate-500 hover:text-sky-700 dark:hover:text-sky-400"
            >
              <span aria-hidden="true">{countOpen ? "▴" : "▾"}</span>
            </button>
          )}
          {!isManual && (
            <button
              disabled={!!busy}
              onClick={() => call("sync", `/api/accounts/${card.id}/sync`, { method: "POST" })}
              className="text-sky-700 hover:underline disabled:opacity-60 dark:text-sky-500"
            >
              {busy === "sync" ? "Refreshing..." : "Refresh"}
            </button>
          )}
        </div>
        <button
          disabled={!!busy}
          onClick={() => {
            if (window.confirm(`Remove ${card.platformName} ${card.handle}? Its history will be deleted.`)) {
              call("delete", `/api/accounts/${card.id}`, { method: "DELETE" });
            }
          }}
          className="text-slate-500 hover:text-red-600 disabled:opacity-60"
        >
          Remove
        </button>
      </footer>
    </article>
  );
}

function Metric({ label, value, hint, className }: { label: string; value: string; hint?: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-slate-500">{hint}</dd>}
    </div>
  );
}
