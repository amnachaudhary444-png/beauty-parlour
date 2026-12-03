import { requireSalonContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, ReadOnlyNotice } from "@/components/layout/page-header";
import type { SalonSettings } from "@/lib/types";
import { SettingsView, type TeamMember } from "./settings-view";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requireSalonContext();
  const supabase = await createClient();
  const [{ data: settings }, { data: assistants }, { data: profiles }] = await Promise.all([
    supabase.from("salon_settings").select("*").eq("salon_id", ctx.salon.id).single(),
    supabase.from("assistants").select("id, name, phone_enabled, is_active").order("created_at"),
    supabase.from("profiles").select("id, full_name, role, created_at").eq("salon_id", ctx.salon.id).order("created_at"),
  ]);

  // Emails live in auth.users; only managers see them, via the service role.
  let team: TeamMember[] = (profiles ?? []).map((p) => ({ id: p.id, full_name: p.full_name, role: p.role, email: null, invited: false }));
  if (ctx.canManage) {
    const admin = createAdminClient();
    team = await Promise.all(team.map(async (m) => {
      const { data } = await admin.auth.admin.getUserById(m.id);
      return { ...m, email: data.user?.email ?? null, invited: Boolean(data.user && !data.user.last_sign_in_at) };
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Salon profile, hours, booking rules, notifications, phone and team." />
      <ReadOnlyNotice canManage={ctx.canManage} />
      <SettingsView
        salon={ctx.salon}
        settings={settings as SalonSettings}
        assistants={assistants ?? []}
        team={team}
        currentUserId={ctx.userId}
        role={ctx.role}
        canManage={ctx.canManage}
        timezones={[...new Set([ctx.salon.timezone, ...Intl.supportedValuesOf("timeZone"), "UTC"])].sort()}
      />
    </div>
  );
}
