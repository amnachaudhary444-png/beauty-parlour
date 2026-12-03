import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { readChatToken } from "@/lib/chat-session";
import { elevenLabsTts } from "@/lib/voice/tts";
import { rateLimit } from "@/lib/rate-limit";
import { errorMessage } from "@/lib/utils";

const body = z.object({ token: z.string(), text: z.string().min(1).max(1200) });

/** Server-side TTS for browser voice sessions whose assistant uses ElevenLabs. */
export async function POST(req: NextRequest) {
  try {
    const { token, text } = body.parse(await req.json());
    const claims = readChatToken(token);
    if (!claims) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    if (!rateLimit(`tts:${claims.cid}`, 120, 60 * 60_000)) return NextResponse.json({ error: "Limit reached" }, { status: 429 });
    const { data: cfg } = await createAdminClient()
      .from("assistant_configurations")
      .select("voice_id, speaking_speed, tts_provider")
      .eq("assistant_id", claims.aid)
      .single();
    if (cfg?.tts_provider !== "elevenlabs") return NextResponse.json({ error: "Assistant uses browser TTS" }, { status: 400 });
    const audio = await elevenLabsTts(text, { voiceId: cfg.voice_id, format: "mp3_44100_128", speed: Number(cfg.speaking_speed) });
    return new NextResponse(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e) }, { status: 502 });
  }
}
