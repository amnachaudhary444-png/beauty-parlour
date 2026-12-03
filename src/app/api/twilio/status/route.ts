import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { readTwilioWebhook } from "@/lib/twilio/webhook";
import { applyCallStatus } from "@/lib/twilio/call";

/** Twilio call status callback (configure on the number: "Call status changes"). */
export async function POST(req: NextRequest) {
  if (!env.twilioConfigured()) return new Response("Twilio not configured", { status: 503 });
  const hook = await readTwilioWebhook(req);
  if (!hook.ok) return new Response("Invalid signature", { status: 403 });
  const { CallSid, CallStatus, CallDuration } = hook.params;
  if (CallSid && CallStatus) {
    await applyCallStatus(createAdminClient(), CallSid, CallStatus, CallDuration ? Number(CallDuration) : null);
  }
  return new Response(null, { status: 204 });
}
