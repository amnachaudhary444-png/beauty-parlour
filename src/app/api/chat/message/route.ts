import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { runAssistantTurn } from "@/lib/ai/agent";
import { readChatToken } from "@/lib/chat-session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { MissingConfigError } from "@/lib/env";
import { errorMessage } from "@/lib/utils";

export const maxDuration = 60;
const body = z.object({ token: z.string().min(10), message: z.string().trim().min(1).max(2000) });

export async function POST(req: NextRequest) {
  try {
    const { token, message } = body.parse(await req.json());
    const claims = readChatToken(token);
    if (!claims) return NextResponse.json({ error: "Session expired. Please start a new conversation." }, { status: 401 });
    if (!rateLimit(`msg:${claims.cid}`, 60, 60 * 60_000) || !rateLimit(`msgip:${clientIp(req.headers)}`, 120, 60 * 60_000)) {
      return NextResponse.json({ error: "Message limit reached. Please try again later." }, { status: 429 });
    }
    const result = await runAssistantTurn(createAdminClient(), claims.cid, message);
    return NextResponse.json({
      reply: result.reply,
      bookingEvents: result.bookingEvents,
      toolCalls: result.toolCalls.map((t) => ({ name: t.name, ok: (t.output as { ok?: boolean })?.ok !== false && !t.isError, input: t.input, output: t.output })),
      error: result.error ?? null,
    });
  } catch (e) {
    const status = e instanceof z.ZodError ? 400 : e instanceof MissingConfigError ? 503 : 500;
    return NextResponse.json({ error: errorMessage(e) }, { status });
  }
}
