"use client";
import Link from "next/link";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowLeft, BarChart3, Bot, BookOpen, CheckCircle2, ClipboardList, Copy, FlaskConical,
  Loader2, MessageSquare, Mic, Save, Settings2, Sparkles, Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState, Field } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookingOutcomeBadge, StatCard } from "@/components/status";
import { GroupedBarChart, SimpleBarChart } from "@/components/charts";
import { ReadOnlyNotice } from "@/components/layout/page-header";
import { ChatPanel } from "@/components/assistant/chat-panel";
import { VoiceCall } from "@/components/assistant/voice-call";
import type { ToolTrace } from "@/components/assistant/use-assistant-session";
import { ALL_TOOLS } from "@/lib/ai/catalog";
import { SUPPORTED_MODELS } from "@/lib/ai/catalog";
import type { Assistant, AssistantConfiguration, Conversation, DataFieldKey, KnowledgeEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { saveDataFields, saveModelVoice, savePersona, saveTools, setAssistantActive } from "../actions";

export interface AssistantAnalytics {
  total: number;
  booked: number;
  rescheduled: number;
  cancelled: number;
  failed: number;
  avgDuration: number | null;
  avgRating: number | null;
  byChannel: { label: string; total: number; booked: number }[];
  daily: { label: string; value: number }[];
}

interface Props {
  assistant: Assistant;
  config: AssistantConfiguration;
  conversations: Conversation[];
  knowledge: Pick<KnowledgeEntry, "id" | "category" | "title" | "is_active">[];
  analytics: AssistantAnalytics;
  canManage: boolean;
  integrations: { anthropic: boolean; elevenlabs: boolean; deepgram: boolean; twilio: boolean };
}

const TABS = [
  { value: "persona", label: "Persona", icon: Sparkles },
  { value: "model", label: "Model & Voice", icon: Settings2 },
  { value: "conversation", label: "Conversations", icon: MessageSquare },
  { value: "tools", label: "Tools", icon: Wrench },
  { value: "knowledge", label: "Knowledge Base", icon: BookOpen },
  { value: "data", label: "Data Collection", icon: ClipboardList },
  { value: "analytics", label: "Analytics", icon: BarChart3 },
  { value: "testing", label: "Testing", icon: FlaskConical },
] as const;

export function AssistantEditor(props: Props) {
  const { assistant, canManage } = props;
  const [active, setActive] = useState(assistant.is_active);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-6">
      <Link href="/assistants" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> All assistants</Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-6" /></span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{assistant.name}</h1>
            <p className="text-sm text-muted-foreground">{assistant.role}</p>
          </div>
          <Badge variant={active ? "success" : "secondary"}>{active ? "Active" : "Paused"}</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={async () => {
            await navigator.clipboard.writeText(`${window.location.origin}/chat/${assistant.id}`);
            toast.success("Public chat link copied");
          }}><Copy /> Copy chat link</Button>
          {canManage && (
            <label className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
              <Switch checked={active} disabled={pending} onCheckedChange={(v) => start(async () => {
                const r = await setAssistantActive(assistant.id, v);
                if (r.ok) { setActive(v); toast.success(r.message); } else toast.error(r.error);
              })} />
              {active ? "Live for customers" : "Paused"}
            </label>
          )}
        </div>
      </div>
      <ReadOnlyNotice canManage={canManage} />
      {!props.integrations.anthropic && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          ANTHROPIC_API_KEY is not set on the server, so this assistant cannot answer yet. Add it to your environment and redeploy.
        </p>
      )}

      <Tabs defaultValue="persona" className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="gap-1.5"><t.icon className="size-4" /> {t.label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="persona"><PersonaTab {...props} /></TabsContent>
        <TabsContent value="model"><ModelTab {...props} /></TabsContent>
        <TabsContent value="conversation"><ConversationsTab {...props} /></TabsContent>
        <TabsContent value="tools"><ToolsTab {...props} /></TabsContent>
        <TabsContent value="knowledge"><KnowledgeTab {...props} /></TabsContent>
        <TabsContent value="data"><DataTab {...props} /></TabsContent>
        <TabsContent value="analytics"><AnalyticsTab {...props} /></TabsContent>
        <TabsContent value="testing"><TestingTab {...props} /></TabsContent>
      </Tabs>
    </div>
  );
}

