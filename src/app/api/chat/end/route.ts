import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { endConversation } from "@/lib/ai/agent";
import { readChatToken } from "@/lib/chat-session";

const body = z.object({ token: z.string(), rating: z.number().int().min(1).max(5).optional() });

export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const claims = readChatToken(parsed.data.token);
  if (!claims) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  const db = createAdminClient();
  await endConversation(db, claims.cid, { rating: parsed.data.rating ?? null });
  if (parsed.data.rating) {
    // Rating may arrive after the session already ended.
    await db.from("conversations").update({ satisfaction_rating: parsed.data.rating }).eq("id", claims.cid);
  }
  return NextResponse.json({ ok: true });
}
