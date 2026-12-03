"use client";
import { useCallback, useState } from "react";
import { MessageSquare, Mic } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ChatPanel } from "./chat-panel";
import { VoiceCall, type VoiceConfig } from "./voice-call";
import type { ToolTrace } from "./use-assistant-session";

/** Admin test console: text or browser-voice conversation with a dry-run switch and live tool trace. */
export function TestConsole({ assistantId, assistantName, voice }: { assistantId: string; assistantName: string; voice: VoiceConfig }) {
  const [dryRun, setDryRun] = useState(true);
  const [mode, setMode] = useState<"chat" | "voice">("chat");
  const [tools, setTools] = useState<ToolTrace[]>([]);
  const onTools = useCallback((t: ToolTrace[]) => setTools(t), []);
  const startUrl = `/api/assistants/${assistantId}/test/start`;
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(["chat", "voice"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setTools([]); }} className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", mode === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground")}>
              {m === "chat" ? <MessageSquare className="size-4" /> : <Mic className="size-4" />} {m === "chat" ? "Text chat" : "Voice call"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={dryRun} onCheckedChange={(v) => { setDryRun(v); setTools([]); }} />
          Dry run (simulate bookings)
        </label>
      </div>
      <p className={cn("rounded-lg px-3 py-2 text-sm", dryRun ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-900")}>
        {dryRun
          ? "Dry run: availability is checked against your real schedule and calendar, but bookings, reschedules and cancellations are only simulated. No appointments, calendar events or notifications are created."
          : "Live mode: confirmed bookings WILL create real appointments, Google Calendar events and customer notifications. Use a test phone number and cancel afterwards."}
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {mode === "chat" ? (
          <ChatPanel key={`chat-${assistantId}-${dryRun}`} startUrl={startUrl} startBody={{ dryRun, channel: "chat" }} assistantName={assistantName} onTools={onTools} className="h-[600px]" />
        ) : (
          <VoiceCall key={`voice-${assistantId}-${dryRun}`} startUrl={startUrl} startBody={{ dryRun }} assistantName={assistantName}
            voice={voice} onTools={onTools} />
        )}
        <Card className="max-h-[600px] gap-3 overflow-hidden">
          <CardHeader><CardTitle className="text-base">Tool calls</CardTitle><CardDescription>What the assistant executed in this session.</CardDescription></CardHeader>
          <CardContent className="space-y-2 overflow-y-auto">
            {tools.length === 0 ? <p className="text-sm text-muted-foreground">No tool calls yet. Ask about availability or prices.</p> : tools.map((t, i) => (
              <details key={i} className="rounded-lg border p-2 text-xs">
                <summary className="flex cursor-pointer items-center justify-between gap-2">
                  <code className="font-medium">{t.name}</code>
                  <Badge variant={t.ok ? "success" : "danger"}>{t.ok ? "ok" : "failed"}</Badge>
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted p-2">{JSON.stringify({ input: t.input, output: t.output }, null, 2)}</pre>
              </details>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
