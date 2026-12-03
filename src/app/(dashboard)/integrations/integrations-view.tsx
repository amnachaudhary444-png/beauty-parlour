"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CalendarDays, CheckCircle2, Copy, Loader2, Plug, RefreshCw, Unplug, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import type { GoogleIntegrationStatus } from "@/lib/google/calendar";
import { disconnectGoogleAction, listCalendarsAction, selectCalendarAction, testEmailAction, testGoogleAction, testTwilioAction } from "./actions";

export interface EnvIntegration {
  key: string;
  name: string;
  description: string;
  configured: boolean;
  vars: string[];
  optional?: boolean;
  details?: [string, string][];
  testable?: "twilio" | "email";
}

function StatusBadge({ state }: { state: "connected" | "configured" | "missing" | "error" | "optional" }) {
  const map = {
    connected: { v: "success", t: "Connected", I: CheckCircle2 },
    configured: { v: "info", t: "Credentials set", I: CheckCircle2 },
    missing: { v: "warning", t: "Not configured", I: AlertTriangle },
    optional: { v: "secondary", t: "Optional · not set", I: XCircle },
    error: { v: "danger", t: "Needs attention", I: XCircle },
  } as const;
  const m = map[state];
  return <Badge variant={m.v}><m.I className="size-3" /> {m.t}</Badge>;
}

export function IntegrationsView({
  google, googleRedirectUri, requireCalendarSync, flash, items, canManage,
}: {
  google: GoogleIntegrationStatus; googleRedirectUri: string; requireCalendarSync: boolean;
  flash: { status: string; reason?: string } | null; items: EnvIntegration[]; canManage: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [calendars, setCalendars] = useState<{ id: string; name: string; primary: boolean }[] | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    if (flash.status === "connected") toast.success("Google Calendar connected");
    else toast.error(flash.reason ?? "Google connection failed");
    router.replace("/integrations");
  }, [flash, router]);

  const run = (key: string, fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    setTesting(key);
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? "Done"); else toast.error(r.error ?? "Failed", { duration: 10000 });
      setTesting(null);
    });
  };

  const gState = !google.configured ? "missing" : google.connected ? "connected" : google.status === "error" ? "error" : "missing";

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><CalendarDays className="size-5" /></span>
            <div>
              <CardTitle>Google Calendar</CardTitle>
              <CardDescription>Busy times block availability; every booking, reschedule and cancellation syncs to your calendar.</CardDescription>
            </div>
          </div>
          <StatusBadge state={gState} />
        </CardHeader>
        <CardContent className="space-y-4">
          {!google.configured ? (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Server credentials missing</p>
              <p>Create an OAuth client (Web application) in Google Cloud Console with the Calendar API enabled, then set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code>. Authorised redirect URI:</p>
              <CopyLine value={googleRedirectUri} />
            </div>
          ) : google.connected ? (
            <>
              <dl className="grid gap-2 text-sm sm:grid-cols-3">
                <div><dt className="text-muted-foreground">Account</dt><dd className="font-medium">{google.googleEmail ?? "—"}</dd></div>
                <div><dt className="text-muted-foreground">Calendar</dt><dd className="font-medium">{google.calendarName ?? google.calendarId ?? "Primary"}</dd></div>
                <div><dt className="text-muted-foreground">Last successful sync</dt><dd className="font-medium">{google.lastSyncedAt ? new Date(google.lastSyncedAt).toLocaleString() : "Not yet"}</dd></div>
              </dl>
              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  {calendars ? (
                    <NativeSelect className="w-64" defaultValue={google.calendarId ?? ""} onChange={(e) => run("cal", () => selectCalendarAction(e.target.value))}>
                      {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}{c.primary ? " (primary)" : ""}</option>)}
                    </NativeSelect>
                  ) : (
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => { setTesting("list"); start(async () => {
                      const r = await listCalendarsAction();
                      if (r.ok) setCalendars(r.data); else toast.error(r.error);
                      setTesting(null);
                    }); }}>{testing === "list" && <Loader2 className="animate-spin" />} Change calendar</Button>
                  )}
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => run("google", testGoogleAction)}>
                    {testing === "google" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Test connection
                  </Button>
                  <Button variant="ghost" size="sm" className="text-rose-600" disabled={pending} onClick={() => run("disc", disconnectGoogleAction)}><Unplug /> Disconnect</Button>
                </div>
              )}
            </>
          ) : (
            <>
              {google.status === "error" && google.lastError && (
                <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{google.lastError}</p>
              )}
              <p className="text-sm text-muted-foreground">
                {requireCalendarSync
                  ? "Bookings are blocked until Google Calendar is connected (you can change this in Settings → Booking rules)."
                  : "Bookings are saved in the app only until you connect."}
              </p>
              {canManage && <Button variant="gradient" asChild><a href="/api/integrations/google/connect"><Plug /> {google.status === "error" ? "Reconnect" : "Connect"} Google Calendar</a></Button>}
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((i) => (
          <Card key={i.key}>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base">{i.name}</CardTitle>
                <CardDescription>{i.description}</CardDescription>
              </div>
              <StatusBadge state={i.configured ? "configured" : i.optional ? "optional" : "missing"} />
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">Environment variables: {i.vars.map((v) => <code key={v} className="mr-1 rounded bg-muted px-1 py-0.5 text-xs">{v}</code>)}</p>
              {i.details && (
                <dl className="space-y-2">
                  {i.details.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      {v.startsWith("http") || v.startsWith("wss") ? <CopyLine value={v} /> : <dd>{v}</dd>}
                    </div>
                  ))}
                </dl>
              )}
              {i.testable && canManage && (
                <Button variant="outline" size="sm" disabled={pending || !i.configured} onClick={() => run(i.key, i.testable === "twilio" ? testTwilioAction : testEmailAction)}>
                  {testing === i.key && <Loader2 className="animate-spin" />} {i.testable === "twilio" ? "Verify Twilio setup" : "Send test email to me"}
                </Button>
              )}
              {i.configured && !i.testable && <p className="text-xs text-muted-foreground">Credentials are present; they are verified on first use.</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function CopyLine({ value }: { value: string }) {
  return (
    <div className="mt-1 flex items-center gap-2 rounded-md border bg-background px-2 py-1">
      <code className="flex-1 truncate text-xs">{value}</code>
      <button type="button" aria-label="Copy" onClick={async () => { await navigator.clipboard.writeText(value); toast.success("Copied"); }}><Copy className="size-3.5 text-muted-foreground" /></button>
    </div>
  );
}
