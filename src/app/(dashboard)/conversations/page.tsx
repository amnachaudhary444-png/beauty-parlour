import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookingOutcomeBadge, SourceBadge } from "@/components/status";
import { formatDateTime } from "@/lib/time";
import { cn, formatDuration } from "@/lib/utils";
import type { Conversation } from "@/lib/types";

export const metadata = { title: "Conversations" };

const FILTERS = [
  { key: "", label: "All" }, { key: "chat", label: "Chat" }, { key: "voice", label: "Browser voice" }, { key: "phone", label: "Phone" }, { key: "test", label: "Test sessions" },
];

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<{ channel?: string; assistant?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  let q = supabase
    .from("conversations")
    .select("id, channel, status, booking_status, is_test, started_at, duration_seconds, customer_name, customer_phone, assistant:assistants(name), messages(count)")
    .eq("salon_id", ctx.salon.id)
    .order("started_at", { ascending: false })
    .limit(200);
  if (sp.channel === "test") q = q.eq("is_test", true);
  else {
    q = q.eq("is_test", false);
    if (sp.channel) q = q.eq("channel", sp.channel);
  }
  if (sp.assistant) q = q.eq("assistant_id", sp.assistant);
  const { data } = await q;
  const rows = (data ?? []) as unknown as (Conversation & { assistant: { name: string } | null; messages: { count: number }[] })[];

  return (
    <>
      <PageHeader title="Conversations" description="Complete transcripts of every AI chat, browser voice session and phone call." />
      <div className="flex w-fit flex-wrap gap-1 rounded-xl bg-muted p-1">
        {FILTERS.map((f) => (
          <Link key={f.key} href={f.key ? `/conversations?channel=${f.key}` : "/conversations"} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground", (sp.channel ?? "") === f.key && "bg-background text-foreground shadow-sm")}>{f.label}</Link>
        ))}
      </div>
      <Card className="gap-0 py-0">
        {rows.length === 0 ? <div className="p-6"><EmptyState icon={<MessagesSquare />} title="No conversations" /></div> : (
          <Table>
            <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Type</TableHead><TableHead>Assistant</TableHead><TableHead>Date</TableHead><TableHead>Duration</TableHead><TableHead>Messages</TableHead><TableHead>Status</TableHead><TableHead>Booking</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell><Link href={`/conversations/${c.id}`} className="font-medium hover:text-primary">{c.customer_name ?? "Anonymous"}</Link>{c.customer_phone && <p className="text-xs text-muted-foreground">{c.customer_phone}</p>}</TableCell>
                  <TableCell><SourceBadge source={c.channel} /> {c.is_test && <Badge variant="warning" className="ml-1">Test</Badge>}</TableCell>
                  <TableCell>{c.assistant?.name ?? "—"}</TableCell>
                  <TableCell>{formatDateTime(c.started_at, ctx.salon.timezone)}</TableCell>
                  <TableCell>{formatDuration(c.duration_seconds)}</TableCell>
                  <TableCell>{c.messages?.[0]?.count ?? 0}</TableCell>
                  <TableCell><Badge variant={c.status === "active" ? "info" : c.status === "failed" ? "danger" : "secondary"} className="capitalize">{c.status}</Badge></TableCell>
                  <TableCell><BookingOutcomeBadge outcome={c.booking_status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
