import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import type { Service, Staff, StaffAvailability, StaffTimeOff } from "@/lib/types";
import { StaffManager } from "./staff-manager";

export const metadata = { title: "Staff" };

export default async function StaffPage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const now = new Date().toISOString();
  const [staff, services, links, availability, timeOff, upcoming] = await Promise.all([
    supabase.from("staff").select("*").eq("salon_id", ctx.salon.id).order("full_name"),
    supabase.from("services").select("id, name").eq("salon_id", ctx.salon.id).order("name"),
    supabase.from("staff_services").select("staff_id, service_id").eq("salon_id", ctx.salon.id),
    supabase.from("staff_availability").select("*").eq("salon_id", ctx.salon.id),
    supabase.from("staff_time_off").select("*").eq("salon_id", ctx.salon.id).gte("ends_at", now).order("starts_at"),
    supabase.from("appointments").select("staff_id").eq("salon_id", ctx.salon.id).in("status", ["pending", "confirmed"]).gte("starts_at", now),
  ]);
  const upcomingCount: Record<string, number> = {};
  for (const a of upcoming.data ?? []) upcomingCount[a.staff_id as string] = (upcomingCount[a.staff_id as string] ?? 0) + 1;
  return (
    <>
      <PageHeader title="Staff" description="Team profiles, the services each person performs, and their weekly working hours." />
      <ReadOnlyNotice canManage={ctx.canManage} />
      <StaffManager
        staff={(staff.data ?? []) as Staff[]}
        services={(services.data ?? []) as Pick<Service, "id" | "name">[]}
        links={(links.data ?? []) as { staff_id: string; service_id: string }[]}
        availability={(availability.data ?? []) as StaffAvailability[]}
        timeOff={(timeOff.data ?? []) as StaffTimeOff[]}
        upcomingCount={upcomingCount}
        timezone={ctx.salon.timezone}
        canManage={ctx.canManage}
      />
    </>
  );
}
