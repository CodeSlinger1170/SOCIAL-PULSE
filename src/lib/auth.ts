import crypto from "node:crypto";
import { promisify } from "node:util";
import { eq, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { sessions, users } from "./db/schema";

const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = "sp_session";
const SESSION_DAYS = 30;
const MIN_PASSWORD_LENGTH = 10;

export function hasUser(): boolean {
  return getDb().select({ id: users.id }).from(users).limit(1).all().length > 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

export function validateNewPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** Create a session and return the raw token for the cookie. Only its hash is stored. */
export function createSession(): { token: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const db = getDb();
  db.delete(sessions).where(lt(sessions.expiresAt, new Date())).run();
  db.insert(sessions).values({ tokenHash: sha256(token), expiresAt }).run();
  return { token, expiresAt };
}

export function deleteSession(token: string): void {
  getDb().delete(sessions).where(eq(sessions.tokenHash, sha256(token))).run();
}

export function isValidSession(token: string | undefined): boolean {
  if (!token) return false;
  const row = getDb()
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, sha256(token)))
    .get();
  return !!row && row.expiresAt.getTime() > Date.now();
}

/** For route handlers and server components: is the current request authenticated? */
export async function currentRequestIsAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  return isValidSession(jar.get(SESSION_COOKIE)?.value);
}

// Simple in-memory throttle on failed logins (single-process app).
const failures: number[] = [];
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

export function loginIsThrottled(): boolean {
  const cutoff = Date.now() - WINDOW_MS;
  while (failures.length && failures[0] < cutoff) failures.shift();
  return failures.length >= MAX_FAILURES;
}

export function recordLoginFailure(): void {
  failures.push(Date.now());
}

export function clearLoginFailures(): void {
  failures.length = 0;
}