function SaveBar({ pending, disabled, onSave }: { pending: boolean; disabled?: boolean; onSave: () => void }) {
  return (
    <div className="flex justify-end border-t pt-4">
      <Button variant="gradient" disabled={pending || disabled} onClick={onSave}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
      </Button>
    </div>
  );
}

/* ----------------------------- A. Persona ----------------------------- */
function PersonaTab({ assistant, canManage }: Props) {
  const [f, setF] = useState({
    name: assistant.name, role: assistant.role, personality: assistant.personality,
    communication_style: assistant.communication_style, language: assistant.language,
    welcome_message: assistant.welcome_message, system_instructions: assistant.system_instructions,
    business_description: assistant.business_description, chat_enabled: assistant.chat_enabled,
    voice_enabled: assistant.voice_enabled, phone_enabled: assistant.phone_enabled,
  });
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Persona</CardTitle>
        <CardDescription>How the assistant introduces itself and speaks to customers.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <fieldset disabled={!canManage} className="grid gap-4 md:grid-cols-2">
          <Field label="Assistant name"><Input value={f.name} maxLength={60} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Role"><Input value={f.role} maxLength={80} onChange={(e) => set("role", e.target.value)} /></Field>
          <Field label="Language">
            <NativeSelect value={f.language} onChange={(e) => set("language", e.target.value as Assistant["language"])}>
              <option value="en-ur">English + Urdu (reply in the customer&apos;s language)</option>
              <option value="en">English</option>
              <option value="ur">Urdu</option>
            </NativeSelect>
          </Field>
          <Field label="Communication style" hint="e.g. Warm, concise, professional"><Input value={f.communication_style} maxLength={1000} onChange={(e) => set("communication_style", e.target.value)} /></Field>
          <Field label="Personality" className="md:col-span-2"><Textarea rows={2} value={f.personality} maxLength={1000} onChange={(e) => set("personality", e.target.value)} /></Field>
          <Field label="Welcome message" className="md:col-span-2" hint="The first message customers see or hear."><Textarea rows={2} value={f.welcome_message} maxLength={600} onChange={(e) => set("welcome_message", e.target.value)} /></Field>
          <Field label="Business description" className="md:col-span-2"><Textarea rows={3} value={f.business_description} maxLength={4000} onChange={(e) => set("business_description", e.target.value)} /></Field>
          <Field label="Additional instructions" className="md:col-span-2" hint="Extra rules for this assistant. The booking safety rules are always applied and cannot be overridden here.">
            <Textarea rows={5} value={f.system_instructions} maxLength={8000} onChange={(e) => set("system_instructions", e.target.value)} />
          </Field>
          <div className="grid gap-3 rounded-xl border p-4 md:col-span-2 sm:grid-cols-3">
            {([["chat_enabled", "Website chat", MessageSquare], ["voice_enabled", "Browser voice", Mic], ["phone_enabled", "Phone calls", Bot]] as const).map(([k, label, Icon]) => (
              <label key={k} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2"><Icon className="size-4 text-muted-foreground" /> {label}</span>
                <Switch checked={f[k]} onCheckedChange={(v) => set(k, v)} />
              </label>
            ))}
          </div>
        </fieldset>
        {canManage && (
          <SaveBar pending={pending} onSave={() => start(async () => {
            const r = await savePersona(assistant.id, f);
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })} />
        )}
      </CardContent>
    </Card>
  );
}

/* --------------------------- B. Model & Voice -------------------------- */
const VOICE_LANGS = [
  { id: "en-US", label: "English (US)" },
  { id: "en-GB", label: "English (UK)" },
  { id: "en-IN", label: "English (India)" },
  { id: "ur-PK", label: "Urdu (Pakistan)" },
  { id: "ur-IN", label: "Urdu (India)" },
];

function ProviderStatus({ ok, label }: { ok: boolean; label: string }) {
  return ok
    ? <span className="flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="size-3.5" /> {label} key configured</span>
    : <span className="flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="size-3.5" /> {label} key not set — this option will not work</span>;
}

