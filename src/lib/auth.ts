import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role, Salon } from "@/lib/types";

export interface SalonContext {
  userId: string;
  email: string | null;
  profile: Profile;
  salon: Salon;
  role: Role;
  canManage: boolean;
}

/** Reads the session once per request. Returns null when signed out. */
export const getSalonContext = cache(async (): Promise<SalonContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile?.salon_id) {
    return null;
  }
  const { data: salon } = await supabase.from("salons").select("*").eq("id", profile.salon_id).single();
  if (!salon) return null;
  return {
    userId: user.id,
    email: user.email ?? null,
    profile: profile as Profile,
    salon: salon as Salon,
    role: profile.role as Role,
    canManage: profile.role === "owner" || profile.role === "admin",
  };
});

/** For pages: redirects to login (or onboarding) when there is no salon context. */
export async function requireSalonContext(): Promise<SalonContext> {
  const ctx = await getSalonContext();
  if (ctx) return ctx;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  redirect(user ? "/onboarding" : "/login");
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** For server actions / route handlers that mutate data: owner or admin only. */
export async function requireManager(): Promise<SalonContext> {
  const ctx = await getSalonContext();
  if (!ctx) throw new AuthorizationError("Not signed in.");
  if (!ctx.canManage) throw new AuthorizationError();
  return ctx;
}

/** For read-only route handlers: any salon member. */
export async function requireMember(): Promise<SalonContext> {
  const ctx = await getSalonContext();
  if (!ctx) throw new AuthorizationError("Not signed in.");
  return ctx;
}
