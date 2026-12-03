import { notFound } from "next/navigation";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { Assistant, AssistantConfiguration, Conversation, KnowledgeEntry } from "@/lib/types";
import { localDateString } from "@/lib/time";
import { AssistantEditor, type AssistantAnalytics } from "./assistant-editor";

export const metadata = { title: "Assistant" };

export default async function AssistantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ data: assistant }, { data: config }, { data: recent }, { data: window30 }, { data: kb }] = await Promise.all([
    supabase.from("assistants").select("*").eq("id", id).maybeSingle(),
    supabase.from("assistant_configurations").select("*").eq("assistant_id", id).maybeSingle(),
    supabase
      .from("conversations")
      .select("id, channel, status, booking_status, is_test, dry_run, customer_name, customer_phone, started_at, duration_seconds, satisfaction_rating")
      .eq("assistant_id", id)
      .order("started_at", { ascending: false })
      .limit(50),
    supabase
      .from("conversations")
      .select("channel, booking_status, started_at, duration_seconds, satisfaction_rating")
      .eq("assistant_id", id)
      .eq("is_test", false)
      .gte("started_at", since)
      .limit(5000),
    supabase.from("knowledge_base").select("id, category, title, is_active").order("category"),
  ]);
  if (!assistant || !config) notFound();

  const rows = window30 ?? [];
  const tz = ctx.salon.timezone;
  const days: { label: string; value: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = localDateString(new Date(Date.now() - i * 86400_000), tz);
    days.push({ label: d.slice(5), value: rows.filter((r) => localDateString(new Date(r.started_at), tz) === d).length });
  }
  const durations = rows.map((r) => r.duration_seconds).filter((x): x is number => typeof x === "number");
  const ratings = rows.map((r) => r.satisfaction_rating).filter((x): x is number => typeof x === "number");
  const analytics: AssistantAnalytics = {
    total: rows.length,
    booked: rows.filter((r) => r.booking_status === "booked").length,
    rescheduled: rows.filter((r) => r.booking_status === "rescheduled").length,
    cancelled: rows.filter((r) => r.booking_status === "cancelled").length,
    failed: rows.filter((r) => r.booking_status === "failed").length,
    avgDuration: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    avgRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
    byChannel: (["chat", "voice", "phone"] as const).map((c) => ({
      label: c[0]!.toUpperCase() + c.slice(1),
      total: rows.filter((r) => r.channel === c).length,
      booked: rows.filter((r) => r.channel === c && r.booking_status === "booked").length,
    })),
    daily: days,
  };

  return (
    <AssistantEditor
      assistant={assistant as Assistant}
      config={config as AssistantConfiguration}
      conversations={(recent ?? []) as Conversation[]}
      knowledge={(kb ?? []) as Pick<KnowledgeEntry, "id" | "category" | "title" | "is_active">[]}
      analytics={analytics}
      canManage={ctx.canManage}
      integrations={{
        anthropic: env.anthropicConfigured(),
        elevenlabs: Boolean(env.elevenLabsApiKey()),
        deepgram: Boolean(env.deepgramApiKey()),
        twilio: env.twilioConfigured(),
      }}
    />
  );
}
