import { cookies } from "next/headers";
import { z } from "zod";
import { createSession, hashPassword, hasUser, SESSION_COOKIE, validateNewPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { error, json, readJson } from "@/lib/api";

const Body = z.object({ password: z.string() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return error("Invalid request.");
  if (hasUser()) return error("Setup is already complete.", 409);
  const problem = validateNewPassword(parsed.data.password);
  if (problem) return error(problem);

  getDb().insert(users).values({ passwordHash: await hashPassword(parsed.data.password) }).run();
  const { token, expiresAt } = createSession();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
  return json({ ok: true });
}