function ModelTab({ assistant, config, canManage, integrations }: Props) {
  const [f, setF] = useState({
    ai_model: config.ai_model, effort: config.effort, voice_provider: config.voice_provider, voice_id: config.voice_id ?? "",
    stt_provider: config.stt_provider, tts_provider: config.tts_provider, speaking_speed: config.speaking_speed,
    voice_language: config.voice_language,
  });
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>AI model</CardTitle>
          <CardDescription>Anthropic Claude powers the conversation and tool use.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <fieldset disabled={!canManage} className="grid gap-4">
            <Field label="Provider"><Input value="Anthropic Claude" disabled /></Field>
            <Field label="Model">
              <NativeSelect value={f.ai_model} onChange={(e) => set("ai_model", e.target.value)}>
                {SUPPORTED_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Reasoning effort" hint="Low keeps replies fast — best for live chat and calls. Higher effort helps with complex requests at the cost of latency.">
              <NativeSelect value={f.effort} onChange={(e) => set("effort", e.target.value as typeof f.effort)}>
                <option value="low">Low (fastest)</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </NativeSelect>
            </Field>
          </fieldset>
          <ProviderStatus ok={integrations.anthropic} label="Anthropic" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Voice</CardTitle>
          <CardDescription>Speech-to-text and text-to-speech for browser voice and phone calls.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-2">
            <Field label="Voice language">
              <NativeSelect value={f.voice_language} onChange={(e) => set("voice_language", e.target.value)}>
                {VOICE_LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label={`Speaking speed (${f.speaking_speed.toFixed(2)}×)`}>
              <input type="range" min={0.7} max={1.3} step={0.05} value={f.speaking_speed} onChange={(e) => set("speaking_speed", Number(e.target.value))} className="mt-2 accent-violet-600" />
            </Field>
            <Field label="Speech-to-text">
              <NativeSelect value={f.stt_provider} onChange={(e) => set("stt_provider", e.target.value as typeof f.stt_provider)}>
                <option value="browser">Browser speech recognition (web voice)</option>
                <option value="deepgram">Deepgram (phone media streams)</option>
                <option value="twilio">Twilio speech recognition (phone gather mode)</option>
              </NativeSelect>
            </Field>
            <Field label="Text-to-speech">
              <NativeSelect value={f.tts_provider} onChange={(e) => {
                const v = e.target.value as typeof f.tts_provider;
                setF((x) => ({ ...x, tts_provider: v, voice_provider: v === "elevenlabs" ? "elevenlabs" : "browser" }));
              }}>
                <option value="browser">Browser voices</option>
                <option value="elevenlabs">ElevenLabs</option>
                <option value="twilio">Twilio Say (phone)</option>
              </NativeSelect>
            </Field>
            {f.tts_provider === "elevenlabs" && (
              <Field label="ElevenLabs voice ID" className="sm:col-span-2" hint="Leave blank to use ELEVENLABS_DEFAULT_VOICE_ID.">
                <Input value={f.voice_id} maxLength={100} onChange={(e) => set("voice_id", e.target.value)} placeholder="e.g. 21m00Tcm4TlvDq8ikWAM" />
              </Field>
            )}
          </fieldset>
          <div className="space-y-1">
            {(f.tts_provider === "elevenlabs") && <ProviderStatus ok={integrations.elevenlabs} label="ElevenLabs" />}
            {f.stt_provider === "deepgram" && <ProviderStatus ok={integrations.deepgram} label="Deepgram" />}
            {f.stt_provider === "twilio" && <ProviderStatus ok={integrations.twilio} label="Twilio" />}
          </div>
          {canManage && (
            <SaveBar pending={pending} onSave={() => start(async () => {
              const r = await saveModelVoice(assistant.id, f);
              if (r.ok) toast.success(r.message); else toast.error(r.error);
            })} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ---------------------------- C. Conversations --------------------------- */
function ConversationsTab({ conversations }: Props) {
  if (!conversations.length) return <EmptyState icon={<MessageSquare />} title="No conversations yet" description="Conversations this assistant handles will appear here." />;
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Started</TableHead><TableHead>Customer</TableHead><TableHead>Channel</TableHead>
            <TableHead>Outcome</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Duration</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {conversations.map((c) => (
            <TableRow key={c.id}>
              <TableCell><Link className="font-medium hover:underline" href={`/conversations/${c.id}`}>{new Date(c.started_at).toLocaleString()}</Link></TableCell>
              <TableCell>{c.customer_name ?? <span className="text-muted-foreground">Unknown</span>}<p className="text-xs text-muted-foreground">{c.customer_phone}</p></TableCell>
              <TableCell className="capitalize">{c.channel}{c.is_test && <Badge variant="outline" className="ml-2">{c.dry_run ? "Test · dry run" : "Test · live"}</Badge>}</TableCell>
              <TableCell><BookingOutcomeBadge outcome={c.booking_status} /></TableCell>
              <TableCell className="capitalize">{c.status}</TableCell>
              <TableCell className="text-right">{c.duration_seconds != null ? `${Math.floor(c.duration_seconds / 60)}m ${c.duration_seconds % 60}s` : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/* ------------------------------- D. Tools ------------------------------- */
function ToolsTab({ assistant, config, canManage }: Props) {
  const [enabled, setEnabled] = useState<Set<string>>(new Set(config.enabled_tools));
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tools</CardTitle>
        <CardDescription>Actions the assistant can perform. Each tool runs against your live database and calendar.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {ALL_TOOLS.map((t) => (
          <label key={t.name} className="flex items-start justify-between gap-4 rounded-xl border p-4">
            <div>
              <p className="font-medium">{t.label}</p>
              <p className="text-sm text-muted-foreground">{t.description}</p>
              <code className="text-xs text-muted-foreground">{t.name}</code>
            </div>
            <Switch disabled={!canManage} checked={enabled.has(t.name)} onCheckedChange={(v) => setEnabled((s) => {
              const n = new Set(s); if (v) n.add(t.name); else n.delete(t.name); return n;
            })} />
          </label>
        ))}
        {!enabled.has("check_availability") && enabled.has("book_appointment") && (
          <p className="text-sm text-amber-700">Booking without the availability tool means the assistant cannot offer open times. Keep both enabled.</p>
        )}
        {canManage && (
          <SaveBar pending={pending} onSave={() => start(async () => {
            const r = await saveTools(assistant.id, [...enabled]);
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })} />
        )}
      </CardContent>
    </Card>
  );
}

/* --------------------------- E. Knowledge base --------------------------- */
function KnowledgeTab({ knowledge }: Props) {
  const activeCount = knowledge.filter((k) => k.is_active).length;
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Knowledge base</CardTitle>
          <CardDescription>The assistant answers questions only from these salon-wide entries ({activeCount} active), plus your live services, staff and hours.</CardDescription>
        </div>
        <Button variant="outline" size="sm" asChild><Link href="/knowledge-base">Manage entries</Link></Button>
      </CardHeader>
      <CardContent>
        {knowledge.length === 0 ? (
          <p className="text-sm text-muted-foreground">No entries yet. Add FAQs, policies, offers and contact details in the Knowledge Base.</p>
        ) : (
          <ul className="divide-y">
            {knowledge.map((k) => (
              <li key={k.id} className="flex items-center justify-between py-2 text-sm">
                <span>{k.title}</span>
                <span className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">{k.category.replace("_", " ")}</Badge>
                  <Badge variant={k.is_active ? "success" : "secondary"}>{k.is_active ? "Used" : "Hidden"}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/* --------------------------- F. Data collection --------------------------- */
const FIELDS: { key: DataFieldKey; label: string; locked: boolean }[] = [
  { key: "full_name", label: "Full name", locked: true },
  { key: "phone", label: "Phone number", locked: true },
  { key: "service", label: "Service", locked: true },
  { key: "preferred_date", label: "Preferred date", locked: true },
  { key: "preferred_time", label: "Preferred time", locked: true },
  { key: "email", label: "Email address", locked: false },
];

function DataTab({ assistant, config, canManage }: Props) {
  const [fields, setFields] = useState(() => {
    const d = { ...config.data_fields };
    for (const f of FIELDS) d[f.key] ??= { enabled: f.locked, required: f.locked };
    return d;
  });
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Data collection</CardTitle>
        <CardDescription>Information the assistant collects before confirming a booking. Fields needed to make a booking are always required.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 gap-y-3 text-sm">
          <span className="text-xs font-semibold uppercase text-muted-foreground">Field</span>
          <span className="text-xs font-semibold uppercase text-muted-foreground">Collect</span>
          <span className="text-xs font-semibold uppercase text-muted-foreground">Required</span>
          {FIELDS.map((f) => (
            <div key={f.key} className="contents">
              <span className="font-medium">{f.label}{f.locked && <span className="ml-2 text-xs text-muted-foreground">always required</span>}</span>
              <Switch disabled={!canManage || f.locked} checked={fields[f.key].enabled}
                onCheckedChange={(v) => setFields((x) => ({ ...x, [f.key]: { enabled: v, required: v ? x[f.key].required : false } }))} />
              <Switch disabled={!canManage || f.locked || !fields[f.key].enabled} checked={fields[f.key].required}
                onCheckedChange={(v) => setFields((x) => ({ ...x, [f.key]: { ...x[f.key], required: v } }))} />
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Email is needed to send email confirmations. If it is optional, the assistant asks once and accepts a skip.</p>
        {canManage && (
          <SaveBar pending={pending} onSave={() => start(async () => {
            const r = await saveDataFields(assistant.id, fields);
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })} />
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------ G. Analytics ------------------------------ */
function AnalyticsTab({ analytics: a }: Props) {
  const conv = a.total ? Math.round((a.booked / a.total) * 100) : 0;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Last 30 days · test conversations excluded.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Conversations" value={a.total} icon={<MessageSquare />} />
        <StatCard label="Bookings" value={a.booked} hint={`${conv}% conversion`} icon={<CheckCircle2 />} tone="emerald" />
        <StatCard label="Failed bookings" value={a.failed} hint={`${a.rescheduled} rescheduled · ${a.cancelled} cancelled`} icon={<AlertTriangle />} tone="rose" />
        <StatCard label="Avg. duration" value={a.avgDuration != null ? `${Math.floor(a.avgDuration / 60)}m ${a.avgDuration % 60}s` : "—"} hint={a.avgRating != null ? `Avg. rating ${a.avgRating}/5` : "No ratings yet"} icon={<BarChart3 />} tone="indigo" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Conversations per day</CardTitle></CardHeader>
          <CardContent>{a.total ? <SimpleBarChart data={a.daily} name="Conversations" /> : <p className="py-10 text-center text-sm text-muted-foreground">No conversations in this period.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">By channel</CardTitle></CardHeader>
          <CardContent>{a.total ? <GroupedBarChart data={a.byChannel} series={[{ key: "total", name: "Conversations" }, { key: "booked", name: "Bookings" }]} /> : <p className="py-10 text-center text-sm text-muted-foreground">No conversations in this period.</p>}</CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------- H. Testing ------------------------------- */
function TestingTab({ assistant, config, canManage }: Props) {
  const [dryRun, setDryRun] = useState(true);
  const [mode, setMode] = useState<"chat" | "voice">("chat");
  const [tools, setTools] = useState<ToolTrace[]>([]);
  const onTools = useCallback((t: ToolTrace[]) => setTools(t), []);
  if (!canManage) return <EmptyState icon={<FlaskConical />} title="Testing is for managers" description="Ask an owner or admin to test this assistant." />;
  const startUrl = `/api/assistants/${assistant.id}/test/start`;
  const voiceLang = assistant.language === "ur" && config.voice_language.startsWith("en") ? "ur-PK" : config.voice_language;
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
          <ChatPanel key={`chat-${dryRun}`} startUrl={startUrl} startBody={{ dryRun, channel: "chat" }} assistantName={assistant.name} onTools={onTools} className="h-[600px]" />
        ) : (
          <VoiceCall key={`voice-${dryRun}`} startUrl={startUrl} startBody={{ dryRun }} assistantName={assistant.name}
            voice={{ language: voiceLang, ttsProvider: config.tts_provider, speed: config.speaking_speed }} onTools={onTools} />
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
