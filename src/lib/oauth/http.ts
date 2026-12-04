import { NeedsReconnectError, PlatformError } from "../platforms/types";

/**
 * Fetch JSON from a provider. 401 and OAuth "invalid_grant" responses mean the
 * stored credential is no longer valid, so the user must reconnect.
 */
export async function providerJson<T>(label: string, input: string | URL, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  const text = await res.text();
  if (res.status === 401 || text.includes("invalid_grant")) {
    throw new NeedsReconnectError(`${label} rejected the saved sign-in. Reconnect this account.`);
  }
  if (!res.ok) {
    throw new PlatformError(`${label} returned HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return JSON.parse(text) as T;
}

export function formBody(fields: Record<string, string | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined) p.set(k, v);
  return p.toString();
}
