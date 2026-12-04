import { eq } from "drizzle-orm";
import { z } from "zod";
import { error, json, readJson, requireAuth } from "@/lib/api";
import { getDb } from "@/lib/db";
import { socialAccounts } from "@/lib/db/schema";

const OrderBody = z.object({
  /** Account ids in the order they should appear on the dashboard. */
  ids: z.array(z.number().int().positive()).max(500),
});

export async function PUT(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  const parsed = OrderBody.safeParse(await readJson(req));
  if (!parsed.success) return error("Send the account ids in the new order.");

  const db = getDb();
  db.transaction((tx) => {
    parsed.data.ids.forEach((id, position) => {
      tx.update(socialAccounts).set({ position }).where(eq(socialAccounts.id, id)).run();
    });
  });
  return json({ ok: true });
}
