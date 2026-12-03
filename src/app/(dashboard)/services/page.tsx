import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import type { Service, Staff } from "@/lib/types";
import { ServicesManager } from "./services-manager";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const [{ data: services }, { data: staff }, { data: links }] = await Promise.all([
    supabase.from("services").select("*").eq("salon_id", ctx.salon.id).order("category").order("name"),
    supabase.from("staff").select("id, full_name, color").eq("salon_id", ctx.salon.id).eq("is_active", true).order("full_name"),
    supabase.from("staff_services").select("staff_id, service_id").eq("salon_id", ctx.salon.id),
  ]);
  return (
    <>
      <PageHeader title="Services" description="Your menu, prices and durations. The AI assistant reads these live from the database." />
      <ReadOnlyNotice canManage={ctx.canManage} />
      <ServicesManager
        services={(services ?? []) as Service[]}
        staff={(staff ?? []) as Pick<Staff, "id" | "full_name" | "color">[]}
        links={(links ?? []) as { staff_id: string; service_id: string }[]}
        currency={ctx.salon.currency}
        salonId={ctx.salon.id}
        canManage={ctx.canManage}
      />
    </>
  );
}
