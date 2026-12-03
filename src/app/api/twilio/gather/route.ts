import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { runAssistantTurn } from "@/lib/ai/agent";
import { readTwilioWebhook, twimlResponse, VoiceResponse } from "@/lib/twilio/webhook";
import { readCallToken } from "@/lib/twilio/call";
import { gatherAttrs, sayAttrs } from "@/lib/twilio/twiml";
import { errorMessage } from "@/lib/utils";

export const maxDuration = 60;

/** Gather-mode turn: Twilio posts the caller's recognised speech; we reply with TwiML speech. */
export async function POST(req: NextRequest) {
  if (!env.twilioConfigured()) return new Response("Twilio not configured", { status: 503 });
  const hook = await readTwilioWebhook(req);
  if (!hook.ok) return new Response("Invalid signature", { status: 403 });
  const token = req.nextUrl.searchParams.get("t");
  const session = readCallToken(token);
  const vr = new VoiceResponse();
  if (!session || session.call !== hook.params.CallSid) {
    vr.say("Sorry, this call session has expired. Goodbye.");
    vr.hangup();
    return twimlResponse(vr.toString());
  }
  const db = createAdminClient();
  const { data: conf } = await db
    .from("conversations")
    .select("assistant_id, assistants(assistant_configurations(voice_language))")
    .eq("id", session.cid)
    .single();
  const lang = (conf as unknown as { assistants: { assistant_configurations: { voice_language: string } | null } | null } | null)
    ?.assistants?.assistant_configurations?.voice_language ?? "en-US";
  const silence = Number(req.nextUrl.searchParams.get("s") ?? "0");
  const speech = (hook.params.SpeechResult ?? "").trim();
  const next = (s: number) => `${env.appUrl()}/api/twilio/gather?t=${encodeURIComponent(token!)}&s=${s}`;

  if (!speech) {
    if (silence >= 2) {
      vr.say(sayAttrs(lang), "I didn't hear anything, so I'll end the call now. Please call again anytime. Goodbye.");
      vr.hangup();
    } else {
      vr.gather(gatherAttrs(lang, next(silence + 1))).say(sayAttrs(lang), "Are you still there? How can I help you?");
    }
    return twimlResponse(vr.toString());
  }

  try {
    const result = await runAssistantTurn(db, session.cid, speech);
    vr.gather(gatherAttrs(lang, next(0))).say(sayAttrs(lang), result.reply);
  } catch (e) {
    console.error("[twilio/gather]", errorMessage(e));
    vr.say(sayAttrs(lang), "Sorry, I'm having a technical problem. Please call back in a few minutes. Goodbye.");
    vr.hangup();
  }
  return twimlResponse(vr.toString());
}
