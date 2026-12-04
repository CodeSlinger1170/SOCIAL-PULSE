import { error, json, requireAuth } from "@/lib/api";
import { refreshAccount, RateLimitedError } from "@/lib/sync";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return error("Invalid id.", 400);
  try {
    const result = await refreshAccount(id);
    return json(result, result.ok ? 200 : 502);
  } catch (err) {
    if (err instanceof RateLimitedError) return error(err.message, 429);
    throw err;
  }
}
