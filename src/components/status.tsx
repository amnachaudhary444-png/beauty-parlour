import { Bot, MessageSquare, Mic, Phone, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus, BookingOutcome, BookingSource } from "@/lib/types";

const STATUS: Record<AppointmentStatus, { label: string; variant: "success" | "warning" | "danger" | "info" | "secondary" }> = {
  pending: { label: "Pending", variant: "warning" },
  confirmed: { label: "Confirmed", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
  no_show: { label: "No-show", variant: "secondary" },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const s = STATUS[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const SOURCE_ICON = { chat: MessageSquare, voice: Mic, phone: Phone, admin: UserRound } as const;

export function SourceBadge({ source }: { source: BookingSource | "chat" | "voice" | "phone" }) {
  const Icon = SOURCE_ICON[source] ?? Bot;
  return (
    <Badge variant="outline" className="capitalize">
      <Icon /> {source}
    </Badge>
  );
}

const OUTCOME: Record<BookingOutcome, { label: string; variant: "success" | "warning" | "danger" | "info" | "secondary" }> = {
  none: { label: "No booking", variant: "secondary" },
  booked: { label: "Booked", variant: "success" },
  rescheduled: { label: "Rescheduled", variant: "info" },
  cancelled: { label: "Cancelled", variant: "warning" },
  failed: { label: "Failed", variant: "danger" },
};

export function BookingOutcomeBadge({ outcome }: { outcome: BookingOutcome }) {
  const o = OUTCOME[outcome] ?? OUTCOME.none;
  return <Badge variant={o.variant}>{o.label}</Badge>;
}

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "violet",
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  hint?: string;
  tone?: "violet" | "indigo" | "sky" | "emerald" | "rose" | "amber" | "fuchsia" | "slate";
}) {
  const tones = {
    violet: "bg-violet-100 text-violet-700",
    indigo: "bg-indigo-100 text-indigo-700",
    sky: "bg-sky-100 text-sky-700",
    emerald: "bg-emerald-100 text-emerald-700",
    rose: "bg-rose-100 text-rose-700",
    amber: "bg-amber-100 text-amber-700",
    fuchsia: "bg-fuchsia-100 text-fuchsia-700",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition hover:shadow-md">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight">{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5 ${tones[tone]}`}>{icon}</span>
    </div>
  );
}
