import Link from "next/link";
import { Bot, MessageSquare, Mic, Phone } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import type { Assistant } from "@/lib/types";
import { SUPPORTED_MODELS } from "@/lib/ai/agent";
import { daysAgo } from "@/lib/time";
import { AssistantCardActions, NewAssistantButton } from "./assistant-list-actions";

export const metadata = { title: "AI Assistants" };

const LANG = { en: "English", ur: "Urdu", "en-ur": "English + Urdu" } as const;

export default async function AssistantsPage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const [{ data: assistants }, { data: configs }, { data: convs }] = await Promise.all([
    supabase.from("assistants").select("*").order("created_at"),
    supabase.from("assistant_configurations").select("assistant_id, ai_model"),
    supabase
      .from("conversations")
      .select("assistant_id, booking_status")
      .eq("is_test", false)
      .gte("started_at", daysAgo(30).toISOString())
      .limit(5000),
  ]);
  const list = (assistants ?? []) as Assistant[];
  const stats = new Map<string, { total: number; booked: number }>();
  for (const c of convs ?? []) {
    const s = stats.get(c.assistant_id) ?? { total: 0, booked: 0 };
    s.total++;
    if (c.booking_status === "booked") s.booked++;
    stats.set(c.assistant_id, s);
  }
  const modelOf = (id: string) => {
    const m = configs?.find((c) => c.assistant_id === id)?.ai_model;
    return SUPPORTED_MODELS.find((x) => x.id === m)?.label.split(" (")[0] ?? m ?? "—";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistants"
        description="Virtual receptionists that answer customers by chat, browser voice and phone, and book real appointments."
        actions={ctx.canManage ? <NewAssistantButton /> : null}
      />
      <ReadOnlyNotice canManage={ctx.canManage} />
      {list.length === 0 ? (
        <EmptyState icon={<Bot />} title="No assistants yet" description="Create an assistant to start taking bookings automatically." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => {
            const s = stats.get(a.id) ?? { total: 0, booked: 0 };
            return (
              <Card key={a.id} className="gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/assistants/${a.id}`} className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-5" /></span>
                    <div>
                      <p className="font-semibold hover:underline">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.role}</p>
                    </div>
                  </Link>
                  <Badge variant={a.is_active ? "success" : "secondary"}>{a.is_active ? "Active" : "Paused"}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="outline">{LANG[a.language]}</Badge>
                  <Badge variant="outline">{modelOf(a.id)}</Badge>
                  {a.chat_enabled && <Badge variant="info"><MessageSquare className="size-3" /> Chat</Badge>}
                  {a.voice_enabled && <Badge variant="info"><Mic className="size-3" /> Voice</Badge>}
                  {a.phone_enabled && <Badge variant="info"><Phone className="size-3" /> Phone</Badge>}
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-3 text-center">
                  <div><p className="text-lg font-semibold">{s.total}</p><p className="text-xs text-muted-foreground">Conversations</p></div>
                  <div><p className="text-lg font-semibold">{s.booked}</p><p className="text-xs text-muted-foreground">Bookings</p></div>
                  <div><p className="text-lg font-semibold">{s.total ? Math.round((s.booked / s.total) * 100) : 0}%</p><p className="text-xs text-muted-foreground">Conversion</p></div>
                </div>
                <p className="-mt-2 text-center text-[11px] text-muted-foreground">Last 30 days · test chats excluded</p>
                <AssistantCardActions id={a.id} name={a.name} isActive={a.is_active} canManage={ctx.canManage} />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
