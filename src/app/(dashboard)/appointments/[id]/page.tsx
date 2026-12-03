import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarCheck2, Mail, MessageSquare, Phone } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge, SourceBadge } from "@/components/status";
import { formatDateLong, formatDateTime, formatTime } from "@/lib/time";
import { formatMoney } from "@/lib/utils";
import type { AppointmentWithRelations, NotificationRow } from "@/lib/types";
import { AppointmentActions } from "./appointment-actions";

export const metadata = { title: "Appointment" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("*, customer:customers(id, full_name, phone, email), service:services(id, name, duration_minutes), staff:staff(id, full_name, color)")
    .eq("id", id)
    .eq("salon_id", ctx.salon.id)
    .maybeSingle();
  if (!data) notFound();
  const a = data as AppointmentWithRelations;

  const [{ data: logs }, { data: notes }, { data: services }, { data: staff }] = await Promise.all([
    supabase.from("booking_logs").select("id, action, success, actor, details, created_at").eq("appointment_id", id).order("created_at", { ascending: false }),
    supabase.from("notifications").select("*").eq("appointment_id", id).order("created_at", { ascending: false }),
    supabase.from("services").select("id, name, duration_minutes").eq("id", a.service_id),
    supabase.from("staff").select("id, full_name").eq("salon_id", ctx.salon.id).eq("is_active", true).order("full_name"),
  ]);
  const active = a.status === "pending" || a.status === "confirmed";

  const rows: [string, React.ReactNode][] = [
    ["Booking ID", <span key="r" className="font-mono">{a.booking_ref}</span>],
    ["Service", a.service?.name],
    ["Staff", <span key="s" className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: a.staff?.color }} />{a.staff?.full_name}</span>],
    ["Date", formatDateLong(a.starts_at, tz)],
    ["Time", `${formatTime(a.starts_at, tz)} – ${formatTime(a.ends_at, tz)}`],
    ["Duration", `${a.duration_minutes} minutes`],
    ["Price", formatMoney(a.price, ctx.salon.currency)],
    ["Source", <SourceBadge key="src" source={a.source} />],
    ["Status", <AppointmentStatusBadge key="st" status={a.status} />],
    ["Google Calendar event", a.google_event_id ? <span key="g" className="font-mono text-xs break-all">{a.google_event_id}</span> : <span key="g" className="text-muted-foreground">Not synced</span>],
    ["Created", formatDateTime(a.created_at, tz)],
  ];
  if (a.cancelled_reason) rows.push(["Cancellation reason", a.cancelled_reason]);

  return (
    <>
      <Link href="/appointments" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Appointments</Link>
      <PageHeader
        title={`${a.service?.name} · ${a.customer?.full_name}`}
        description={`${formatDateLong(a.starts_at, tz)} at ${formatTime(a.starts_at, tz)}`}
        actions={ctx.canManage ? (
          <AppointmentActions
            appointment={{ id: a.id, status: a.status, service_id: a.service_id, staff_id: a.staff_id, notes: a.notes, starts_at: a.starts_at }}
            services={services ?? []}
            staff={staff ?? []}
            active={active}
          />
        ) : null}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Booking details</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt>
                  <dd className="text-sm">{v}</dd>
                </div>
              ))}
            </dl>
            {a.notes && <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm"><span className="font-medium">Notes:</span> {a.notes}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-medium">{a.customer?.full_name}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-4" /> {a.customer?.phone}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><Mail className="size-4" /> {a.customer?.email ?? "No email"}</p>
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="outline" asChild><Link href={`/customers/${a.customer_id}`}>Profile</Link></Button>
              {a.conversation_id && <Button size="sm" variant="outline" asChild><Link href={`/conversations/${a.conversation_id}`}><MessageSquare /> Conversation</Link></Button>}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(notes ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No notifications recorded.</p> : (notes as NotificationRow[]).map((n) => (
              <div key={n.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <div><p className="font-medium capitalize">{n.type} · {n.channel}</p><p className="text-xs text-muted-foreground">{n.recipient ?? "—"}{n.error ? ` · ${n.error}` : ""}</p></div>
                <Badge variant={n.status === "sent" ? "success" : n.status === "failed" ? "danger" : "secondary"}>{n.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Activity log</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(logs ?? []).map((l) => (
              <div key={l.id} className="flex items-start gap-3 text-sm">
                <CalendarCheck2 className={`mt-0.5 size-4 ${l.success ? "text-emerald-600" : "text-rose-600"}`} />
                <div>
                  <p><span className="font-medium capitalize">{String(l.action).replace("_", " ")}</span> by {l.actor} {l.success ? "" : "(failed)"}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(l.created_at, tz)}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
