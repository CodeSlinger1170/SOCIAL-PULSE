import { config } from "./config";
import { getDb } from "./db";
import { getMasterKey } from "./crypto";
import { syncDueAccounts } from "./sync";

const g = globalThis as unknown as { __socialPulseScheduler?: ReturnType<typeof setInterval> };

/** Start the in-process sync loop. Safe to call more than once. */
export function startScheduler(): void {
  if (g.__socialPulseScheduler) return;
  getDb(); // ensure migrations have run before the first sync
  getMasterKey(); // create secrets/master.key on first run
  const intervalMs = Math.max(5, config.syncIntervalMinutes) * 60_000;
  const tick = () => {
    syncDueAccounts().catch((err) => console.error("[scheduler] sync failed:", err));
  };
  // Check every 5 minutes; syncDueAccounts only fetches accounts whose interval has elapsed.
  g.__socialPulseScheduler = setInterval(tick, Math.min(intervalMs, 5 * 60_000));
  g.__socialPulseScheduler.unref?.();
  tick();
}
