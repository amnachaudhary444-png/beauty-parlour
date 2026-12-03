import type { NextRequest } from "next/server";
import twilio from "twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { readTwilioWebhook, twimlResponse, VoiceResponse } from "@/lib/twilio/webhook";
import { setupIncomingCall } from "@/lib/twilio/call";
import { gatherAttrs, sayAttrs } from "@/lib/twilio/twiml";
import { errorMessage } from "@/lib/utils";

export const maxDuration = 30;

/** Twilio "A call comes in" webhook for the salon's number. */
export async function POST(req: NextRequest) {
  if (!env.twilioConfigured()) return new Response("Twilio not configured", { status: 503 });
  const hook = await readTwilioWebhook(req);
  if (!hook.ok) return new Response("Invalid signature", { status: 403 });
  const p = hook.params;
  const vr = new VoiceResponse();

  const wss = env.voiceServerWssUrl();
  // Media Streams needs the voice server plus its STT/TTS providers; otherwise fall back to Gather.
  const transport =
    env.twilioVoiceMode() === "media_stream" && wss && env.deepgramApiKey() && env.elevenLabsApiKey() ? "media_stream" : "gather";
  try {
    const setup = await setupIncomingCall(createAdminClient(), {
      callSid: p.CallSid!, from: p.From ?? null, to: p.To!, transport,
    });
    if (!setup.ok) {
      vr.say(setup.reason === "unknown_number"
        ? "Sorry, this number is not set up to take bookings yet. Goodbye."
        : "Sorry, our booking assistant is not available right now. Please call back later. Goodbye.");
      vr.hangup();
      return twimlResponse(vr.toString());
    }

    if (setup.recordingEnabled) {
      // Best-effort; recording URL arrives on /api/twilio/recording.
      const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = env.twilio();
      twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).calls(p.CallSid!).recordings
        .create({ recordingStatusCallback: `${env.appUrl()}/api/twilio/recording`, recordingStatusCallbackMethod: "POST" })
        .catch((e) => console.warn("[twilio] could not start recording:", errorMessage(e)));
    }

    // Consent / AI disclosure is always played before the assistant speaks.
    vr.say(sayAttrs(setup.voiceLanguage), setup.consent);

    if (transport === "media_stream") {
      const stream = vr.connect().stream({ url: wss! });
      stream.parameter({ name: "token", value: setup.token });
    } else {
      const action = `${env.appUrl()}/api/twilio/gather?t=${encodeURIComponent(setup.token)}`;
      vr.gather(gatherAttrs(setup.voiceLanguage, action)).say(sayAttrs(setup.voiceLanguage), setup.welcome);
    }
    return twimlResponse(vr.toString());
  } catch (e) {
    console.error("[twilio/voice]", errorMessage(e));
    const err = new VoiceResponse();
    err.say("Sorry, we are having technical difficulties. Please call back later. Goodbye.");
    err.hangup();
    return twimlResponse(err.toString());
  }
}
