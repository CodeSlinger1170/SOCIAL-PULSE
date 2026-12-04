import { error, json, requireAuth } from "@/lib/api";
import { getAccountHistory } from "@/lib/history";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return error("Invalid id.", 400);
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get("days") ?? 30)));
  return json(getAccountHistory(id, days));
}
