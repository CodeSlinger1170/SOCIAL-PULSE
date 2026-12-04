"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Upload a subscriber CSV export and record its subscriber count. */
export function ImportCsv({ accountId }: { accountId: number }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const text = await file.text();
    const res = await fetch(`/api/accounts/${accountId}/import`, {
      method: "POST",
      headers: { "content-type": "text/csv" },
      body: text,
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    e.target.value = "";
    if (!res.ok) setMessage(body.error ?? "Import failed.");
    else
      setMessage(
        `Imported ${body.count.toLocaleString()} subscribers.` +
          (body.duplicates ? ` Skipped ${body.duplicates} duplicate emails.` : ""),
      );
    router.refresh();
  }

  return (
    <label className="block text-sm">
      <span className="text-slate-600 dark:text-slate-400">{busy ? "Importing..." : "Import subscriber CSV"}</span>
      <input
        type="file"
        accept=".csv,text/csv"
        disabled={busy}
        onChange={onFile}
        className="mt-1 block w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-slate-200 file:px-2 file:py-1 dark:file:bg-slate-700"
      />
      {message && <span role="status" className="mt-1 block text-xs text-slate-600 dark:text-slate-400">{message}</span>}
    </label>
  );
}
