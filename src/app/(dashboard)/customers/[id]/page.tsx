import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone, StickyNote } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppointmentStatusBadge, BookingOutcomeBadge, SourceBadge, StatCard } from "@/components/status";
import { formatDate, formatDateTime, formatTime } from "@/lib/time";
import { formatMoney } from "@/lib/utils";
import type { AppointmentWithRelations, Customer } from "@/lib/types";
import { CalendarDays, Wallet, CalendarX2 } from "lucide-react";
import { CustomerDialogButton } from "../customer-form";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const supabase = await createClient();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).eq("salon_id", ctx.salon.id).maybeSingle();
  if (!customer) notFound();
  const c = customer as Customer;
  const [{ data: appts }, { data: convs }] = await Promise.all([
    supabase.from("appointments").select("*, customer:customers(id, full_name, phone, email), service:services(id, name), staff:staff(id, full_name, color)").eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("conversations").select("id, channel, started_at, booking_status").eq("customer_id", id).order("started_at", { ascending: false }).limit(10),
  ]);
  const list = (appts ?? []) as AppointmentWithRelations[];
  const valid = list.filter((a) => a.status !== "cancelled");
  const spent = list.filter((a) => a.status === "completed").reduce((s, a) => s + Number(a.price), 0);

  return (
    <>
      <Link href="/customers" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Customers</Link>
      <PageHeader title={c.full_name} description={`Customer since ${formatDate(c.created_at, tz)}`} actions={ctx.canManage ? <CustomerDialogButton customer={c} canDelete={list.length === 0} /> : null} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total appointments" value={valid.length} icon={<CalendarDays />} />
        <StatCard label="Total spent (completed)" value={formatMoney(spent, ctx.salon.currency)} icon={<Wallet />} tone="emerald" />
        <StatCard label="Cancellations" value={list.length - valid.length} icon={<CalendarX2 />} tone="rose" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Contact</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" /> {c.phone} <span className="text-xs text-muted-foreground">({c.phone_normalized})</span></p>
            <p className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" /> {c.email ?? "No email"}</p>
            <div className="flex gap-2 rounded-lg bg-muted/60 p-3"><StickyNote className="size-4 shrink-0 text-muted-foreground" /><p>{c.notes || "No notes yet."}</p></div>
            <p className="pt-2 text-xs font-semibold uppercase text-muted-foreground">Recent conversations</p>
            {(convs ?? []).length === 0 ? <p className="text-muted-foreground">None</p> : (convs ?? []).map((v) => (
              <Link key={v.id} href={`/conversations/${v.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted/50">
                <span className="flex items-center gap-2"><SourceBadge source={v.channel} /> {formatDate(v.started_at, tz)}</span>
                <BookingOutcomeBadge outcome={v.booking_status} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card className="gap-0 lg:col-span-2">
          <CardHeader className="pb-4"><CardTitle>Booking history</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>Booking</TableHead><TableHead>Service</TableHead><TableHead>Staff</TableHead><TableHead>When</TableHead><TableHead>Price</TableHead><TableHead>Source</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No bookings yet</TableCell></TableRow> : list.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><Link href={`/appointments/${a.id}`} className="font-mono text-xs text-primary">{a.booking_ref}</Link></TableCell>
                  <TableCell>{a.service?.name}</TableCell>
                  <TableCell>{a.staff?.full_name}</TableCell>
                  <TableCell title={formatDateTime(a.starts_at, tz)}>{formatDate(a.starts_at, tz)} · {formatTime(a.starts_at, tz)}</TableCell>
                  <TableCell>{formatMoney(a.price, ctx.salon.currency)}</TableCell>
                  <TableCell><SourceBadge source={a.source} /></TableCell>
                  <TableCell><AppointmentStatusBadge status={a.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  );
}
