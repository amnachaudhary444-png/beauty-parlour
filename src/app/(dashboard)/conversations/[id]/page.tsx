import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookingOutcomeBadge, SourceBadge } from "@/components/status";
import { Transcript } from "@/components/transcript";
import { formatDateTime } from "@/lib/time";
import { formatDuration } from "@/lib/utils";
import type { Conversation, Message } from "@/lib/types";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const supabase = await createClient();
  const { data } = await supabase
    .from("conversations")
    .select("id, channel, status, booking_status, is_test, dry_run, started_at, ended_at, duration_seconds, customer_name, customer_phone, customer_id, appointment_id, satisfaction_rating, assistant:assistants(id, name), appointment:appointments!conversations_appointment_id_fkey(booking_ref)")
    .eq("id", id)
    .eq("salon_id", ctx.salon.id)
    .maybeSingle();
  if (!data) notFound();
  const c = data as unknown as Conversation & { assistant: { id: string; name: string } | null; appointment: { booking_ref: string } | null };
  const [{ data: messages }, { data: call }] = await Promise.all([
    supabase.from("messages").select("*").eq("conversation_id", id).order("created_at"),
    supabase.from("voice_calls").select("call_sid, from_number, status, duration_seconds").eq("conversation_id", id).maybeSingle(),
  ]);

  const info: [string, React.ReactNode][] = [
    ["Channel", <SourceBadge key="c" source={c.channel} />],
    ["Assistant", c.assistant ? <Link key="a" href={`/assistants/${c.assistant.id}`} className="text-primary">{c.assistant.name}</Link> : "—"],
    ["Started", formatDateTime(c.started_at, tz)],
    ["Duration", formatDuration(c.duration_seconds)],
    ["Status", <Badge key="s" variant="secondary" className="capitalize">{c.status}</Badge>],
    ["Booking", <BookingOutcomeBadge key="b" outcome={c.booking_status} />],
    ["Customer", c.customer_id ? <Link key="cu" href={`/customers/${c.customer_id}`} className="text-primary">{c.customer_name}</Link> : (c.customer_name ?? "Unknown")],
    ["Phone", c.customer_phone ?? call?.from_number ?? "—"],
  ];
  if (c.appointment_id) info.push(["Appointment", <Link key="ap" href={`/appointments/${c.appointment_id}`} className="font-mono text-primary">{c.appointment?.booking_ref ?? "View"}</Link>]);
  if (c.satisfaction_rating) info.push(["Satisfaction", `${c.satisfaction_rating}/5`]);
  if (call) info.push(["Call SID", <span key="sid" className="font-mono text-xs break-all">{call.call_sid}</span>]);

  return (
    <>
      <Link href="/conversations" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Conversations</Link>
      <PageHeader title={c.customer_name ?? "Anonymous conversation"} description={c.is_test ? `Test session${c.dry_run ? " (dry run — nothing was booked)" : ""}` : undefined} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Transcript</CardTitle></CardHeader><CardContent className="rounded-xl bg-[#f7f7fb] py-4"><Transcript messages={(messages ?? []) as Message[]} timezone={tz} /></CardContent></Card>
        <Card className="h-fit"><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardContent>
          <dl className="space-y-3">{info.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-3 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
        </CardContent></Card>
      </div>
    </>
  );
}
