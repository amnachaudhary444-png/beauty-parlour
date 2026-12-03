"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createSalonForUser } from "@/lib/salon-setup";
import { env } from "@/lib/env";
import { isValidTimeZone } from "@/lib/time";
import { errorMessage } from "@/lib/utils";

export type AuthState = { error?: string; message?: string } | undefined;

const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
  next: z.string().optional(),
});

export async function loginAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { error: error.message };
  const next = parsed.data.next?.startsWith("/") && !parsed.data.next.startsWith("//") ? parsed.data.next : "/dashboard";
  redirect(next);
}

const salonFields = {
  salon_name: z.string().trim().min(2, "Salon name is too short").max(120),
  timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
  currency: z.string().trim().length(3, "Use a 3-letter currency code"),
  starter_catalog: z.preprocess((v) => v === "on", z.boolean()),
};

const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  ...salonFields,
});

export async function registerAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${env.appUrl()}/auth/callback?next=/onboarding`,
      data: { full_name: d.full_name, salon_name: d.salon_name, timezone: d.timezone, currency: d.currency, starter_catalog: d.starter_catalog },
    },
  });
  if (error) return { error: error.message };
  if (!data.session || !data.user) {
    return { message: "Check your inbox to confirm your email address, then sign in to finish setting up your salon." };
  }
  try {
    await createSalonForUser({
      userId: data.user.id,
      fullName: d.full_name,
      salonName: d.salon_name,
      timezone: d.timezone,
      currency: d.currency,
      email: d.email,
      starterCatalog: d.starter_catalog,
    });
  } catch (e) {
    return { error: `Account created but salon setup failed: ${errorMessage(e)}` };
  }
  redirect("/dashboard");
}

const onboardingSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  ...salonFields,
});

export async function onboardingAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = onboardingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  try {
    await createSalonForUser({
      userId: user.id,
      fullName: parsed.data.full_name,
      salonName: parsed.data.salon_name,
      timezone: parsed.data.timezone,
      currency: parsed.data.currency,
      phone: parsed.data.phone,
      address: parsed.data.address,
      email: user.email,
      starterCatalog: parsed.data.starter_catalog,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  redirect("/dashboard");
}

const passwordSchema = z
  .object({ password: z.string().min(8, "Password must be at least 8 characters").max(200), confirm: z.string() })
  .refine((d) => d.password === d.confirm, "Passwords do not match");

/** Sets the password for the signed-in user (invited team members, password recovery). */
export async function setPasswordAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your link has expired. Ask for a new invitation or reset email." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  redirect("/dashboard");
}
