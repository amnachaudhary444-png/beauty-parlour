"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Building2, Bell, CalendarClock, Clock, Loader2, Phone, Save, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { Avatar, Field } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Role, Salon, SalonSettings } from "@/lib/types";
import {
  changeMemberRole, inviteMember, removeMember, saveBookingRules, saveBusinessHours, saveNotificationSettings,
  savePhoneSettings, saveSalonProfile,
} from "./actions";

export interface TeamMember { id: string; full_name: string | null; role: Role; email: string | null; invited: boolean }
type Result = { ok: true; message?: string } | { ok: false; error: string };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function useSave() {
  const [pending, start] = useTransition();
  const save = (fn: () => Promise<Result>) => start(async () => {
    const r = await fn();
    if (r.ok) toast.success(r.message ?? "Saved"); else toast.error(r.error);
  });
  return { pending, save };
}

function SaveButton({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <div className="flex justify-end border-t pt-4">
      <Button variant="gradient" disabled={pending} onClick={onClick}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save</Button>
    </div>
  );
}

export function SettingsView(props: {
  salon: Salon; settings: SalonSettings; assistants: { id: string; name: string; phone_enabled: boolean; is_active: boolean }[];
  team: TeamMember[]; currentUserId: string; role: Role; canManage: boolean; timezones: string[];
}) {
  const tabs = [
    { v: "salon", l: "Salon", I: Building2 },
    { v: "hours", l: "Business hours", I: Clock },
    { v: "booking", l: "Booking rules", I: CalendarClock },
    { v: "notifications", l: "Notifications", I: Bell },
    { v: "phone", l: "Phone & consent", I: Phone },
    { v: "team", l: "Team", I: Users },
  ];
  return (
    <Tabs defaultValue="salon" className="space-y-4">
      <TabsList className="h-auto flex-wrap justify-start">
        {tabs.map((t) => <TabsTrigger key={t.v} value={t.v} className="gap-1.5"><t.I className="size-4" /> {t.l}</TabsTrigger>)}
      </TabsList>
      <TabsContent value="salon"><SalonTab {...props} /></TabsContent>
      <TabsContent value="hours"><HoursTab {...props} /></TabsContent>
      <TabsContent value="booking"><BookingTab {...props} /></TabsContent>
      <TabsContent value="notifications"><NotificationsTab {...props} /></TabsContent>
      <TabsContent value="phone"><PhoneTab {...props} /></TabsContent>
      <TabsContent value="team"><TeamTab {...props} /></TabsContent>
    </Tabs>
  );
}

function SalonTab({ salon, canManage, timezones }: { salon: Salon; canManage: boolean; timezones: string[] }) {
  const [f, setF] = useState({ name: salon.name, timezone: salon.timezone, currency: salon.currency, phone: salon.phone ?? "", email: salon.email ?? "", address: salon.address ?? "" });
  const { pending, save } = useSave();
  return (
    <Card>
      <CardHeader><CardTitle>Salon profile</CardTitle><CardDescription>Shown to customers and used by the assistant.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <fieldset disabled={!canManage} className="grid gap-4 md:grid-cols-2">
          <Field label="Salon name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} /></Field>
          <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Address"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Time zone" hint="All availability is computed in this time zone.">
            <NativeSelect value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{timezones.map((t) => <option key={t}>{t}</option>)}</NativeSelect>
          </Field>
          <Field label="Currency"><Input value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} maxLength={3} /></Field>
        </fieldset>
        {canManage && <SaveButton pending={pending} onClick={() => save(() => saveSalonProfile(f))} />}
      </CardContent>
    </Card>
  );
}

function HoursTab({ settings, canManage }: { settings: SalonSettings; canManage: boolean }) {
  const [hours, setHours] = useState(() => {
    const h = { ...settings.business_hours };
    for (let i = 0; i < 7; i++) h[String(i)] ??= { open: "10:00", close: "20:00", closed: true };
    return h;
  });
  const { pending, save } = useSave();
  const set = (d: number, patch: Partial<{ open: string; close: string; closed: boolean }>) =>
    setHours((h) => ({ ...h, [String(d)]: { ...h[String(d)]!, ...patch } }));
  return (
    <Card>
      <CardHeader><CardTitle>Business hours</CardTitle><CardDescription>The assistant never offers times outside these hours. Staff schedules narrow them further.</CardDescription></CardHeader>
      <CardContent className="grid gap-3">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const h = hours[String(d)]!;
          return (
            <div key={d} className="grid grid-cols-[110px_auto_1fr] items-center gap-3 sm:grid-cols-[140px_auto_1fr]">
              <span className="text-sm font-medium">{DAYS[d]}</span>
              <Switch disabled={!canManage} checked={!h.closed} onCheckedChange={(v) => set(d, { closed: !v })} aria-label={`${DAYS[d]} open`} />
              {h.closed ? <span className="text-sm text-muted-foreground">Closed</span> : (
                <div className="flex items-center gap-2">
                  <Input type="time" className="w-32" disabled={!canManage} value={h.open} onChange={(e) => set(d, { open: e.target.value })} />
                  <span className="text-muted-foreground">to</span>
                  <Input type="time" className="w-32" disabled={!canManage} value={h.close} onChange={(e) => set(d, { close: e.target.value })} />
                </div>
              )}
            </div>
          );
        })}
        {canManage && <SaveButton pending={pending} onClick={() => save(() => saveBusinessHours(hours as never))} />}
      </CardContent>
    </Card>
  );
}

