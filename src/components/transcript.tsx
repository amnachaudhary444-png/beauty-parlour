import { Bot, User, Wrench, AlertTriangle } from "lucide-react";
import type { Message } from "@/lib/types";
import { cn } from "@/lib/utils";

const TOOL_LABEL: Record<string, string> = {
  check_availability: "Checked availability", get_services: "Looked up services", get_service_prices: "Looked up prices",
  check_staff_availability: "Checked staff schedule", book_appointment: "Booking", reschedule_appointment: "Rescheduling",
  cancel_appointment: "Cancellation", get_booking_history: "Looked up booking history",
};

export function Transcript({ messages, timezone, showTools = true }: { messages: Message[]; timezone: string; showTools?: boolean }) {
  return (
    <div className="space-y-3">
      {messages.map((m) => {
        if (m.role === "tool") {
          if (!showTools) return null;
          const out = (m.tool_output ?? {}) as { ok?: boolean; message?: string; booking?: { booking_ref?: string } };
          return (
            <details key={m.id} className="mx-auto w-full max-w-xl rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs">
              <summary className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                <Wrench className="size-3.5" />
                <span className="font-medium">{TOOL_LABEL[m.tool_name ?? ""] ?? m.tool_name}</span>
                <span className={cn("rounded px-1.5", out.ok === false || m.content === "error" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700")}>
                  {out.ok === false || m.content === "error" ? "failed" : "ok"}
                </span>
                {out.booking?.booking_ref && <span className="font-mono">{out.booking.booking_ref}</span>}
                {out.ok === false && out.message && <span className="truncate">{out.message}</span>}
              </summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all text-[11px]">{JSON.stringify({ input: m.tool_input, output: m.tool_output }, null, 2)}</pre>
            </details>
          );
        }
        if (m.role === "system") {
          return <p key={m.id} className="flex items-center justify-center gap-1.5 text-xs text-rose-600"><AlertTriangle className="size-3.5" />{m.content}</p>;
        }
        const mine = m.role === "user";
        return (
          <div key={m.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", mine ? "bg-slate-200 text-slate-700" : "bg-gradient-to-br from-violet-600 to-indigo-600 text-white")}>
              {mine ? <User className="size-4" /> : <Bot className="size-4" />}
            </span>
            <div className={cn("max-w-[75%] rounded-2xl px-3.5 py-2 text-sm", mine ? "rounded-tr-sm bg-slate-900 text-white" : "rounded-tl-sm bg-white shadow-sm ring-1 ring-black/5")}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              <p className={cn("mt-1 text-[10px]", mine ? "text-white/60" : "text-muted-foreground")}>
                {new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(m.created_at))}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
