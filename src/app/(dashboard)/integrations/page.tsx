import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { getGoogleStatus } from "@/lib/google/calendar";
import { notificationChannelStatus } from "@/lib/notifications";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import { IntegrationsView, type EnvIntegration } from "./integrations-view";

export const metadata = { title: "Integrations" };

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ google?: string; reason?: string }> }) {
  const ctx = await requireSalonContext();
  const sp = await searchParams;
  const supabase = await createClient();
  const [google, { data: settings }] = await Promise.all([
    getGoogleStatus(ctx.salon.id),
    supabase.from("salon_settings").select("twilio_phone_number, require_calendar_sync").eq("salon_id", ctx.salon.id).single(),
  ]);
  const channels = notificationChannelStatus();
  const appUrl = env.appUrl();
  const mode = env.twilioVoiceMode();

  const items: EnvIntegration[] = [
    {
      key: "anthropic", name: "Anthropic Claude", description: "Conversation intelligence and tool use for every assistant.",
      configured: env.anthropicConfigured(), vars: ["ANTHROPIC_API_KEY"],
    },
    {
      key: "twilio", name: "Twilio Voice", description: "Real inbound phone calls answered by your assistant.",
      configured: env.twilioConfigured() && (mode === "gather" || Boolean(env.voiceServerWssUrl())),
      vars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VOICE_MODE", ...(mode === "media_stream" ? ["VOICE_SERVER_WSS_URL"] : [])],
      details: [
        ["Voice webhook (POST)", `${appUrl}/api/twilio/voice`],
        ["Status callback (POST)", `${appUrl}/api/twilio/status`],
        ["Mode", mode === "media_stream" ? "Media Streams (Deepgram STT + ElevenLabs TTS via voice server)" : "Gather (Twilio speech recognition + Twilio TTS)"],
        ["Salon number", settings?.twilio_phone_number ?? "Not set — add it in Settings"],
        ...(mode === "media_stream" ? [["Voice server", env.voiceServerWssUrl() ?? "VOICE_SERVER_WSS_URL not set"] as [string, string]] : []),
      ],
      testable: "twilio",
    },
    {
      key: "deepgram", name: "Deepgram", description: "Streaming speech-to-text for phone calls in Media Streams mode.",
      configured: Boolean(env.deepgramApiKey()), vars: ["DEEPGRAM_API_KEY"], optional: mode === "gather",
    },
    {
      key: "elevenlabs", name: "ElevenLabs", description: "Natural voices for browser and phone conversations.",
      configured: Boolean(env.elevenLabsApiKey()), vars: ["ELEVENLABS_API_KEY", "ELEVENLABS_DEFAULT_VOICE_ID"], optional: true,
    },
    ...channels.map<EnvIntegration>((c) => ({
      key: c.channel,
      name: c.channel === "email" ? "Email (Resend)" : c.channel === "sms" ? "SMS (Twilio)" : "WhatsApp (Twilio)",
      description: c.channel === "email" ? "Booking confirmations, reminders, reschedules and cancellations." : `Appointment messages over ${c.channel === "sms" ? "SMS" : "WhatsApp"}.`,
      configured: c.configured,
      vars: c.channel === "email" ? ["RESEND_API_KEY", "EMAIL_FROM"] : ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", c.channel === "sms" ? "TWILIO_SMS_FROM" : "TWILIO_WHATSAPP_FROM"],
      optional: c.channel !== "email",
      testable: c.channel === "email" ? "email" : undefined,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Integrations" description="Connect the services your assistant needs. Status reflects real connection checks — nothing is shown as connected unless it is." />
      <ReadOnlyNotice canManage={ctx.canManage} />
      <IntegrationsView
        google={google}
        googleRedirectUri={env.googleRedirectUri()}
        requireCalendarSync={settings?.require_calendar_sync ?? true}
        flash={sp.google ? { status: sp.google, reason: sp.reason } : null}
        items={items}
        canManage={ctx.canManage}
      />
    </div>
  );
}