function BookingTab({ settings, canManage }: { settings: SalonSettings; canManage: boolean }) {
  const [f, setF] = useState({
    slot_interval_minutes: settings.slot_interval_minutes, buffer_minutes: settings.buffer_minutes,
    min_notice_minutes: settings.min_notice_minutes, max_advance_days: settings.max_advance_days,
    cancellation_policy: settings.cancellation_policy, require_calendar_sync: settings.require_calendar_sync,
    calendar_events_block_all_staff: settings.calendar_events_block_all_staff,
  });
  const { pending, save } = useSave();
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) });
  return (
    <Card>
      <CardHeader><CardTitle>Booking rules</CardTitle><CardDescription>Applied identically to the dashboard, chat, voice and phone bookings.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <fieldset disabled={!canManage} className="grid gap-4 md:grid-cols-2">
          <Field label="Slot interval (minutes)" hint="How often start times are offered."><Input type="number" min={5} max={240} value={f.slot_interval_minutes} onChange={num("slot_interval_minutes")} /></Field>
          <Field label="Buffer between appointments (minutes)"><Input type="number" min={0} max={120} value={f.buffer_minutes} onChange={num("buffer_minutes")} /></Field>
          <Field label="Minimum notice (minutes)" hint="Earliest a booking can start from now."><Input type="number" min={0} max={10080} value={f.min_notice_minutes} onChange={num("min_notice_minutes")} /></Field>
          <Field label="Book up to (days ahead)"><Input type="number" min={1} max={365} value={f.max_advance_days} onChange={num("max_advance_days")} /></Field>
          <Field label="Cancellation policy" className="md:col-span-2" hint="The assistant shares this with customers."><Textarea rows={2} value={f.cancellation_policy} onChange={(e) => setF({ ...f, cancellation_policy: e.target.value })} /></Field>
          <label className="flex items-start justify-between gap-4 rounded-xl border p-4 md:col-span-2">
            <span><span className="block text-sm font-medium">Require Google Calendar sync</span><span className="text-sm text-muted-foreground">When on, no booking is confirmed unless its calendar event is created. When off, bookings are saved in the app if the calendar is not connected.</span></span>
            <Switch checked={f.require_calendar_sync} onCheckedChange={(v) => setF({ ...f, require_calendar_sync: v })} />
          </label>
          <label className="flex items-start justify-between gap-4 rounded-xl border p-4 md:col-span-2">
            <span><span className="block text-sm font-medium">Calendar events block all staff</span><span className="text-sm text-muted-foreground">Treat any busy time on the salon calendar (not created by this app) as unavailable for everyone — e.g. holidays or private events.</span></span>
            <Switch checked={f.calendar_events_block_all_staff} onCheckedChange={(v) => setF({ ...f, calendar_events_block_all_staff: v })} />
          </label>
        </fieldset>
        {canManage && <SaveButton pending={pending} onClick={() => save(() => saveBookingRules(f))} />}
      </CardContent>
    </Card>
  );
}

function NotificationsTab({ settings, canManage }: { settings: SalonSettings; canManage: boolean }) {
  const [f, setF] = useState({ email_notifications_enabled: settings.email_notifications_enabled, reminder_hours_before: settings.reminder_hours_before });
  const { pending, save } = useSave();
  return (
    <Card>
      <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Messages are only marked as sent after the provider accepts them. Configure providers under Integrations.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <fieldset disabled={!canManage} className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-xl border p-4 md:col-span-2">
            <span><span className="block text-sm font-medium">Customer email notifications</span><span className="text-sm text-muted-foreground">Confirmations, reschedules, cancellations and reminders.</span></span>
            <Switch checked={f.email_notifications_enabled} onCheckedChange={(v) => setF({ ...f, email_notifications_enabled: v })} />
          </label>
          <Field label="Send reminders (hours before)" hint="Sent by the reminder job (/api/cron/reminders)."><Input type="number" min={1} max={168} value={f.reminder_hours_before} onChange={(e) => setF({ ...f, reminder_hours_before: Number(e.target.value) })} /></Field>
        </fieldset>
        {canManage && <SaveButton pending={pending} onClick={() => save(() => saveNotificationSettings(f))} />}
      </CardContent>
    </Card>
  );
}

