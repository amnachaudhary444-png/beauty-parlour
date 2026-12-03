import { NextResponse, type NextRequest } from "next/server";
import { getSalonContext } from "@/lib/auth";
import { completeGoogleConnection } from "@/lib/google/calendar";
import { verifyToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { errorMessage } from "@/lib/utils";

const back = (status: "connected" | "error", reason?: string) =>
  NextResponse.redirect(`${env.appUrl()}/integrations?google=${status}${reason ? `&reason=${encodeURIComponent(reason)}` : ""}`);

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  if (url.searchParams.get("error")) return back("error", `Google returned: ${url.searchParams.get("error")}`);
  const code = url.searchParams.get("code");
  const state = verifyToken<{ sid: string; uid: string; p: string }>(url.searchParams.get("state"));
  if (!code || !state || state.p !== "google") return back("error", "The connection request expired or was invalid. Please try again.");

  // The user finishing the flow must be the same signed-in manager who started it.
  const ctx = await getSalonContext();
  if (!ctx || ctx.userId !== state.uid || ctx.salon?.id !== state.sid || !ctx.canManage) {
    return back("error", "Please sign in with the account that started the connection.");
  }
  try {
    await completeGoogleConnection(state.sid, code, state.uid);
    return back("connected");
  } catch (e) {
    return back("error", errorMessage(e));
  }
}
