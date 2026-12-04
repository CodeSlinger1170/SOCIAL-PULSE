import { and, eq } from "drizzle-orm";
import { getDb } from "../db";
import { socialAccounts } from "../db/schema";
import { syncAccount } from "../sync";
import { serializeTokens } from "./core";
import type { ConnectableAccount } from "./types";

/**
 * Create or update an account from a completed OAuth connect.
 * Matches an existing account by platform and external ID, so reconnecting
 * refreshes its credentials instead of creating a duplicate.
 */
export async function saveConnectedAccount(candidate: ConnectableAccount): Promise<number> {
  const db = getDb();
  const values = {
    handle: candidate.handle,
    profileUrl: candidate.profileUrl,
    externalId: candidate.externalId,
    authMode: "oauth" as const,
    credentialsCiphertext: serializeTokens(candidate.tokens),
    status: "connected",
    lastError: null,
  };

  const existing = db
    .select({ id: socialAccounts.id })
    .from(socialAccounts)
    .where(and(eq(socialAccounts.platform, candidate.platform), eq(socialAccounts.externalId, candidate.externalId)))
    .get();

  let id: number;
  if (existing) {
    db.update(socialAccounts).set(values).where(eq(socialAccounts.id, existing.id)).run();
    id = existing.id;
  } else {
    id = db
      .insert(socialAccounts)
      .values({ platform: candidate.platform, ...values })
      .returning({ id: socialAccounts.id })
      .get().id;
  }
  await syncAccount(id);
  return id;
}
