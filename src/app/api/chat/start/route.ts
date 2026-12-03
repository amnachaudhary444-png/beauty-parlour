import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { startConversation } from "@/lib/ai/agent";
import { issueChatToken } from "@/lib/chat-session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { errorMessage } from "@/lib/utils";

const body = z.object({ assistantId: z.uuid(), channel: z.enum(["chat", "voice"]).default("chat") });

/** Public: a website visitor starts a conversation with an active assistant. */
export async function POST(req: NextRequest) {
  if (!rateLimit(`start:${clientIp(req.headers)}`, 20, 60 * 60_000)) {
    return NextResponse.json({ error: "Too many conversations started. Please try again later." }, { status: 429 });
  }
  try {
    const { assistantId, channel } = body.parse(await req.json());
    const db = createAdminClient();
    const { data: assistant } = await db.from("assistants").select("id, salon_id").eq("id", assistantId).maybeSingle();
    if (!assistant) return NextResponse.json({ error: "Assistant not found" }, { status: 404 });
    const { conversationId, welcomeMessage } = await startConversation(db, {
      salonId: assistant.salon_id,
      assistantId,
      channel,
      metadata: { userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null },
    });
    return NextResponse.json({
      conversationId,
      welcomeMessage,
      token: issueChatToken({ cid: conversationId, sid: assistant.salon_id, aid: assistantId, ch: channel }),
    });
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e) }, { status: e instanceof z.ZodError ? 400 : 403 });
  }
}
