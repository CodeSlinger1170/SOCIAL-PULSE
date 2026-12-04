import { redirect } from "next/navigation";
import { currentRequestIsAuthenticated, hasUser } from "@/lib/auth";
import { getDashboard, type WindowHours } from "@/lib/dashboard";
import { platformOptions, PLATFORM_INFO } from "@/lib/platforms";
import { SortableCards } from "@/components/SortableCards";
import { AddAccountForm } from "@/components/AddAccountForm";
import { AppLogo } from "@/components/AppLogo";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { SignOutButton } from "@/components/SignOutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WindowToggle } from "@/components/WindowToggle";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ window?: string; connected?: string; oauth_error?: string }>;
}) {
  if (!hasUser()) redirect("/setup");
  if (!(await currentRequestIsAuthenticated())) redirect("/login");

  const { window: w, connected, oauth_error: oauthError } = await searchParams;
  const windowHours: WindowHours = w === "48" ? 48 : 24;
  const data = getDashboard(windowHours);
  const platforms = platformOptions();

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <AppLogo />
          Social Pulse
        </h1>
        <div className="flex items-center gap-4">
          <WindowToggle value={windowHours} />
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>

      <section aria-label="Summary" className="grid grid-cols-3 gap-4">
        <Summary label="Total followers" value={data.totals.followers} />
        <Summary label={`New followers (${windowHours}h)`} value={data.totals.newFollowers} signed />
        <Summary label={`Views (${windowHours}h)`} value={data.totals.views} />
      </section>

      {connected && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          Connected {PLATFORM_INFO[connected as keyof typeof PLATFORM_INFO]?.name ?? connected}.
        </p>
      )}
      {oauthError && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {oauthError}
        </p>
      )}

      <CollapsibleSection title="Add account" defaultOpen={data.cards.length === 0}>
        <AddAccountForm platforms={platforms} />
      </CollapsibleSection>

      {data.cards.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-400">
          No accounts yet. Add one above to get started.
        </p>
      ) : (
        <SortableCards cards={data.cards} windowHours={windowHours} />
      )}
    </main>
  );
}

function Summary({ label, value, signed }: { label: string; value: number | null; signed?: boolean }) {
  const text =
    value === null ? "—" : signed && value > 0 ? `+${value.toLocaleString()}` : value.toLocaleString();
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{text}</p>
    </div>
  );
}
