"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, Loader2, Plus, Settings2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createAssistant, deleteAssistant, setAssistantActive } from "./actions";

export function NewAssistantButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<"en" | "ur" | "en-ur">("en-ur");
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="gradient" onClick={() => setOpen(true)}><Plus /> New assistant</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create an assistant</DialogTitle>
            <DialogDescription>You can configure its persona, model, voice and tools next.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sana" maxLength={60} autoFocus /></Field>
            <Field label="Language">
              <NativeSelect value={language} onChange={(e) => setLanguage(e.target.value as typeof language)}>
                <option value="en-ur">English + Urdu</option>
                <option value="en">English</option>
                <option value="ur">Urdu</option>
              </NativeSelect>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="gradient"
              disabled={pending || !name.trim()}
              onClick={() => start(async () => {
                const r = await createAssistant({ name, language });
                if (r && !r.ok) toast.error(r.error);
              })}
            >
              {pending && <Loader2 className="animate-spin" />} Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AssistantCardActions({ id, name, isActive, canManage }: { id: string; name: string; isActive: boolean; canManage: boolean }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const link = typeof window === "undefined" ? `/chat/${id}` : `${window.location.origin}/chat/${id}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
      {canManage ? (
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={isActive} disabled={pending} onCheckedChange={(v) => start(async () => {
            const r = await setAssistantActive(id, v);
            if (r.ok) toast.success(r.message); else toast.error(r.error);
          })} />
          {isActive ? "Live" : "Paused"}
        </label>
      ) : <span />}
      <div className="flex gap-1">
        <Button size="icon-sm" variant="ghost" title="Copy public chat link" onClick={async () => {
          await navigator.clipboard.writeText(link);
          toast.success("Public chat link copied");
        }}><Copy /></Button>
        <Button size="icon-sm" variant="ghost" title="Open public chat page" asChild><a href={`/chat/${id}`} target="_blank" rel="noreferrer"><ExternalLink /></a></Button>
        <Button size="icon-sm" variant="ghost" title="Configure" asChild><Link href={`/assistants/${id}`}><Settings2 /></Link></Button>
        {canManage && <Button size="icon-sm" variant="ghost" title="Delete" onClick={() => setConfirm(true)}><Trash2 className="text-rose-600" /></Button>}
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {name}?</DialogTitle>
            <DialogDescription>Its configuration is removed. Past conversations and appointments are kept.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="destructive" disabled={pending} onClick={() => start(async () => {
              const r = await deleteAssistant(id);
              if (r.ok) { toast.success(r.message); setConfirm(false); } else toast.error(r.error);
            })}>{pending && <Loader2 className="animate-spin" />} Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
