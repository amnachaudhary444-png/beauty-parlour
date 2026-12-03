"use client";
import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, RotateCcw, SendHorizonal, Star, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAssistantSession, type ToolTrace } from "./use-assistant-session";

export function ChatPanel({
  startUrl,
  startBody,
  assistantName,
  className,
  onTools,
  autoStart = true,
  showRating = false,
}: {
  startUrl: string;
  startBody: Record<string, unknown>;
  assistantName: string;
  className?: string;
  onTools?: (tools: ToolTrace[]) => void;
  autoStart?: boolean;
  showRating?: boolean;
}) {
  const s = useAssistantSession(startUrl, startBody);
  const [text, setText] = useState("");
  const [rated, setRated] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      void s.start();
    }
  }, [autoStart, s]);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [s.lines, s.busy]);
  useEffect(() => {
    onTools?.(s.tools);
  }, [s.tools, onTools]);

  return (
    <div className={cn("flex h-full min-h-[460px] flex-col overflow-hidden rounded-2xl border bg-[#f7f7fb]", className)}>
      <div className="flex items-center justify-between border-b bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-4" /></span>
          <div><p className="text-sm font-semibold">{assistantName}</p><p className="text-xs text-emerald-600">{s.active ? "Online" : "Offline"}</p></div>
        </div>
        <Button size="sm" variant="ghost" onClick={async () => { await s.end(); s.reset(); setRated(false); void s.start(); }}><RotateCcw /> New chat</Button>
      </div>
      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4">
        {s.error && !s.active && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{s.error}</p>}
        {s.lines.map((l) => (
          <div key={l.id} className={cn("flex gap-2", l.role === "user" && "flex-row-reverse")}>
            {l.role !== "error" && (
              <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", l.role === "user" ? "bg-slate-200" : "bg-gradient-to-br from-violet-600 to-indigo-600 text-white")}>
                {l.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
              </span>
            )}
            <p className={cn(
              "max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm",
              l.role === "user" && "rounded-tr-sm bg-slate-900 text-white",
              l.role === "assistant" && "rounded-tl-sm bg-white shadow-sm ring-1 ring-black/5",
              l.role === "error" && "mx-auto bg-rose-50 text-xs text-rose-700",
            )}>{l.text}</p>
          </div>
        ))}
        {s.busy && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> {assistantName} is typing…</p>}
      </div>
      {showRating && s.lines.length > 3 && !rated && (
        <div className="flex items-center justify-center gap-1 border-t bg-white py-2 text-xs text-muted-foreground">
          How was this chat?
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} aria-label={`${n} stars`} onClick={() => { setRated(true); void s.end(n); }}><Star className="size-4 hover:fill-amber-400 hover:text-amber-400" /></button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2 border-t bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || s.busy) return;
          void s.send(text);
          setText("");
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={s.active ? "Type a message…" : "Starting…"} disabled={!s.active} maxLength={2000} />
        <Button type="submit" variant="gradient" size="icon" disabled={!s.active || s.busy || !text.trim()} aria-label="Send"><SendHorizonal /></Button>
      </form>
    </div>
  );
}
