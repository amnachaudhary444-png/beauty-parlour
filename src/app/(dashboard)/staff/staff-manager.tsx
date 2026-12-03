"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarClock, CalendarOff, Loader2, Pencil, Plus, Trash2, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Avatar, EmptyState, Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/time";
import type { Service, Staff, StaffAvailability, StaffTimeOff } from "@/lib/types";
import { addTimeOff, deleteStaff, removeTimeOff, saveSchedule, saveStaff } from "./actions";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const COLORS = ["#7c3aed", "#4f46e5", "#0ea5e9", "#db2777", "#059669", "#d97706", "#dc2626", "#475569"];

interface Props {
  staff: Staff[];
  services: Pick<Service, "id" | "name">[];
  links: { staff_id: string; service_id: string }[];
  availability: StaffAvailability[];
  timeOff: StaffTimeOff[];
  upcomingCount: Record<string, number>;
  timezone: string;
  canManage: boolean;
}

export function StaffManager(props: Props) {
  const { staff, availability, canManage } = props;
  const [editing, setEditing] = useState<Staff | "new" | null>(null);
  const [scheduling, setScheduling] = useState<Staff | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      {canManage && <div className="flex justify-end"><Button variant="gradient" onClick={() => setEditing("new")}><Plus /> Add staff member</Button></div>}
      {staff.length === 0 ? (
        <EmptyState icon={<UserCog />} title="No staff yet" description="Bookings are assigned to staff members, so add at least one person." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staff.map((m) => {
            const days = availability.filter((a) => a.staff_id === m.id).sort((a, b) => a.weekday - b.weekday);
            const svcCount = props.links.filter((l) => l.staff_id === m.id).length;
            const off = props.timeOff.filter((t) => t.staff_id === m.id);
            return (
              <Card key={m.id} className="gap-4">
                <div className="flex items-start gap-3 px-5">
                  <Avatar name={m.full_name} color={m.color} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.full_name}</p>
                    <p className="truncate text-sm text-muted-foreground">{m.role_title ?? "Stylist"}</p>
                  </div>
                  {!m.is_active && <Badge variant="secondary">Inactive</Badge>}
                </div>
                <div className="space-y-2 px-5 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {DAYS.map((d, i) => {
                      const on = days.filter((x) => x.weekday === i);
                      return (
                        <span key={d} title={on.map((x) => `${x.start_time.slice(0, 5)}–${x.end_time.slice(0, 5)}`).join(", ") || "Off"}
                          className={`rounded-md px-2 py-1 text-xs font-medium ${on.length ? "bg-violet-100 text-violet-700" : "bg-muted text-muted-foreground"}`}>{d}</span>
                      );
                    })}
                  </div>
                  <p className="text-muted-foreground">{svcCount ? `${svcCount} assigned services` : "Not assigned to specific services"} · {props.upcomingCount[m.id] ?? 0} upcoming</p>
                  {off.length > 0 && <p className="flex items-center gap-1 text-amber-700"><CalendarOff className="size-4" /> {off.length} time-off period(s)</p>}
                </div>
                <div className="flex flex-wrap gap-2 border-t px-5 pt-4">
                  <Button size="sm" variant="outline" asChild><Link href={`/appointments?staff=${m.id}`}>Appointments</Link></Button>
                  {canManage && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setScheduling(m)}><CalendarClock /> Schedule</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(m)}><Pencil /> Edit</Button>
                      <Button size="sm" variant="ghost" className="ml-auto text-rose-600" disabled={pending} onClick={() => {
                        if (!confirm(`Remove ${m.full_name}?`)) return;
                        start(async () => { const r = await deleteStaff(m.id); if (r.ok) toast.success(r.message); else toast.error(r.error); });
                      }}><Trash2 /></Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {editing && <StaffDialog member={editing === "new" ? null : editing} {...props} onClose={() => setEditing(null)} />}
      {scheduling && <ScheduleDialog member={scheduling} {...props} onClose={() => setScheduling(null)} />}
    </>
  );
}