function PhoneTab({ settings, assistants, canManage }: { settings: SalonSettings; assistants: { id: string; name: string; phone_enabled: boolean; is_active: boolean }[]; canManage: boolean }) {
  const [f, setF] = useState({
    twilio_phone_number: settings.twilio_phone_number ?? "", default_phone_assistant_id: settings.default_phone_assistant_id ?? "",
    call_recording_enabled: settings.call_recording_enabled, call_consent_message: settings.call_consent_message,
  });
  const { pending, save } = useSave();
  const selected = assistants.find((a) => a.id === f.default_phone_assistant_id);
  return (
    <Card>
      <CardHeader><CardTitle>Phone & consent</CardTitle><CardDescription>Calls to your Twilio number are answered by the selected assistant.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <fieldset disabled={!canManage} className="grid gap-4 md:grid-cols-2">
          <Field label="Twilio phone number" hint="International format, e.g. +14155550123"><Input value={f.twilio_phone_number} onChange={(e) => setF({ ...f, twilio_phone_number: e.target.value })} /></Field>
          <Field label="Assistant that answers calls">
            <NativeSelect value={f.default_phone_assistant_id} onChange={(e) => setF({ ...f, default_phone_assistant_id: e.target.value })}>
              <option value="">First active phone-enabled assistant</option>
              {assistants.map((a) => <option key={a.id} value={a.id}>{a.name}{!a.phone_enabled ? " (phone disabled)" : !a.is_active ? " (paused)" : ""}</option>)}
            </NativeSelect>
          </Field>
          {selected && (!selected.phone_enabled || !selected.is_active) && (
            <p className="text-sm text-amber-700 md:col-span-2">{selected.name} will not answer calls until it is active and phone calls are enabled in its Persona tab.</p>
          )}
          <Field label="Consent & AI disclosure message" className="md:col-span-2" hint="Played at the start of every call, before the assistant speaks.">
            <Textarea rows={2} value={f.call_consent_message} maxLength={500} onChange={(e) => setF({ ...f, call_consent_message: e.target.value })} />
          </Field>
          <label className="flex items-start justify-between gap-4 rounded-xl border p-4 md:col-span-2">
            <span><span className="block text-sm font-medium">Record calls</span><span className="text-sm text-muted-foreground">Audio is recorded by Twilio. Check the call-recording consent laws that apply to you; the consent message must mention recording.</span></span>
            <Switch checked={f.call_recording_enabled} onCheckedChange={(v) => setF({ ...f, call_recording_enabled: v })} />
          </label>
        </fieldset>
        {canManage && <SaveButton pending={pending} onClick={() => save(() => savePhoneSettings(f))} />}
      </CardContent>
    </Card>
  );
}

function TeamTab({ team, currentUserId, role, canManage }: { team: TeamMember[]; currentUserId: string; role: Role; canManage: boolean }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ email: "", full_name: "", role: "staff" as "admin" | "staff" });
  const { pending, save } = useSave();
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div><CardTitle>Team</CardTitle><CardDescription>Owners and admins manage the salon; staff have read-only access.</CardDescription></div>
        {canManage && <Button variant="gradient" size="sm" onClick={() => setOpen(true)}><UserPlus /> Invite</Button>}
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {team.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                <Avatar name={m.full_name ?? m.email} />
                <div>
                  <p className="text-sm font-medium">{m.full_name ?? "—"}{m.id === currentUserId && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</p>
                  <p className="text-xs text-muted-foreground">{m.email ?? ""}{m.invited && " · invitation pending"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {role === "owner" && m.role !== "owner" ? (
                  <NativeSelect className="h-8 w-28" value={m.role} disabled={pending} onChange={(e) => save(() => changeMemberRole(m.id, e.target.value as "admin" | "staff"))}>
                    <option value="admin">Admin</option><option value="staff">Staff</option>
                  </NativeSelect>
                ) : <Badge variant={m.role === "owner" ? "default" : "secondary"} className="capitalize">{m.role}</Badge>}
                {canManage && m.role !== "owner" && m.id !== currentUserId && (role === "owner" || m.role === "staff") && (
                  <Button size="icon-sm" variant="ghost" title="Remove" disabled={pending} onClick={() => save(() => removeMember(m.id))}><Trash2 className="text-rose-600" /></Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite a team member</DialogTitle><DialogDescription>They receive an email to set their password and join this salon.</DialogDescription></DialogHeader>
          <div className="grid gap-4">
            <Field label="Full name"><Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Role">
              <NativeSelect value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as "admin" | "staff" })}>
                <option value="staff">Staff (read-only)</option>
                {role === "owner" && <option value="admin">Admin (can manage)</option>}
              </NativeSelect>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="gradient" disabled={pending || !f.email || !f.full_name} onClick={() => save(async () => {
              const r = await inviteMember(f);
              if (r.ok) { setOpen(false); setF({ email: "", full_name: "", role: "staff" }); }
              return r;
            })}>{pending && <Loader2 className="animate-spin" />} Send invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
