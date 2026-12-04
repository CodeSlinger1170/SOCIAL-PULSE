import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { currentRequestIsAuthenticated } from "@/lib/auth";
import { config } from "@/lib/config";
import { createState } from "@/lib/oauth/core";
import { providerForPlatform } from "@/lib/oauth";
import { PLATFORM_INFO, PLATFORM_IDS } from "@/lib/platforms";
import type { PlatformId } from "@/lib/platforms";

type Ctx = { params: Promise<{ platform: string }> };

/** Browser navigation target: starts an OAuth connect for one platform. */
export async function GET(_req: Request, { params }: Ctx) {
  const { platform } = await params;
  if (!(await currentRequestIsAuthenticated())) redirect("/login");
  if (!(PLATFORM_IDS as readonly string[]).includes(platform) || PLATFORM_INFO[platform as PlatformId].auth !== "oauth") {
    return fail("That platform does not use sign-in.");
  }
  const provider = providerForPlatform(platform);
  if (!provider?.isConfigured()) {
    return fail(`${PLATFORM_INFO[platform as PlatformId].name} is not configured. ${PLATFORM_INFO[platform as PlatformId].setupHint}`);
  }

  const { state, challenge } = createState(platform);
  const url = provider.authorizeUrl({
    state,
    challenge,
    redirectUri: `${config.appBaseUrl}/api/oauth/callback`,
  });
  return NextResponse.redirect(url);
}

function fail(message: string) {
  const url = new URL("/", config.appBaseUrl);
  url.searchParams.set("oauth_error", message);
  return NextResponse.redirect(url);
}
