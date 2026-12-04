import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { currentRequestIsAuthenticated } from "@/lib/auth";
import { config } from "@/lib/config";
import { consumeState } from "@/lib/oauth/core";
import { saveConnectedAccount } from "@/lib/oauth/connect";
import { providerForPlatform } from "@/lib/oauth";

/** Single redirect URI for every OAuth provider. The platform comes from the stored state. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (!(await currentRequestIsAuthenticated())) redirect("/login");

  const providerError = params.get("error_description") ?? params.get("error");
  if (providerError) return fail(`Sign-in was not completed: ${providerError}`);

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return fail("Sign-in response was incomplete. Try again.");

  const saved = consumeState(state);
  if (!saved) return fail("This sign-in link expired or was already used. Try again.");

  const provider = providerForPlatform(saved.platform);
  if (!provider) return fail("Unknown sign-in provider.");

  try {
    const candidates = await provider.exchangeCode({
      code,
      verifier: saved.verifier,
      redirectUri: `${config.appBaseUrl}/api/oauth/callback`,
    });
    const match = candidates.find((c) => c.platform === saved.platform);
    if (!match) {
      return fail(`No ${saved.platform} account was found for this sign-in. Check that you own it and approved access.`);
    }
    await saveConnectedAccount(match);
    return ok(saved.platform);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Sign-in failed.");
  }
}

function ok(platform: string) {
  const url = new URL("/", config.appBaseUrl);
  url.searchParams.set("connected", platform);
  return NextResponse.redirect(url);
}

function fail(message: string) {
  const url = new URL("/", config.appBaseUrl);
  url.searchParams.set("oauth_error", message);
  return NextResponse.redirect(url);
}
