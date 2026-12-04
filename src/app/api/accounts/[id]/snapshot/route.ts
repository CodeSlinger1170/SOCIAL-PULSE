import { eq } from "drizzle-orm";
import { z } from "zod";
import { error, json, readJson, requireAuth } from "@/lib/api";
import { getDb } from "@/lib/db";
import { socialAccounts } from "@/lib/db/schema";
import { upsertSnapshot } from "@/lib/sync";

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  followers: z.number().int().min(0).max(1e12),
  viewsTotal: z.number().int().min(0).max(1e15).nullable().optional(),
});

/** Manual count entry, for accounts with authMode 'manual' (e.g. Substack). */
export async function POST(req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return error("Invalid id.", 400);

  const account = getDb().select().from(socialAccounts).where(eq(socialAccounts.id, id)).get();
  if (!account) return error("Account not found.", 404);
  if (account.authMode !== "manual") return error("Only manually tracked accounts accept entered counts.", 400);

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return error("Enter a whole-number subscriber count.");

  upsertSnapshot(id, {
    followers: parsed.data.followers,
    viewsTotal: parsed.data.viewsTotal ?? null,
    source: "manual",
  });
  getDb().update(socialAccounts).set({ lastSyncedAt: new Date(), lastError: null }).where(eq(socialAccounts.id, id)).run();
  return json({ ok: true });
}