function StaffDialog({ member, services, links, onClose }: Props & { member: Staff | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [color, setColor] = useState(member?.color ?? COLORS[0]!);
  const [active, setActive] = useState(member?.is_active ?? true);
  const [serviceIds, setServiceIds] = useState<string[]>(member ? links.filter((l) => l.staff_id === member.id).map((l) => l.service_id) : []);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>{member ? "Edit staff member" : "Add staff member"}</DialogTitle><DialogDescription>New members get working hours matching your business hours.</DialogDescription></DialogHeader>
        <form className="grid gap-4" action={(fd) => start(async () => {
          const r = await saveStaff({
            id: member?.id, full_name: String(fd.get("full_name")), email: String(fd.get("email") ?? ""), phone: String(fd.get("phone") ?? ""),
            role_title: String(fd.get("role_title") ?? ""), bio: String(fd.get("bio") ?? ""), color, is_active: active, service_ids: serviceIds,
          });
          if (r.ok) { toast.success(r.message); onClose(); } else toast.error(r.error);
        })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="full_name"><Input id="full_name" name="full_name" defaultValue={member?.full_name} required /></Field>
            <Field label="Role / title" htmlFor="role_title"><Input id="role_title" name="role_title" defaultValue={member?.role_title ?? ""} placeholder="Senior Stylist" /></Field>
            <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" defaultValue={member?.email ?? ""} /></Field>
            <Field label="Phone" htmlFor="phone"><Input id="phone" name="phone" defaultValue={member?.phone ?? ""} /></Field>
          </div>
          <Field label="Bio" htmlFor="bio"><Textarea id="bio" name="bio" rows={2} defaultValue={member?.bio ?? ""} /></Field>
          <Field label="Calendar colour">
            <div className="flex gap-2">{COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-label={c} className={`size-7 rounded-full ring-offset-2 ${color === c ? "ring-2 ring-slate-900" : ""}`} style={{ background: c }} />
            ))}</div>
          </Field>
          <Field label="Services performed" hint="Leave empty if this person can perform any service.">
            <div className="flex flex-wrap gap-2">{services.map((s) => {
              const on = serviceIds.includes(s.id);
              return <button key={s.id} type="button" onClick={() => setServiceIds((ids) => on ? ids.filter((x) => x !== s.id) : [...ids, s.id])}
                className={`rounded-full border px-3 py-1 text-sm ${on ? "border-violet-500 bg-violet-50 text-violet-700" : "hover:bg-muted"}`}>{s.name}</button>;
            })}</div>
          </Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={active} onCheckedChange={setActive} /> Active (bookable)</label>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScheduleDialog({ member, availability, timeOff, timezone, onClose }: Props & { member: Staff; onClose: () => void }) {
  const [pending, start] = useTransition();
  const initial = DAYS.map((_, i) => {
    const row = availability.find((a) => a.staff_id === member.id && a.weekday === i);
    return { weekday: i, enabled: Boolean(row), start: row?.start_time.slice(0, 5) ?? "10:00", end: row?.end_time.slice(0, 5) ?? "19:00" };
  });
  const [days, setDays] = useState(initial);
  const off = timeOff.filter((t) => t.staff_id === member.id);
  const set = (i: number, patch: Partial<(typeof days)[number]>) => setDays((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>{member.full_name} — schedule</DialogTitle><DialogDescription>Weekly working hours ({timezone}). Bookings also respect salon opening hours.</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {days.map((d, i) => (
            <div key={i} className="flex items-center gap-3">
              <label className="flex w-20 items-center gap-2 text-sm font-medium"><Switch checked={d.enabled} onCheckedChange={(v) => set(i, { enabled: v })} />{DAYS[i]}</label>
              <Input type="time" value={d.start} disabled={!d.enabled} onChange={(e) => set(i, { start: e.target.value })} className="w-32" />
              <span className="text-muted-foreground">to</span>
              <Input type="time" value={d.end} disabled={!d.enabled} onChange={(e) => set(i, { end: e.target.value })} className="w-32" />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="gradient" disabled={pending} onClick={() => start(async () => {
            const r = await saveSchedule({ staff_id: member.id, days });
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })}>{pending && <Loader2 className="animate-spin" />} Save weekly hours</Button>
        </DialogFooter>

        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-semibold">Time off</p>
          {off.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming time off.</p> : off.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <span>{formatDateTime(t.starts_at, timezone)} → {formatDateTime(t.ends_at, timezone)}{t.reason ? ` · ${t.reason}` : ""}</span>
              <Button size="icon-sm" variant="ghost" onClick={() => start(async () => { const r = await removeTimeOff(t.id); if (!r.ok) toast.error(r.error); })}><Trash2 /></Button>
            </div>
          ))}
          <form className="grid grid-cols-2 gap-2 sm:grid-cols-4" action={(fd) => start(async () => {
            const r = await addTimeOff({
              staff_id: member.id, start_date: String(fd.get("start_date")), start_time: String(fd.get("start_time")),
              end_date: String(fd.get("end_date")), end_time: String(fd.get("end_time")), reason: String(fd.get("reason") ?? ""),
            });
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })}>
            <Input name="start_date" type="date" required /><Input name="start_time" type="time" defaultValue="00:00" required />
            <Input name="end_date" type="date" required /><Input name="end_time" type="time" defaultValue="23:59" required />
            <Input name="reason" placeholder="Reason (optional)" className="col-span-2 sm:col-span-3" />
            <Button type="submit" variant="outline" disabled={pending}><Plus /> Add</Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
