import Link from "next/link";
import { CalendarSearch } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppointmentStatusBadge, SourceBadge } from "@/components/status";
import { addDays, formatDate, formatTime, localDateString, zonedToUtc } from "@/lib/time";
import { cn, formatMoney } from "@/lib/utils";
import type { AppointmentWithRelations } from "@/lib/types";
import { NewAppointmentButton } from "./new-appointment";

export const metadata = { title: "Appointments" };

const VIEWS = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
] as const;

type SP = { view?: string; q?: string; from?: string; to?: string; status?: string; staff?: string; source?: string; page?: string; new?: string };
const PAGE_SIZE = 25;

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const supabase = await createClient();
  const view = VIEWS.some((v) => v.key === sp.view) ? sp.view! : "all";
  const page = Math.max(1, Number(sp.page) || 1);

  let q = supabase
    .from("appointments")
    .select("*, customer:customers!inner(id, full_name, phone, email), service:services(id, name), staff:staff(id, full_name, color)", { count: "exact" })
    .eq("salon_id", ctx.salon.id);

  const today = localDateString(new Date(), tz);
  if (view === "today") {
    q = q.gte("starts_at", zonedToUtc(today, "00:00", tz).toISOString()).lt("starts_at", zonedToUtc(addDays(today, 1), "00:00", tz).toISOString()).neq("status", "cancelled");
  } else if (view === "upcoming") {
    q = q.gte("starts_at", new Date().toISOString()).in("status", ["pending", "confirmed"]);
  } else if (view === "completed") {
    q = q.eq("status", "completed");
  } else if (view === "cancelled") {
    q = q.eq("status", "cancelled");
  }
  if (sp.status && view === "all") q = q.eq("status", sp.status);
  if (sp.staff) q = q.eq("staff_id", sp.staff);
  if (sp.source) q = q.eq("source", sp.source);
  if (sp.from) q = q.gte("starts_at", zonedToUtc(sp.from, "00:00", tz).toISOString());
  if (sp.to) q = q.lt("starts_at", zonedToUtc(addDays(sp.to, 1), "00:00", tz).toISOString());
  if (sp.q?.trim()) {
    const term = sp.q.trim().replace(/[%,()]/g, "");
    if (/^bk-/i.test(term)) q = q.ilike("booking_ref", `${term}%`);
    else q = q.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`, { referencedTable: "customers" });
  }
  q = q.order("starts_at", { ascending: view === "upcoming" || view === "today" }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const [{ data, count, error }, { data: services }, { data: staff }] = await Promise.all([
    q,
    supabase.from("services").select("id, name, duration_minutes").eq("salon_id", ctx.salon.id).eq("is_active", true).order("name"),
    supabase.from("staff").select("id, full_name").eq("salon_id", ctx.salon.id).eq("is_active", true).order("full_name"),
  ]);
  const rows = (data ?? []) as AppointmentWithRelations[];
  const total = count ?? 0;
  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, new: undefined, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/appointments?${p}`;
  };

  return (
    <>
      <PageHeader
        title="Appointments"
        description="Every booking from chat, voice, phone and the front desk."
        actions={ctx.canManage ? <NewAppointmentButton services={services ?? []} staff={staff ?? []} autoOpen={sp.new === "1"} /> : null}
      />
      <ReadOnlyNotice canManage={ctx.canManage} />

      <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1 w-fit">
        {VIEWS.map((v) => (
          <Link key={v.key} href={link({ view: v.key, page: undefined, status: undefined })}
            className={cn("rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground", view === v.key && "bg-background text-foreground shadow-sm")}>
            {v.label}
          </Link>
        ))}
      </div>

      <Card className="gap-0 py-0">
        <form className="grid gap-2 border-b p-4 sm:grid-cols-2 lg:grid-cols-6" action="/appointments">
          <input type="hidden" name="view" value={view} />
          <Input name="q" defaultValue={sp.q} placeholder="Customer, phone or BK-…" className="lg:col-span-2" />
          <Input name="from" type="date" defaultValue={sp.from} aria-label="From date" />
          <Input name="to" type="date" defaultValue={sp.to} aria-label="To date" />
          <NativeSelect name="status" defaultValue={sp.status ?? ""} disabled={view !== "all"} aria-label="Status">
            <option value="">Any status</option>
            {["pending", "confirmed", "completed", "cancelled", "no_show"].map((s) => <option key={s} value={s}>{s.replace("_", "-")}</option>)}
          </NativeSelect>
          <div className="flex gap-2">
            <NativeSelect name="staff" defaultValue={sp.staff ?? ""} aria-label="Staff">
              <option value="">All staff</option>
              {(staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </NativeSelect>
            <Button type="submit" variant="secondary">Filter</Button>
          </div>
        </form>

        {error ? (
          <p className="p-6 text-sm text-rose-700">Could not load appointments: {error.message}</p>
        ) : rows.length === 0 ? (
          <div className="p-6"><EmptyState icon={<CalendarSearch />} title="No appointments found" description="Try another view or clear the filters." /></div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Booking</TableHead><TableHead>Customer</TableHead><TableHead>Service</TableHead><TableHead>Staff</TableHead>
                <TableHead>Date & time</TableHead><TableHead>Duration</TableHead><TableHead>Price</TableHead><TableHead>Source</TableHead><TableHead>Status</TableHead><TableHead>Calendar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><Link href={`/appointments/${a.id}`} className="font-mono text-xs font-medium text-primary hover:underline">{a.booking_ref}</Link></TableCell>
                  <TableCell><p className="font-medium">{a.customer?.full_name}</p><p className="text-xs text-muted-foreground">{a.customer?.phone}</p></TableCell>
                  <TableCell>{a.service?.name}</TableCell>
                  <TableCell><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: a.staff?.color }} />{a.staff?.full_name}</span></TableCell>
                  <TableCell><p>{formatDate(a.starts_at, tz)}</p><p className="text-xs text-muted-foreground">{formatTime(a.starts_at, tz)}</p></TableCell>
                  <TableCell>{a.duration_minutes} min</TableCell>
                  <TableCell>{formatMoney(a.price, ctx.salon.currency)}</TableCell>
                  <TableCell><SourceBadge source={a.source} /></TableCell>
                  <TableCell><AppointmentStatusBadge status={a.status} /></TableCell>
                  <TableCell className="max-w-32 truncate font-mono text-xs text-muted-foreground" title={a.google_event_id ?? ""}>{a.google_event_id ? "Synced" : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t p-3 text-sm text-muted-foreground">
            <span>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild disabled={page <= 1}><Link href={link({ page: String(page - 1) })} aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none opacity-50" : ""}>Previous</Link></Button>
              <Button variant="outline" size="sm" asChild><Link href={link({ page: String(page + 1) })} className={page * PAGE_SIZE >= total ? "pointer-events-none opacity-50" : ""}>Next</Link></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
