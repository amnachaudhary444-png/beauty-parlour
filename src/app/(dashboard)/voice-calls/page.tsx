import Link from "next/link";
import { CheckCircle2, Clock, PhoneCall, PhoneIncoming, PhoneMissed, CalendarCheck, CalendarX2, ShieldCheck } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookingOutcomeBadge, StatCard } from "@/components/status";
import { formatDateTime } from "@/lib/time";
import { formatDuration } from "@/lib/utils";
import type { VoiceCall } from "@/lib/types";

export const metadata = { title: "Voice Calls" };
const MISSED = new Set(["no-answer", "busy", "failed", "canceled"]);

export default async function VoiceCallsPage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const [{ data }, { data: settings }] = await Promise.all([
    supabase.from("voice_calls").select("*").eq("salon_id", ctx.salon.id).order("started_at", { ascending: false }).limit(500),
    supabase.from("salon_settings").select("twilio_phone_number, call_recording_enabled, call_consent_message").eq("salon_id", ctx.salon.id).single(),
  ]);
  const calls = (data ?? []) as VoiceCall[];
  const answered = calls.filter((c) => c.answered_at || c.status === "completed" || c.status === "in-progress");
  const missed = calls.filter((c) => MISSED.has(c.status));
  const durations = calls.map((c) => c.duration_seconds ?? 0).filter((d) => d > 0);
  const avg = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

  return (
    <>
      <PageHeader title="Voice Calls" description="Phone calls answered by your AI receptionist via Twilio." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total calls" value={calls.length} icon={<PhoneCall />} />
        <StatCard label="Incoming calls" value={calls.filter((c) => c.direction === "inbound").length} icon={<PhoneIncoming />} tone="indigo" />
        <StatCard label="Answered" value={answered.length} icon={<CheckCircle2 />} tone="emerald" />
        <StatCard label="Missed" value={missed.length} icon={<PhoneMissed />} tone="rose" />
        <StatCard label="Average duration" value={formatDuration(avg)} icon={<Clock />} tone="sky" />
        <StatCard label="Bookings through calls" value={calls.filter((c) => c.booking_result === "booked").length} icon={<CalendarCheck />} tone="emerald" />
        <StatCard label="Failed bookings" value={calls.filter((c) => c.booking_result === "failed").length} icon={<CalendarX2 />} tone="amber" />
        <Card className="justify-center gap-1 px-5 py-4 text-sm">
          <p className="text-muted-foreground">Phone line</p>
          <p className="font-semibold">{settings?.twilio_phone_number ?? "Not configured"}</p>
          <p className="text-xs text-muted-foreground">{env.twilioConfigured() ? `Twilio credentials present · mode: ${env.twilioVoiceMode().replace("_", " ")}` : "Twilio credentials missing"}</p>
        </Card>
      </div>
      <Card className="border-emerald-200 bg-emerald-50/50">
        <CardContent className="flex items-start gap-3 text-sm">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-medium text-emerald-900">Consent & privacy</p>
            <p className="text-emerald-900/80">Every call starts with your disclosure: “{settings?.call_consent_message}”. Audio is processed in real time for transcription only; call recording is {settings?.call_recording_enabled ? "enabled" : "disabled"}. Configure this in <Link href="/settings" className="underline">Settings</Link>. Check local laws on call recording and transcription consent.</p>
          </div>
        </CardContent>
      </Card>
      <Card className="gap-0 py-0">
        <CardHeader className="py-4"><CardTitle>Call history</CardTitle></CardHeader>
        {calls.length === 0 ? <div className="p-6"><EmptyState icon={<PhoneCall />} title="No calls yet" description="Point your Twilio number's voice webhook at /api/twilio/voice (see Integrations)." /></div> : (
          <Table>
            <TableHeader><TableRow><TableHead>Caller</TableHead><TableHead>Date</TableHead><TableHead>Duration</TableHead><TableHead>Status</TableHead><TableHead>Transport</TableHead><TableHead>Booking result</TableHead><TableHead>Transcript</TableHead></TableRow></TableHeader>
            <TableBody>
              {calls.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.from_number ?? "Unknown"}</TableCell>
                  <TableCell>{formatDateTime(c.started_at, ctx.salon.timezone)}</TableCell>
                  <TableCell>{formatDuration(c.duration_seconds)}</TableCell>
                  <TableCell><Badge variant={MISSED.has(c.status) ? "danger" : c.status === "completed" ? "success" : "info"} className="capitalize">{c.status}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.transport === "media_stream" ? "Media Streams" : "Gather"}</TableCell>
                  <TableCell><BookingOutcomeBadge outcome={c.booking_result} /></TableCell>
                  <TableCell>{c.conversation_id ? <Link href={`/conversations/${c.conversation_id}`} className="text-primary">View</Link> : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
