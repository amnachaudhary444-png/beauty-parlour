import { NextResponse } from "next/server";
import { AuthorizationError, requireManager } from "@/lib/auth";
import { buildGoogleAuthUrl } from "@/lib/google/calendar";
import { signToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { errorMessage } from "@/lib/utils";

/** Starts Google OAuth. The signed, short-lived state binds the callback to this salon and user. */
export async function GET() {
  try {
    const ctx = await requireManager();
    if (!env.googleConfigured()) {
      return NextResponse.redirect(`${env.appUrl()}/integrations?google=error&reason=${encodeURIComponent("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set.")}`);
    }
    const state = signToken({ sid: ctx.salon.id, uid: ctx.userId, p: "google" }, 10 * 60);
    return NextResponse.redirect(buildGoogleAuthUrl(state));
  } catch (e) {
    if (e instanceof AuthorizationError) return NextResponse.json({ error: e.message }, { status: 403 });
    return NextResponse.redirect(`${env.appUrl()}/integrations?google=error&reason=${encodeURIComponent(errorMessage(e))}`);
  }
}
