import Link from "next/link";
import { Bot, CalendarCheck2, Clock, MessageSquare, Repeat, Star, TrendingUp, Wallet } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/status";
import { GroupedBarChart, RankedBars, SimpleBarChart, TrendAreaChart } from "@/components/charts";
import { formatDateTime } from "@/lib/time";
import { cn, formatMoney } from "@/lib/utils";

export const metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;
const GROUPS = ["day", "week", "month"] as const;

interface Summary {
  by_source: Record<string, number>;
  popular_services: { name: string; bookings: number; revenue: number }[];
  staff_performance: { name: string; appointments: number; completed: number; revenue: number }[];
  channels: { channel: string; conversations: number; bookings: number; failed: number }[];
  returning_customers: number;
  customers_with_bookings: number;
  weekly_bookings: number;
  monthly_bookings: number;
  avg_conversation_seconds: number;
  avg_satisfaction: number | null;
}
interface Day { day: string; total: number; completed: number; cancelled: number; revenue: number; ai_bookings: number }

function bucket(days: Day[], group: (typeof GROUPS)[number]) {
  if (group === "day") return days.map((d) => ({ label: d.day.slice(5), total: d.total, revenue: Number(d.revenue) }));
  const map = new Map<string, { label: string; total: number; revenue: number }>();
  for (const d of days) {
    const date = new Date(`${d.day}T00:00:00Z`);
    let key: string;
    if (group === "month") key = d.day.slice(0, 7);
    else {
      const monday = new Date(date);
      monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
      key = `wk ${monday.toISOString().slice(5, 10)}`;
    }
    const b = map.get(key) ?? { label: key, total: 0, revenue: 0 };
    b.total += Number(d.total);
    b.revenue += Number(d.revenue);
    map.set(key, b);
  }
  return [...map.values()];
}

