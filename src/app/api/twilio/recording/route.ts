import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { readTwilioWebhook } from "@/lib/twilio/webhook";

/** Recording status callback: stores the Twilio recording URL (access requires Twilio credentials). */
export async function POST(req: NextRequest) {
  if (!env.twilioConfigured()) return new Response("Twilio not configured", { status: 503 });
  const hook = await readTwilioWebhook(req);
  if (!hook.ok) return new Response("Invalid signature", { status: 403 });
  const { CallSid, RecordingUrl, RecordingStatus } = hook.params;
  if (CallSid && RecordingUrl && RecordingStatus === "completed") {
    await createAdminClient().from("voice_calls").update({ recording_url: RecordingUrl }).eq("call_sid", CallSid);
  }
  return new Response(null, { status: 204 });
}
