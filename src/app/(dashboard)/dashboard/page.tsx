import Link from "next/link";
import {
  Bot, CalendarCheck, CalendarClock, CalendarDays, CalendarX2, CheckCircle2, Circle, Percent, Users, Wallet,
} from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGoogleStatus } from "@/lib/google/calendar";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { AppointmentStatusBadge, BookingOutcomeBadge, SourceBadge, StatCard } from "@/components/status";
import { TrendAreaChart } from "@/components/charts";
import { formatDateTime, formatDate } from "@/lib/time";
import { formatMoney } from "@/lib/utils";
import type { AppointmentWithRelations } from "@/lib/types";

export const metadata = { title: "Dashboard" };

interface Stats {
  total_appointments: number; today_appointments: number; upcoming_appointments: number; completed_appointments: number;
  cancelled_appointments: number; total_customers: number; active_assistants: number; total_revenue: number;
  booked_revenue: number; total_conversations: number; conversion_rate: number;
}

const APPT_SELECT = "*, customer:customers(id, full_name, phone, email), service:services(id, name), staff:staff(id, full_name, color)";

export default async function DashboardPage() {
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [statsRes, seriesRes, recentRes, upcomingRes, convRes, counts, google] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.rpc("appointments_timeseries", { p_days: 30 }),
    supabase.from("appointments").select(APPT_SELECT).eq("salon_id", ctx.salon.id).order("created_at", { ascending: false }).limit(6),
    supabase.from("appointments").select(APPT_SELECT).eq("salon_id", ctx.salon.id).in("status", ["pending", "confirmed"]).gte("starts_at", nowIso).order("starts_at").limit(6),
    supabase.from("conversations").select("id, channel, customer_name, booking_status, started_at, status, assistant:assistants(name)").eq("salon_id", ctx.salon.id).eq("is_test", false).order("started_at", { ascending: false }).limit(6),
    Promise.all([
      supabase.from("staff").select("id", { count: "exact", head: true }).eq("salon_id", ctx.salon.id),
      supabase.from("services").select("id", { count: "exact", head: true }).eq("salon_id", ctx.salon.id),
      supabase.from("staff_availability").select("id", { count: "exact", head: true }).eq("salon_id", ctx.salon.id),
    ]),
    getGoogleStatus(ctx.salon.id),
  ]);

  const s = (statsRes.data ?? {}) as Partial<Stats>;
  const series = ((seriesRes.data ?? []) as { day: string; total: number }[]).map((r) => ({
    label: formatDate(`${r.day}T12:00:00Z`, "UTC").replace(/, \d{4}$/, "").replace(/^\w+, /, ""),
    value: Number(r.total),
  }));
  const recent = (recentRes.data ?? []) as AppointmentWithRelations[];
  const upcoming = (upcomingRes.data ?? []) as AppointmentWithRelations[];
  const conversations = (convRes.data ?? []) as unknown as { id: string; channel: "chat" | "voice" | "phone"; customer_name: string | null; booking_status: "none"; started_at: string; assistant: { name: string } | null }[];
  const [staffCount, serviceCount, scheduleCount] = counts.map((c) => c.count ?? 0);

  const checklist = [
    { done: serviceCount > 0, label: "Add your services and prices", href: "/services" },
    { done: staffCount > 0, label: "Add staff members", href: "/staff" },
    { done: scheduleCount > 0, label: "Set staff working hours", href: "/staff" },
    { done: google.connected, label: "Connect Google Calendar", href: "/integrations" },
    { done: (s.active_assistants ?? 0) > 0, label: "Activate an AI assistant", href: "/assistants" },
  ];
  const setupDone = checklist.every((c) => c.done);
  const money = (n: number | undefined) => formatMoney(n ?? 0, ctx.salon.currency);

  return (
    <>
      <PageHeader
        title={`Welcome back, ${ctx.profile.full_name?.split(" ")[0] ?? "there"}`}
        description={`Here's what's happening at ${ctx.salon.name} today.`}
        actions={
          <>
            <Button variant="outline" asChild><Link href="/testing">Test assistant</Link></Button>
            <Button variant="gradient" asChild><Link href="/appointments?new=1">New appointment</Link></Button>
          </>
        }
      />

      {!setupDone && (
        <Card className="border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50">
          <CardHeader>
            <CardTitle>Finish setting up your AI receptionist</CardTitle>
            <CardDescription>Your assistant can only offer real availability once these are in place.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {checklist.map((c) => (
              <Link key={c.label} href={c.href} className="flex items-center gap-2 rounded-lg bg-white/70 px-3 py-2 text-sm hover:bg-white">
                {c.done ? <CheckCircle2 className="size-4 text-emerald-600" /> : <Circle className="size-4 text-muted-foreground" />}
                <span className={c.done ? "text-muted-foreground line-through" : ""}>{c.label}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <StatCard label="Total appointments" value={s.total_appointments ?? 0} icon={<CalendarDays />} tone="violet" hint="Excludes cancelled" />
        <StatCard label="Today's appointments" value={s.today_appointments ?? 0} icon={<CalendarClock />} tone="indigo" />
        <StatCard label="Upcoming" value={s.upcoming_appointments ?? 0} icon={<CalendarCheck />} tone="sky" />
        <StatCard label="Completed" value={s.completed_appointments ?? 0} icon={<CheckCircle2 />} tone="emerald" />
        <StatCard label="Cancelled" value={s.cancelled_appointments ?? 0} icon={<CalendarX2 />} tone="rose" />
        <StatCard label="Total customers" value={s.total_customers ?? 0} icon={<Users />} tone="fuchsia" />
        <StatCard label="Active AI assistants" value={s.active_assistants ?? 0} icon={<Bot />} tone="violet" />
        <StatCard label="Total revenue" value={money(s.total_revenue)} icon={<Wallet />} tone="emerald" hint={`${money(s.booked_revenue)} incl. confirmed`} />
        <StatCard label="Booking conversion" value={`${s.conversion_rate ?? 0}%`} icon={<Percent />} tone="amber" hint={`${s.total_conversations ?? 0} AI conversations`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Bookings per day</CardTitle>
            <CardDescription>New appointments created in the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendAreaChart data={series} name="Bookings" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming appointments</CardTitle>
              <CardDescription>Next confirmed visits</CardDescription>
            </div>
            <Link href="/appointments?view=upcoming" className="text-sm text-primary">View all</Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcoming.length === 0 ? (
              <EmptyState title="Nothing scheduled" description="New bookings will appear here." />
            ) : (
              upcoming.map((a) => (
                <Link key={a.id} href={`/appointments/${a.id}`} className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/40">
                  <span className="h-10 w-1 rounded-full" style={{ background: a.staff?.color ?? "#7c3aed" }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.customer?.full_name} · {a.service?.name}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(a.starts_at, tz)} · {a.staff?.full_name}</p>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent bookings</CardTitle><CardDescription>Latest appointments from every channel</CardDescription></div>
            <Link href="/appointments" className="text-sm text-primary">View all</Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {recent.length === 0 ? <EmptyState title="No bookings yet" /> : recent.map((a) => (
              <Link key={a.id} href={`/appointments/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted/40">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.customer?.full_name} <span className="font-normal text-muted-foreground">· {a.service?.name}</span></p>
                  <p className="text-xs text-muted-foreground">{a.booking_ref} · {formatDateTime(a.starts_at, tz)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2"><SourceBadge source={a.source} /><AppointmentStatusBadge status={a.status} /></div>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent AI conversations</CardTitle><CardDescription>Chat, browser voice and phone</CardDescription></div>
            <Link href="/conversations" className="text-sm text-primary">View all</Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {conversations.length === 0 ? <EmptyState title="No conversations yet" description="Share your chat link or connect a phone number." /> : conversations.map((c) => (
              <Link key={c.id} href={`/conversations/${c.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted/40">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.customer_name ?? "Anonymous visitor"}</p>
                  <p className="text-xs text-muted-foreground">{c.assistant?.name ?? "Assistant"} · {formatDateTime(c.started_at, tz)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2"><SourceBadge source={c.channel} /><BookingOutcomeBadge outcome={c.booking_status} /></div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
