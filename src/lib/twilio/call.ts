import type { SupabaseClient } from "@supabase/supabase-js";
import { startConversation, endConversation } from "@/lib/ai/agent";
import { signToken, verifyToken } from "@/lib/crypto";
import { normalizePhone } from "@/lib/utils";

export interface CallSession {
  cid: string; // conversation id
  sid: string; // salon id
  vcid: string; // voice_calls id
  call: string; // Twilio CallSid
  p: "call";
}

export function issueCallToken(s: Omit<CallSession, "p">): string {
  return signToken({ ...s, p: "call" }, 3 * 60 * 60);
}
export function readCallToken(token: string | null | undefined): CallSession | null {
  const t = verifyToken<CallSession & Record<string, unknown>>(token);
  return t && t.p === "call" ? t : null;
}

export interface IncomingCallSetup {
  ok: true;
  token: string;
  salonId: string;
  assistantName: string;
  welcome: string;
  consent: string;
  voiceLanguage: string;
  recordingEnabled: boolean;
}

/**
 * Resolves the salon from the dialled number, creates (idempotently, keyed by
 * CallSid) the voice_calls row and its phone conversation.
 */
export async function setupIncomingCall(
  db: SupabaseClient,
  p: { callSid: string; from: string | null; to: string; transport: "media_stream" | "gather" },
): Promise<IncomingCallSetup | { ok: false; reason: "unknown_number" | "no_assistant" }> {
  const { data: settings } = await db
    .from("salon_settings")
    .select("salon_id, default_phone_assistant_id, call_consent_message, call_recording_enabled")
    .eq("twilio_phone_number", p.to)
    .maybeSingle();
  if (!settings) return { ok: false, reason: "unknown_number" };

  let q = db.from("assistants").select("id, name, welcome_message, assistant_configurations(voice_language)")
    .eq("salon_id", settings.salon_id).eq("is_active", true).eq("phone_enabled", true);
  if (settings.default_phone_assistant_id) q = q.eq("id", settings.default_phone_assistant_id);
  const { data: assistants } = await q.order("created_at").limit(1);
  const assistant = assistants?.[0] as unknown as {
    id: string; name: string; welcome_message: string; assistant_configurations: { voice_language: string } | null;
  } | undefined;
  if (!assistant) return { ok: false, reason: "no_assistant" };

  const consent = settings.call_recording_enabled && !/record/i.test(settings.call_consent_message)
    ? `${settings.call_consent_message} This call may be recorded.`
    : settings.call_consent_message;

  // Twilio may retry the webhook: reuse the existing call if we already created it.
  const { data: existing } = await db.from("voice_calls").select("id, conversation_id").eq("call_sid", p.callSid).maybeSingle();
  let conversationId = existing?.conversation_id as string | undefined;
  let voiceCallId = existing?.id as string | undefined;
  if (!existing) {
    const phone = p.from ? normalizePhone(p.from) : null;
    const conv = await startConversation(db, {
      salonId: settings.salon_id, assistantId: assistant.id, channel: "phone",
      metadata: { callSid: p.callSid, from: p.from, to: p.to },
    });
    conversationId = conv.conversationId;
    if (phone) await db.from("conversations").update({ customer_phone: phone }).eq("id", conversationId);
    const { data: vc, error } = await db.from("voice_calls").insert({
      salon_id: settings.salon_id, assistant_id: assistant.id, conversation_id: conversationId,
      call_sid: p.callSid, from_number: p.from, to_number: p.to, status: "in-progress",
      transport: p.transport, answered_at: new Date().toISOString(), consent_notice_played: true,
    }).select("id").single();
    if (error) throw new Error(`Could not record call: ${error.message}`);
    voiceCallId = vc.id as string;
  }
  return {
    ok: true,
    token: issueCallToken({ cid: conversationId!, sid: settings.salon_id, vcid: voiceCallId!, call: p.callSid }),
    salonId: settings.salon_id,
    assistantName: assistant.name,
    welcome: assistant.welcome_message,
    consent,
    voiceLanguage: assistant.assistant_configurations?.voice_language ?? "en-US",
    recordingEnabled: settings.call_recording_enabled,
  };
}

const TERMINAL = new Set(["completed", "busy", "no-answer", "failed", "canceled"]);

/** Applies a Twilio status callback; on a terminal status closes the conversation and copies the booking result. */
export async function applyCallStatus(db: SupabaseClient, callSid: string, status: string, durationSeconds: number | null) {
  const { data: call } = await db.from("voice_calls").select("id, conversation_id, status").eq("call_sid", callSid).maybeSingle();
  if (!call) return;
  const patch: Record<string, unknown> = { status };
  if (TERMINAL.has(status)) {
    patch.ended_at = new Date().toISOString();
    if (durationSeconds != null) patch.duration_seconds = durationSeconds;
    if (call.conversation_id) {
      const { data: conv } = await db.from("conversations").select("booking_status").eq("id", call.conversation_id).single();
      if (conv) patch.booking_result = conv.booking_status;
      await endConversation(db, call.conversation_id, { status: status === "completed" ? "completed" : "abandoned" });
    }
  }
  await db.from("voice_calls").update(patch).eq("id", call.id);
}
