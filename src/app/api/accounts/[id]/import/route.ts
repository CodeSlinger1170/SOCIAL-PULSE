import { eq } from "drizzle-orm";
import { error, json, requireAuth } from "@/lib/api";
import { countSubscribersFromCsv } from "@/lib/csv";
import { getDb } from "@/lib/db";
import { socialAccounts } from "@/lib/db/schema";
import { upsertSnapshot } from "@/lib/sync";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Record a subscriber count from a CSV export (Substack's subscriber export, for example).
 * The body is the raw CSV text. Only manually tracked accounts accept imports.
 */
export async function POST(req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return error("Invalid id.", 400);

  const account = getDb().select().from(socialAccounts).where(eq(socialAccounts.id, id)).get();
  if (!account) return error("Account not found.", 404);
  if (account.authMode !== "manual") return error("Only manually tracked accounts accept imports.", 400);

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return error("That file is larger than 20 MB.", 413);
  const text = await req.text();
  if (text.length > MAX_BYTES) return error("That file is larger than 20 MB.", 413);

  let result: { count: number; duplicates: number };
  try {
    result = countSubscribersFromCsv(text);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Could not read that CSV.", 422);
  }

  upsertSnapshot(id, { followers: result.count, source: "import", raw: { duplicates: result.duplicates } });
  getDb().update(socialAccounts).set({ lastSyncedAt: new Date(), lastError: null }).where(eq(socialAccounts.id, id)).run();
  return json({ ok: true, count: result.count, duplicates: result.duplicates });
}
