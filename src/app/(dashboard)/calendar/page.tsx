import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarCheck2, CalendarX2 } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGoogleStatus } from "@/lib/google/calendar";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { addDays, isValidDateString, localDateString, minutesOf, weekdayOf, zonedToUtc, localTimeString, formatTime } from "@/lib/time";
import type { AppointmentWithRelations, SalonSettings } from "@/lib/types";

export const metadata = { title: "Calendar" };
const HOUR_PX = 56;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string; staff?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireSalonContext();
  const tz = ctx.salon.timezone;
  const today = localDateString(new Date(), tz);
  const anchor = sp.week && isValidDateString(sp.week) ? sp.week : today;
  const weekStart = addDays(anchor, -((weekdayOf(anchor) + 6) % 7)); // Monday
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const supabase = await createClient();
  let q = supabase
    .from("appointments")
    .select("*, customer:customers(id, full_name, phone, email), service:services(id, name), staff:staff(id, full_name, color)")
    .eq("salon_id", ctx.salon.id)
    .neq("status", "cancelled")
    .gte("starts_at", zonedToUtc(weekStart, "00:00", tz).toISOString())
    .lt("starts_at", zonedToUtc(addDays(weekStart, 7), "00:00", tz).toISOString())
    .order("starts_at");
  if (sp.staff) q = q.eq("staff_id", sp.staff);
  const [{ data }, { data: settings }, { data: staff }, google] = await Promise.all([
    q,
    supabase.from("salon_settings").select("business_hours").eq("salon_id", ctx.salon.id).single(),
    supabase.from("staff").select("id, full_name, color").eq("salon_id", ctx.salon.id).eq("is_active", true).order("full_name"),
    getGoogleStatus(ctx.salon.id),
  ]);
  const appts = (data ?? []) as AppointmentWithRelations[];
  const hours = (settings?.business_hours ?? {}) as SalonSettings["business_hours"];
  const open = Object.values(hours).filter((h) => !h.closed);
  let startHour = open.length ? Math.floor(Math.min(...open.map((h) => minutesOf(h.open))) / 60) : 8;
  let endHour = open.length ? Math.ceil(Math.max(...open.map((h) => minutesOf(h.close))) / 60) : 20;
  for (const a of appts) {
    startHour = Math.min(startHour, Math.floor(minutesOf(localTimeString(new Date(a.starts_at), tz)) / 60));
    endHour = Math.max(endHour, Math.ceil(minutesOf(localTimeString(new Date(a.ends_at), tz)) / 60));
  }
  const hourList = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const link = (week: string) => `/calendar?week=${week}${sp.staff ? `&staff=${sp.staff}` : ""}`;

  return (
    <>
      <PageHeader
        title="Calendar"
        description={`Week of ${new Date(`${weekStart}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · ${tz}`}
        actions={
          <>
            {google.connected ? (
              <Badge variant="success"><CalendarCheck2 /> Google Calendar: {google.calendarName ?? "connected"}</Badge>
            ) : (
              <Link href="/integrations"><Badge variant="warning"><CalendarX2 /> Google Calendar not connected</Badge></Link>
            )}
            <Button variant="outline" size="icon" asChild><Link href={link(addDays(weekStart, -7))} aria-label="Previous week"><ChevronLeft /></Link></Button>
            <Button variant="outline" asChild><Link href={link(today)}>Today</Link></Button>
            <Button variant="outline" size="icon" asChild><Link href={link(addDays(weekStart, 7))} aria-label="Next week"><ChevronRight /></Link></Button>
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Link href={`/calendar?week=${weekStart}`}><Badge variant={!sp.staff ? "default" : "outline"}>All staff</Badge></Link>
        {(staff ?? []).map((s) => (
          <Link key={s.id} href={`/calendar?week=${weekStart}&staff=${s.id}`}>
            <Badge variant={sp.staff === s.id ? "default" : "outline"}><span className="size-2 rounded-full" style={{ background: s.color }} />{s.full_name}</Badge>
          </Link>
        ))}
      </div>
      <Card className="gap-0 overflow-x-auto py-0">
        <div className="grid min-w-[900px]" style={{ gridTemplateColumns: "56px repeat(7, minmax(0, 1fr))" }}>
          <div className="border-b" />
          {days.map((d) => (
            <div key={d} className={`border-b border-l px-2 py-3 text-center text-sm ${d === today ? "bg-violet-50" : ""}`}>
              <p className="text-xs text-muted-foreground">{DAY_NAMES[weekdayOf(d)]}</p>
              <p className={`font-semibold ${d === today ? "text-violet-700" : ""}`}>{Number(d.slice(8))}</p>
            </div>
          ))}
          <div className="relative">
            {hourList.map((h) => (
              <div key={h} className="pr-2 text-right text-[11px] text-muted-foreground" style={{ height: HOUR_PX }}>{`${h % 12 || 12}${h < 12 ? "am" : "pm"}`}</div>
            ))}
          </div>
          {days.map((d) => {
            const h = hours[String(weekdayOf(d))];
            const dayAppts = appts.filter((a) => localDateString(new Date(a.starts_at), tz) === d);
            return (
              <div key={d} className={`relative border-l ${h?.closed ? "bg-[repeating-linear-gradient(135deg,#f8f8fb,#f8f8fb_8px,#f1f2f6_8px,#f1f2f6_16px)]" : ""}`} style={{ height: hourList.length * HOUR_PX }}>
                {hourList.map((hr) => <div key={hr} className="border-b border-dashed border-border/60" style={{ height: HOUR_PX }} />)}
                {dayAppts.map((a) => {
                  const top = ((minutesOf(localTimeString(new Date(a.starts_at), tz)) - startHour * 60) / 60) * HOUR_PX;
                  const height = Math.max(22, (a.duration_minutes / 60) * HOUR_PX - 2);
                  return (
                    <Link key={a.id} href={`/appointments/${a.id}`}
                      className="absolute right-1 left-1 overflow-hidden rounded-md border-l-[3px] bg-white px-1.5 py-1 text-[11px] leading-tight shadow-sm ring-1 ring-black/5 hover:z-10 hover:shadow-md"
                      style={{ top, height, borderLeftColor: a.staff?.color ?? "#7c3aed" }}
                      title={`${a.service?.name} · ${a.customer?.full_name} · ${a.staff?.full_name}`}>
                      <p className="truncate font-semibold">{formatTime(a.starts_at, tz)} {a.service?.name}</p>
                      <p className="truncate text-muted-foreground">{a.customer?.full_name} · {a.staff?.full_name}</p>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
