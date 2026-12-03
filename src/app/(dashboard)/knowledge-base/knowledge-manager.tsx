"use client";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { BookOpen, Info, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState, Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { KnowledgeCategory, KnowledgeEntry } from "@/lib/types";
import { deleteKnowledge, saveKnowledge } from "./actions";

const LABELS: Record<KnowledgeCategory, string> = {
  salon_info: "Salon information", business_hours: "Business hours", address: "Address", contact: "Contact information",
  services: "Services", pricing: "Pricing", staff: "Staff information", policy: "Policies", faq: "FAQs", other: "Other",
};

export function KnowledgeManager({ entries, canManage }: { entries: KnowledgeEntry[]; canManage: boolean }) {
  const [filter, setFilter] = useState<KnowledgeCategory | "all">("all");
  const [editing, setEditing] = useState<KnowledgeEntry | "new" | null>(null);
  const [pending, start] = useTransition();
  const shown = useMemo(() => entries.filter((e) => filter === "all" || e.category === filter), [entries, filter]);

  return (
    <>
      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>Opening hours, address, phone, cancellation policy (Settings), the service menu with prices & durations (Services) and the team list (Staff) are included automatically. Use this page for everything else: FAQs, detailed policies, parking, payment methods, product brands, etc.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          <button onClick={() => setFilter("all")}><Badge variant={filter === "all" ? "default" : "outline"}>All ({entries.length})</Badge></button>
          {(Object.keys(LABELS) as KnowledgeCategory[]).map((c) => {
            const n = entries.filter((e) => e.category === c).length;
            return n ? <button key={c} onClick={() => setFilter(c)}><Badge variant={filter === c ? "default" : "outline"}>{LABELS[c]} ({n})</Badge></button> : null;
          })}
        </div>
        {canManage && <Button variant="gradient" onClick={() => setEditing("new")}><Plus /> Add entry</Button>}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="No knowledge entries" description="Add FAQs and policies so the assistant can answer accurately." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((e) => (
            <Card key={e.id} className={`gap-3 ${e.is_active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-2 px-5">
                <div><Badge variant="secondary">{LABELS[e.category]}</Badge><p className="mt-2 font-semibold">{e.title}</p></div>
                {canManage && (
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditing(e)} aria-label="Edit"><Pencil /></Button>
                    <Button size="icon-sm" variant="ghost" className="text-rose-600" aria-label="Delete" disabled={pending} onClick={() => {
                      if (confirm("Delete this entry?")) start(async () => { const r = await deleteKnowledge(e.id); if (r.ok) toast.success(r.message); else toast.error(r.error); });
                    }}><Trash2 /></Button>
                  </div>
                )}
              </div>
              <p className="line-clamp-5 whitespace-pre-line px-5 text-sm text-muted-foreground">{e.content}</p>
              {!e.is_active && <p className="px-5 text-xs text-amber-700">Hidden from the assistant</p>}
            </Card>
          ))}
        </div>
      )}
      {editing && <KnowledgeDialog entry={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function KnowledgeDialog({ entry, onClose }: { entry: KnowledgeEntry | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [active, setActive] = useState(entry?.is_active ?? true);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{entry ? "Edit knowledge" : "Add knowledge"}</DialogTitle></DialogHeader>
        <form className="grid gap-4" action={(fd) => start(async () => {
          const r = await saveKnowledge({
            id: entry?.id, category: String(fd.get("category")) as KnowledgeCategory, title: String(fd.get("title")),
            content: String(fd.get("content")), is_active: active, sort_order: String(fd.get("sort_order") ?? "0"),
          });
          if (r.ok) { toast.success(r.message); onClose(); } else toast.error(r.error);
        })}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Category" className="sm:col-span-2">
              <NativeSelect name="category" defaultValue={entry?.category ?? "faq"}>
                {(Object.keys(LABELS) as KnowledgeCategory[]).map((c) => <option key={c} value={c}>{LABELS[c]}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Sort order"><Input name="sort_order" type="number" min={0} defaultValue={entry?.sort_order ?? 0} /></Field>
          </div>
          <Field label="Title / question" htmlFor="title"><Input id="title" name="title" defaultValue={entry?.title} required placeholder="Do you offer parking?" /></Field>
          <Field label="Content / answer" htmlFor="content"><Textarea id="content" name="content" defaultValue={entry?.content} required rows={8} /></Field>
          <label className="flex items-center gap-2 text-sm"><Switch checked={active} onCheckedChange={setActive} /> Visible to the assistant</label>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
