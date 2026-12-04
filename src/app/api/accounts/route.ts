import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { error, json, readJson, requireAuth } from "@/lib/api";
import { getDb } from "@/lib/db";
import { socialAccounts } from "@/lib/db/schema";
import { getDashboard, type WindowHours } from "@/lib/dashboard";
import { authFor, defaultsToScrape, getAdapter, getScrapeAdapter, PLATFORM_IDS, PlatformError, PLATFORM_INFO } from "@/lib/platforms";
import { syncAccount } from "@/lib/sync";

export async function GET(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  const w = Number(new URL(req.url).searchParams.get("window") ?? 24);
  const windowHours: WindowHours = w === 48 ? 48 : 24;
  return json(getDashboard(windowHours));
}

const AddBody = z.object({
  platform: z.enum(PLATFORM_IDS),
  handle: z.string().min(1).max(200),
  /** 'scrape' reads the public profile page instead of the default method for the platform. */
  mode: z.enum(["default", "scrape"]).optional(),
});

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  const parsed = AddBody.safeParse(await readJson(req));
  if (!parsed.success) return error("Choose a platform and enter a handle.");

  const scrape = parsed.data.mode === "scrape" || defaultsToScrape(parsed.data.platform);
  if (!scrape && authFor(parsed.data.platform) === "oauth") {
    return error("Connect this account with sign-in instead.", 400);
  }
  let adapter;
  let resolved;
  try {
    if (scrape) {
      const scraper = getScrapeAdapter(parsed.data.platform);
      if (!scraper) return error(`${PLATFORM_INFO[parsed.data.platform].name} cannot be tracked from its public page.`, 400);
      adapter = scraper;
    } else {
      adapter = getAdapter(parsed.data.platform);
    }
    resolved = await adapter.resolve(parsed.data.handle);
  } catch (err) {
    return error(err instanceof PlatformError ? err.message : "Could not validate that handle.", 422);
  }

  const db = getDb();
  const duplicate = db
    .select({ id: socialAccounts.id })
    .from(socialAccounts)
    .where(and(eq(socialAccounts.platform, parsed.data.platform), eq(socialAccounts.handle, resolved.handle)))
    .get();
  if (duplicate) return error("That account is already on your dashboard.", 409);

  // New accounts go to the end of the dashboard order.
  const last = db.select({ m: max(socialAccounts.position) }).from(socialAccounts).get();
  const inserted = db
    .insert(socialAccounts)
    .values({
      platform: parsed.data.platform,
      handle: resolved.handle,
      profileUrl: resolved.profileUrl,
      externalId: resolved.externalId,
      authMode: adapter.authMode,
      status: adapter.authMode === "manual" ? "manual" : "public",
      position: (last?.m ?? -1) + 1,
    })
    .returning({ id: socialAccounts.id })
    .get();

  // Take the first reading right away so the card is not empty.
  const first = await syncAccount(inserted.id);
  return json({ id: inserted.id, initialSync: first }, 201);
}
