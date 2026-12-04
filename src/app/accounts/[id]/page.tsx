import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentRequestIsAuthenticated, hasUser } from "@/lib/auth";
import { getAccountHistory } from "@/lib/history";
import { PLATFORM_INFO } from "@/lib/platforms";
import { LineChart } from "@/components/Charts";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  if (!hasUser()) redirect("/setup");
  if (!(await currentRequestIsAuthenticated())) redirect("/login");

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const days = Math.min(90, Math.max(1, Number((await searchParams).days ?? 30)));
  const data = getAccountHistory(id, days);
  if (!data) notFound();

  const { account, points } = data;
  const name = PLATFORM_INFO[account.platform as keyof typeof PLATFORM_INFO]?.name ?? account.platform;
  const followerSeries = points.map((p) => ({ x: p.capturedAt, y: p.followers }));
  const viewSeries = points.map((p) => ({ x: p.capturedAt, y: p.viewsTotal }));

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="text-sm text-sky-700 hover:underline dark:text-sky-400">← Back to dashboard</Link>
      <header>
        <h1 className="text-2xl font-bold">{name}: {account.handle}</h1>
        <nav aria-label="Range" className="mt-2 flex gap-3 text-sm">
          {[7, 30, 90].map((d) => (
            <Link key={d} href={`/accounts/${id}?days=${d}`} className={days === d ? "font-semibold" : "text-sky-700 dark:text-sky-400"}>
              {d} days
            </Link>
          ))}
        </nav>
      </header>

      <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
        <h2 className="mb-2 font-semibold">Followers</h2>
        <LineChart points={followerSeries} label={`Followers for ${account.handle}`} />
      </section>

      <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
        <h2 className="mb-2 font-semibold">Cumulative views</h2>
        <LineChart points={viewSeries} label={`Cumulative views for ${account.handle}`} />
        {viewSeries.every((p) => p.y === null) && (
          <p className="text-sm text-slate-500">This platform does not report view totals.</p>
        )}
      </section>

      <section className="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
        <h2 className="mb-2 font-semibold">Snapshots</h2>
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="py-1">Hour</th><th>Followers</th><th>Views total</th><th>Source</th></tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.capturedAt} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-1">{new Date(p.capturedAt).toLocaleString()}</td>
                  <td className="tabular-nums">{p.followers?.toLocaleString() ?? "—"}</td>
                  <td className="tabular-nums">{p.viewsTotal?.toLocaleString() ?? "—"}</td>
                  <td>{p.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