const SOURCE_LABEL: Record<string, string> = { admin: "Dashboard", chat: "AI chat", voice: "AI browser voice", phone: "AI phone", walk_in: "Walk-in" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string; group?: string }> }) {
  const ctx = await requireSalonContext();
  const sp = await searchParams;
  const range = RANGES.find((r) => String(r) === sp.range) ?? 30;
  const group = GROUPS.find((g) => g === sp.group) ?? (range === 90 ? "week" : "day");
  const supabase = await createClient();
  const [{ data: summaryRaw }, { data: seriesRaw }, { data: logs }] = await Promise.all([
    supabase.rpc("analytics_summary", { p_days: range }),
    supabase.rpc("appointments_timeseries", { p_days: range }),
    supabase.from("booking_logs").select("id, action, success, actor, details, created_at, appointment_id, conversation_id").order("created_at", { ascending: false }).limit(25),
  ]);
  const s = (summaryRaw ?? {}) as Summary;
  const days = (seriesRaw ?? []) as Day[];
  const cur = ctx.salon.currency;

  const totalBookings = days.reduce((a, d) => a + Number(d.total), 0);
  const revenue = days.reduce((a, d) => a + Number(d.revenue), 0);
  const aiBookings = days.reduce((a, d) => a + Number(d.ai_bookings), 0);
  const conversations = (s.channels ?? []).reduce((a, c) => a + Number(c.conversations), 0);
  const convBookings = (s.channels ?? []).reduce((a, c) => a + Number(c.bookings), 0);
  const retention = s.customers_with_bookings ? Math.round((s.returning_customers / s.customers_with_bookings) * 100) : 0;
  const series = bucket(days, group);
  const q = (r: number, g: string) => `/analytics?range=${r}&group=${g}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Bookings, revenue and assistant performance. Test conversations are excluded."
        actions={
          <div className="flex flex-wrap gap-2">
            <div className="flex rounded-lg border bg-card p-0.5">
              {RANGES.map((r) => (
                <Link key={r} href={q(r, group)} className={cn("rounded-md px-3 py-1 text-sm", r === range ? "bg-violet-600 text-white" : "text-muted-foreground hover:text-foreground")}>{r}d</Link>
              ))}
            </div>
            <div className="flex rounded-lg border bg-card p-0.5">
              {GROUPS.map((g) => (
                <Link key={g} href={q(range, g)} className={cn("rounded-md px-3 py-1 text-sm capitalize", g === group ? "bg-violet-600 text-white" : "text-muted-foreground hover:text-foreground")}>{g === "day" ? "Daily" : g === "week" ? "Weekly" : "Monthly"}</Link>
              ))}
            </div>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Bookings (${range}d)`} value={totalBookings} hint={`${s.weekly_bookings ?? 0} in the last 7 days`} icon={<CalendarCheck2 />} />
        <StatCard label="Revenue" value={formatMoney(revenue, cur)} hint="Confirmed & completed, by booking date" icon={<Wallet />} tone="emerald" />
        <StatCard label="Booked by AI" value={aiBookings} hint={totalBookings ? `${Math.round((aiBookings / totalBookings) * 100)}% of all bookings` : "No bookings yet"} icon={<Bot />} tone="indigo" />
        <StatCard label="AI conversion" value={conversations ? `${Math.round((convBookings / conversations) * 100)}%` : "—"} hint={`${convBookings} bookings from ${conversations} conversations`} icon={<TrendingUp />} tone="fuchsia" />
        <StatCard label="Returning customers" value={`${retention}%`} hint={`${s.returning_customers ?? 0} of ${s.customers_with_bookings ?? 0} customers booked again`} icon={<Repeat />} tone="sky" />
        <StatCard label="Avg. conversation" value={s.avg_conversation_seconds ? `${Math.floor(s.avg_conversation_seconds / 60)}m ${s.avg_conversation_seconds % 60}s` : "—"} icon={<Clock />} tone="amber" />
        <StatCard label="Customer rating" value={s.avg_satisfaction != null ? `${s.avg_satisfaction}/5` : "—"} hint={s.avg_satisfaction == null ? "No ratings yet" : "From chat ratings"} icon={<Star />} tone="rose" />
        <StatCard label="Conversations" value={conversations} hint={`${range}-day window`} icon={<MessageSquare />} tone="slate" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Bookings created</CardTitle><CardDescription>{group === "day" ? "Per day" : group === "week" ? "Per week (Mon start)" : "Per month"}</CardDescription></CardHeader>
          <CardContent>{group === "day" ? <TrendAreaChart data={series.map((x) => ({ label: x.label, value: x.total }))} name="Bookings" /> : <SimpleBarChart data={series.map((x) => ({ label: x.label, value: x.total }))} name="Bookings" height={260} />}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Revenue ({cur})</CardTitle><CardDescription>Confirmed and completed appointments</CardDescription></CardHeader>
          <CardContent><SimpleBarChart data={series.map((x) => ({ label: x.label, value: Math.round(x.revenue) }))} name={`Revenue (${cur})`} height={260} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-base">Popular services</CardTitle></CardHeader>
          <CardContent><RankedBars items={(s.popular_services ?? []).map((p) => ({ label: p.name, value: Number(p.bookings), sub: formatMoney(p.revenue, cur) }))} format={(v) => `${v} bookings`} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Bookings by source</CardTitle></CardHeader>
          <CardContent><RankedBars items={Object.entries(s.by_source ?? {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: SOURCE_LABEL[k] ?? k, value: Number(v) }))} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Chat vs voice vs phone</CardTitle></CardHeader>
          <CardContent>
            {(s.channels ?? []).length ? (
              <GroupedBarChart
                height={220}
                data={(s.channels ?? []).map((c) => ({ label: c.channel[0]!.toUpperCase() + c.channel.slice(1), conversations: Number(c.conversations), bookings: Number(c.bookings) }))}
                series={[{ key: "conversations", name: "Conversations" }, { key: "bookings", name: "Bookings" }]}
              />
            ) : <p className="py-10 text-center text-sm text-muted-foreground">No conversations yet.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="gap-3">
          <CardHeader><CardTitle className="text-base">Staff performance</CardTitle></CardHeader>
          <CardContent className="px-0">
            {(s.staff_performance ?? []).length === 0 ? <p className="px-6 py-6 text-center text-sm text-muted-foreground">No appointments in this period.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead className="pl-6">Staff</TableHead><TableHead className="text-right">Appointments</TableHead><TableHead className="text-right">Completed</TableHead><TableHead className="pr-6 text-right">Revenue</TableHead></TableRow></TableHeader>
                <TableBody>
                  {s.staff_performance.map((p) => (
                    <TableRow key={p.name}><TableCell className="pl-6 font-medium">{p.name}</TableCell><TableCell className="text-right">{p.appointments}</TableCell><TableCell className="text-right">{p.completed}</TableCell><TableCell className="pr-6 text-right">{formatMoney(p.revenue, cur)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card className="gap-3">
          <CardHeader><CardTitle className="text-base">Activity log</CardTitle><CardDescription>Every booking action, including failures.</CardDescription></CardHeader>
          <CardContent className="max-h-[420px] space-y-2 overflow-y-auto">
            {(logs ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (logs ?? []).map((l) => {
              const d = (l.details ?? {}) as Record<string, unknown>;
              return (
                <div key={l.id} className="flex items-start justify-between gap-3 rounded-lg border p-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium capitalize">{String(l.action).replaceAll("_", " ")}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {typeof d.message === "string" ? d.message : typeof d.reason === "string" ? d.reason : ""}
                      {l.appointment_id && <> · <Link className="underline" href={`/appointments/${l.appointment_id}`}>appointment</Link></>}
                      {l.conversation_id && <> · <Link className="underline" href={`/conversations/${l.conversation_id}`}>conversation</Link></>}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant={l.success ? "success" : "danger"}>{l.success ? "ok" : "failed"}</Badge>
                    <p className="mt-1 text-[11px] text-muted-foreground">{l.actor.toUpperCase()} · {formatDateTime(l.created_at, ctx.salon.timezone)}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
