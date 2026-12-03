import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthorizationError, requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { startConversation } from "@/lib/ai/agent";
import { issueChatToken } from "@/lib/chat-session";
import { errorMessage } from "@/lib/utils";

const body = z.object({ channel: z.enum(["chat", "voice"]).default("chat"), dryRun: z.boolean().default(true) });

/** Admin-only: start a test conversation (works for inactive assistants; dry-run by default). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireManager();
    const { id } = await params;
    const { channel, dryRun } = body.parse(await req.json().catch(() => ({})));
    const db = createAdminClient();
    const { data: assistant } = await db.from("assistants").select("id").eq("id", id).eq("salon_id", ctx.salon.id).maybeSingle();
    if (!assistant) return NextResponse.json({ error: "Assistant not found" }, { status: 404 });
    const { conversationId, welcomeMessage } = await startConversation(db, {
      salonId: ctx.salon.id, assistantId: id, channel, isTest: true, dryRun, metadata: { startedBy: ctx.userId },
    });
    return NextResponse.json({
      conversationId, welcomeMessage,
      token: issueChatToken({ cid: conversationId, sid: ctx.salon.id, aid: id, ch: channel }),
    });
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e) }, { status: e instanceof AuthorizationError ? 403 : 500 });
  }
}
