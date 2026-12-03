"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2, Play, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TestConsole } from "@/components/assistant/test-console";
import type { VoiceConfig } from "@/components/assistant/voice-call";
import { SlotPicker, type PickerService, type PickerStaff } from "@/components/slot-picker";
import { ALL_TOOLS } from "@/lib/ai/catalog";
import { testEmailAction, testGoogleAction, testTwilioAction } from "../integrations/actions";
import { runToolTest } from "./actions";

export interface Check { key: string; label: string; state: "ok" | "warn" | "fail"; detail: string; action?: "google" | "email" | "twilio" }

const tomorrow = () => new Date(new Date().getTime() + 86_400_000).toISOString().slice(0, 10);
const SAMPLE: Record<string, () => object> = {
  check_availability: () => ({ service_name: "Haircut", date: tomorrow() }),
  get_services: () => ({}),
  get_service_prices: () => ({ service_name: "Facial" }),
  check_staff_availability: () => ({ date: tomorrow() }),
  book_appointment: () => ({ service_name: "Haircut", date: tomorrow(), time: "15:00", customer_name: "Test Customer", customer_phone: "+923001234567", customer_confirmed: true }),
  reschedule_appointment: () => ({ booking_id: "BK-XXXXXXXX", phone: "+923001234567", new_date: tomorrow(), new_time: "16:00", customer_confirmed: true }),
  cancel_appointment: () => ({ booking_id: "BK-XXXXXXXX", phone: "+923001234567", customer_confirmed: true }),
  get_booking_history: () => ({ phone: "+923001234567" }),
};

export function TestingLab({ assistants, selected, checks, services, staff }: {
  assistants: { id: string; name: string }[];
  selected: { id: string; name: string; voice: VoiceConfig };
  checks: Check[]; services: PickerService[]; staff: PickerStaff[];
}) {
  const router = useRouter();
  return (
    <div className="space-y-6">
      <SystemChecks checks={checks} />
      <Tabs defaultValue="conversation" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="conversation">Conversation</TabsTrigger>
            <TabsTrigger value="availability">Availability</TabsTrigger>
            <TabsTrigger value="tools">Tool runner</TabsTrigger>
          </TabsList>
          <label className="flex items-center gap-2 text-sm">
            Assistant
            <NativeSelect className="w-48" value={selected.id} onChange={(e) => router.push(`/testing?assistant=${e.target.value}`)}>
              {assistants.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </NativeSelect>
          </label>
        </div>
        <TabsContent value="conversation">
          <TestConsole assistantId={selected.id} assistantName={selected.name} voice={selected.voice} />
        </TabsContent>
        <TabsContent value="availability">
          <Card>
            <CardHeader>
              <CardTitle>Availability test</CardTitle>
              <CardDescription>Exactly the slots the assistant would offer: business hours, staff schedules and time off, existing bookings, buffers and Google Calendar busy times.</CardDescription>
            </CardHeader>
            <CardContent>
              {services.length ? <SlotPicker services={services} staff={staff} onChange={() => undefined} /> : <p className="text-sm text-muted-foreground">Add an active service first.</p>}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tools"><ToolRunner assistantId={selected.id} /></TabsContent>
      </Tabs>
    </div>
  );
}

function SystemChecks({ checks }: { checks: Check[] }) {
  const [pending, start] = useTransition();
  const [running, setRunning] = useState<string | null>(null);
  const run = (key: string, fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    setRunning(key);
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? "Passed"); else toast.error(r.error ?? "Failed", { duration: 10000 });
      setRunning(null);
    });
  };
  const fns = { google: testGoogleAction, email: testEmailAction, twilio: testTwilioAction };
  const label = { google: "Test calendar", email: "Send test email", twilio: "Verify number" };
  return (
    <Card>
      <CardHeader><CardTitle>System checks</CardTitle><CardDescription>Configuration status. Use the buttons to run live checks against each provider.</CardDescription></CardHeader>
      <CardContent className="grid gap-2 md:grid-cols-2">
        {checks.map((c) => (
          <div key={c.key} className="flex items-start justify-between gap-3 rounded-xl border p-3">
            <div className="flex gap-2">
              {c.state === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : c.state === "warn" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />}
              <div>
                <p className="text-sm font-medium">{c.label} <span className="sr-only">{c.state}</span></p>
                <p className="text-xs text-muted-foreground">{c.detail}</p>
              </div>
            </div>
            {c.action && (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(c.key, fns[c.action!])}>
                {running === c.key && <Loader2 className="animate-spin" />} {label[c.action]}
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ToolRunner({ assistantId }: { assistantId: string }) {
  const [tool, setTool] = useState<string>(ALL_TOOLS[0].name);
  const [input, setInput] = useState(() => JSON.stringify(SAMPLE[ALL_TOOLS[0].name]!(), null, 2));
  const [result, setResult] = useState<{ output: unknown; isError: boolean } | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tool runner</CardTitle>
        <CardDescription>Runs a single assistant tool against your live data in <b>dry-run</b>: lookups are real; booking, rescheduling and cancelling are simulated and change nothing.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          <Field label="Tool">
            <NativeSelect value={tool} onChange={(e) => { setTool(e.target.value); setInput(JSON.stringify(SAMPLE[e.target.value]!(), null, 2)); setResult(null); }}>
              {ALL_TOOLS.map((t) => <option key={t.name} value={t.name}>{t.label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Input (JSON)"><Textarea rows={10} className="font-mono text-xs" value={input} onChange={(e) => setInput(e.target.value)} /></Field>
          <Button variant="gradient" disabled={pending} onClick={() => start(async () => {
            const r = await runToolTest(assistantId, tool, input);
            if (r.ok) setResult(r.data); else { toast.error(r.error); setResult(null); }
          })}>{pending ? <Loader2 className="animate-spin" /> : <Play />} Run (dry run)</Button>
        </div>
        <div className="grid content-start gap-2">
          <p className="flex items-center gap-2 text-sm font-medium">Output {result && <Badge variant={result.isError || (result.output as { ok?: boolean })?.ok === false ? "danger" : "success"}>{result.isError ? "error" : (result.output as { ok?: boolean })?.ok === false ? "failed" : "ok"}</Badge>}</p>
          <pre className="min-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-3 text-xs text-slate-100">{result ? JSON.stringify(result.output, null, 2) : "Run a tool to see its output."}</pre>
        </div>
      </CardContent>
    </Card>
  );
}
