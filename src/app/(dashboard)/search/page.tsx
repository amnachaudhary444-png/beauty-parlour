import Link from "next/link";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/status";
import { formatDateTime } from "@/lib/time";
import { formatMoney } from "@/lib/utils";
import type { AppointmentStatus } from "@/lib/types";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const ctx = await requireSalonContext();
  const term = q.trim().replace(/[%,()]/g, "");
  const supabase = await createClient();
  const empty = { data: [] as never[] };
  const [customers, appts, services] = term
    ? await Promise.all([
        supabase.from("customers").select("id, full_name, phone").eq("salon_id", ctx.salon.id).or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`).limit(10),
        supabase.from("appointments").select("id, booking_ref, starts_at, status, customer:customers(full_name), service:services(name)").eq("salon_id", ctx.salon.id).ilike("booking_ref", `%${term}%`).limit(10),
        supabase.from("services").select("id, name, price").eq("salon_id", ctx.salon.id).ilike("name", `%${term}%`).limit(10),
      ])
    : [empty, empty, empty];
  const apptRows = (appts.data ?? []) as unknown as { id: string; booking_ref: string; starts_at: string; status: AppointmentStatus; customer: { full_name: string } | null; service: { name: string } | null }[];

  return (
    <>
      <PageHeader title={`Search results for “${q}”`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>Customers</CardTitle></CardHeader><CardContent className="space-y-1">
          {(customers.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No matches</p> : (customers.data ?? []).map((c) => (
            <Link key={c.id} href={`/customers/${c.id}`} className="block rounded-lg px-2 py-1.5 text-sm hover:bg-muted">{c.full_name} <span className="text-muted-foreground">· {c.phone}</span></Link>
          ))}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Bookings</CardTitle></CardHeader><CardContent className="space-y-1">
          {apptRows.length === 0 ? <p className="text-sm text-muted-foreground">No matches (search by booking ID, e.g. BK-1A2B)</p> : apptRows.map((a) => (
            <Link key={a.id} href={`/appointments/${a.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
              <span><span className="font-mono">{a.booking_ref}</span> · {a.customer?.full_name} · {a.service?.name}<br /><span className="text-xs text-muted-foreground">{formatDateTime(a.starts_at, ctx.salon.timezone)}</span></span>
              <AppointmentStatusBadge status={a.status} />
            </Link>
          ))}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Services</CardTitle></CardHeader><CardContent className="space-y-1">
          {(services.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No matches</p> : (services.data ?? []).map((s) => (
            <Link key={s.id} href="/services" className="flex justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">{s.name}<span className="text-muted-foreground">{formatMoney(s.price, ctx.salon.currency)}</span></Link>
          ))}
        </CardContent></Card>
      </div>
    </>
  );
}
