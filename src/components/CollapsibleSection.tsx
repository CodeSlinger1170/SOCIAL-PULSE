"use client";

import { useId, useState, type ReactNode } from "react";

/** A section with a header button that shows or hides its content. Content stays mounted when hidden, so form input is kept. */
export function CollapsibleSection({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  return (
    <section className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
      >
        <span aria-hidden="true" className="inline-block w-3">{open ? "▾" : "▸"}</span>
        {title}
      </button>
      <div id={contentId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
