import Link from "next/link";
import type { WindowHours } from "@/lib/dashboard";

export function WindowToggle({ value }: { value: WindowHours }) {
  const opts: WindowHours[] = [24, 48];
  return (
    <nav aria-label="Time window" className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-sm dark:border-slate-700 dark:bg-slate-900">
      {opts.map((o) => (
        <Link
          key={o}
          href={`/?window=${o}`}
          aria-current={o === value ? "page" : undefined}
          className={`rounded px-3 py-1 ${o === value ? "bg-sky-600 text-white" : "text-slate-600 dark:text-slate-300"}`}
        >
          {o}h
        </Link>
      ))}
    </nav>
  );
}
