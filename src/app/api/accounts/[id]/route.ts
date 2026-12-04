import { eq } from "drizzle-orm";
import { error, json, requireAuth } from "@/lib/api";
import { getDb } from "@/lib/db";
import { socialAccounts } from "@/lib/db/schema";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return error("Invalid id.", 400);
  // Snapshots and sync runs are removed by ON DELETE CASCADE.
  const res = getDb().delete(socialAccounts).where(eq(socialAccounts.id, id)).run();
  if (res.changes === 0) return error("Account not found.", 404);
  return json({ ok: true });
}
