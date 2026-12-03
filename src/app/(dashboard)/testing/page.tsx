import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { getGoogleStatus } from "@/lib/google/calendar";
import { notificationChannelStatus } from "@/lib/notifications";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/misc";
import { FlaskConical } from "lucide-react";
import { TestingLab, type Check } from "./testing-lab";

export const metadata = { title: "Testing Lab" };

export default async function TestingPage({ searchParams }: { searchParams: Promise<{ assistant?: string }> }) {
  const ctx = await requireSalonContext();
  if (!ctx.canManage) {
    return <EmptyState icon={<FlaskConical />} title="Testing Lab is for managers" description="Ask the salon owner or an admin for access." />;
  }
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: assistants }, { data: services }, { data: staff }, { data: settings }, google] = await Promise.all([
    supabase.from("assistants").select("id, name, language, is_active, phone_enabled, assistant_configurations(voice_language, tts_provider, speaking_speed)").order("created_at"),
    supabase.from("services").select("id, name, duration_minutes").eq("is_active", true).order("name"),
    supabase.from("staff").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("salon_settings").select("twilio_phone_number, default_phone_assistant_id, require_calendar_sync").eq("salon_id", ctx.salon.id).single(),
    getGoogleStatus(ctx.salon.id),
  ]);
  type Row = { id: string; name: string; language: string; is_active: boolean; phone_enabled: boolean; assistant_configurations: { voice_language: string; tts_provider: "browser" | "elevenlabs" | "twilio"; speaking_speed: number } | null };
  const list = (assistants ?? []) as unknown as Row[];
  if (!list.length) return <EmptyState icon={<FlaskConical />} title="No assistants" description="Create an AI assistant first." />;
  const selected = list.find((a) => a.id === sp.assistant) ?? list[0]!;
  const email = notificationChannelStatus().find((c) => c.channel === "email");
  const phoneAssistant = list.find((a) => a.id === settings?.default_phone_assistant_id) ?? list.find((a) => a.is_active && a.phone_enabled);
  const mode = env.twilioVoiceMode();

  const checks: Check[] = [
    { key: "db", label: "Database (Supabase)", state: "ok", detail: "Connected — you are reading live data." },
    { key: "ai", label: "Claude API key", state: env.anthropicConfigured() ? "ok" : "fail", detail: env.anthropicConfigured() ? "ANTHROPIC_API_KEY set. Send a test chat to verify it end-to-end." : "ANTHROPIC_API_KEY is missing — assistants cannot reply." },
    {
      key: "google", label: "Google Calendar",
      state: !google.configured ? "fail" : google.connected ? "ok" : google.status === "error" ? "fail" : settings?.require_calendar_sync ? "fail" : "warn",
      detail: !google.configured ? "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing." : google.connected ? `Connected as ${google.googleEmail ?? "unknown"} → ${google.calendarName ?? google.calendarId ?? "primary"}.` : google.lastError ?? (settings?.require_calendar_sync ? "Not connected and calendar sync is required: bookings will be refused." : "Not connected: bookings are stored in the app only."),
      action: google.connected ? "google" : undefined,
    },
    { key: "catalog", label: "Services & staff", state: services?.length && staff?.length ? "ok" : "fail", detail: `${services?.length ?? 0} active services, ${staff?.length ?? 0} active staff.` },
    { key: "email", label: "Email notifications", state: email?.configured ? "ok" : "warn", detail: email?.configured ? "Resend configured." : "RESEND_API_KEY / EMAIL_FROM missing — confirmations will be recorded as skipped.", action: email?.configured ? "email" : undefined },
    {
      key: "phone", label: "Phone calls (Twilio)",
      state: env.twilioConfigured() && settings?.twilio_phone_number && phoneAssistant ? "ok" : "warn",
      detail: !env.twilioConfigured() ? "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN missing." : !settings?.twilio_phone_number ? "No salon phone number set in Settings → Phone." : !phoneAssistant ? "No active assistant with phone calls enabled." : `${settings.twilio_phone_number} → ${phoneAssistant.name} (${mode === "media_stream" ? "media streams" : "gather"} mode).`,
      action: env.twilioConfigured() ? "twilio" : undefined,
    },
  ];
  if (mode === "media_stream") {
    const missing = [!env.voiceServerWssUrl() && "VOICE_SERVER_WSS_URL", !env.deepgramApiKey() && "DEEPGRAM_API_KEY", !env.elevenLabsApiKey() && "ELEVENLABS_API_KEY"].filter(Boolean);
    checks.push({ key: "stream", label: "Real-time voice server", state: missing.length ? "warn" : "ok", detail: missing.length ? `Missing ${missing.join(", ")} — calls fall back to Gather mode.` : `Calls stream to ${env.voiceServerWssUrl()}.` });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Testing Lab" description="Test conversations, voice, availability and tools safely before customers do." />
      <TestingLab
        assistants={list.map((a) => ({ id: a.id, name: a.name }))}
        selected={{
          id: selected.id,
          name: selected.name,
          voice: {
            language: selected.language === "ur" && (selected.assistant_configurations?.voice_language ?? "en").startsWith("en") ? "ur-PK" : selected.assistant_configurations?.voice_language ?? "en-US",
            ttsProvider: selected.assistant_configurations?.tts_provider ?? "browser",
            speed: selected.assistant_configurations?.speaking_speed ?? 1,
          },
        }}
        checks={checks}
        services={services ?? []}
        staff={staff ?? []}
      />
    </div>
  );
}
