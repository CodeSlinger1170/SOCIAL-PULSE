import { NextResponse } from "next/server";
import { currentRequestIsAuthenticated } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Returns a 401 response if the request is not authenticated, otherwise null. */
export async function requireAuth(): Promise<NextResponse | null> {
  if (await currentRequestIsAuthenticated()) return null;
  return error("Not signed in.", 401);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
