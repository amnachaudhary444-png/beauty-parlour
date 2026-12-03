import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSalonContext } from "@/lib/auth";
import { OnboardingForm } from "../auth-forms";

export default async function OnboardingPage() {
  if (await getSalonContext()) redirect("/dashboard");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const meta = (user.user_metadata ?? {}) as { full_name?: string; salon_name?: string };
  return (
    <div className="w-full max-w-md space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Set up your salon</h2>
        <p className="text-sm text-muted-foreground">A few details so your AI receptionist knows your business.</p>
      </div>
      <OnboardingForm fullName={meta.full_name ?? ""} salonName={meta.salon_name ?? ""} />
    </div>
  );
}
