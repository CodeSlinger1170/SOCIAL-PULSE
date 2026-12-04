import { cookies } from "next/headers";
import { z } from "zod";
import {
  clearLoginFailures,
  createSession,
  deleteSession,
  loginIsThrottled,
  recordLoginFailure,
  SESSION_COOKIE,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { error, json, readJson } from "@/lib/api";

const Body = z.object({ password: z.string() });

export async function POST(req: Request) {
  if (loginIsThrottled()) return error("Too many failed attempts. Wait 15 minutes and try again.", 429);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return error("Invalid request.");

  const user = getDb().select().from(users).limit(1).get();
  if (!user) return error("Setup has not been completed.", 409);
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    recordLoginFailure();
    return error("Incorrect password.", 401);
  }
  clearLoginFailures();
  const { token, expiresAt } = createSession();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
  return json({ ok: true });
}

export async function DELETE() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(token);
  jar.delete(SESSION_COOKIE);
  return json({ ok: true });
}
