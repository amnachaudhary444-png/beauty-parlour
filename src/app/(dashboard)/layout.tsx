import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar, type ActivityItem } from "@/components/layout/topbar";

const ACTION_LABEL: Record<string, string> = {
  book: "Appointment booked",
  reschedule: "Appointment rescheduled",
  cancel: "Appointment cancelled",
  admin_create: "Appointment created",
  status_change: "Status updated",
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("booking_logs")
    .select("id, action, success, actor, details, created_at, appointment_id")
    .eq("salon_id", ctx.salon.id)
    .order("created_at", { ascending: false })
    .limit(15);

  const activity: ActivityItem[] = (logs ?? []).map((l) => {
    const label = ACTION_LABEL[l.action as string] ?? String(l.action);
    const details = (l.details ?? {}) as Record<string, unknown>;
    return {
      id: l.id as string,
      title: l.success ? label : `${label.replace(/(booked|rescheduled|cancelled|created)/, "")} failed`.replace("Appointment  failed", "Booking attempt failed"),
      detail: `${l.actor === "ai" ? "AI assistant" : l.actor === "admin" ? "Admin" : "System"}${details.reason ? ` · ${String(details.reason).replaceAll("_", " ")}` : ""}`,
      at: l.created_at as string,
      success: Boolean(l.success),
      href: l.appointment_id ? `/appointments/${l.appointment_id}` : "/appointments",
    };
  });

  return (
    <div className="flex min-h-screen bg-[#f7f7fb]">
      <Sidebar salonName={ctx.salon.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          salonName={ctx.salon.name}
          userName={ctx.profile.full_name ?? ctx.email ?? "User"}
          email={ctx.email}
          role={ctx.role}
          activity={activity}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
