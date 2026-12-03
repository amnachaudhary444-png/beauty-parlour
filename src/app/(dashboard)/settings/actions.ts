"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { actionError, zOptionalText, type ActionResult } from "@/lib/actions";
import { env } from "@/lib/env";
import { isValidTimeZone } from "@/lib/time";
import { normalizePhone } from "@/lib/utils";

async function updateSettings(salonId: string, patch: Record<string, unknown>) {
  const supabase = await createClient();
  const { error } = await supabase.from("salon_settings").update(patch).eq("salon_id", salonId);
  if (error) throw new Error(error.code === "23505" ? "This phone number is already used by another salon." : error.message);
  revalidatePath("/settings");
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Salon name is too short").max(120),
  timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code").transform((s) => s.toUpperCase()),
  phone: zOptionalText,
  email: z.preprocess((v) => (v === "" ? null : v), z.email("Invalid email").nullable().optional()),
  address: zOptionalText,
});
export async function saveSalonProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = profileSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.from("salons").update({ ...d, phone: d.phone ?? null, email: d.email ?? null, address: d.address ?? null }).eq("id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true, message: "Salon profile saved" };
  } catch (e) {
    return actionError(e);
  }
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const day = z.object({ open: time, close: time, closed: z.boolean() }).refine((d) => d.closed || d.open < d.close, "Closing time must be after opening time");
const hoursSchema = z.record(z.enum(["0", "1", "2", "3", "4", "5", "6"]), day);
export async function saveBusinessHours(input: z.input<typeof hoursSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = hoursSchema.parse(input);
    if (Object.keys(d).length !== 7) throw new Error("All seven days are required");
    await updateSettings(ctx.salon.id, { business_hours: d });
    return { ok: true, message: "Business hours saved" };
  } catch (e) {
    return actionError(e);
  }
}

const rulesSchema = z.object({
  slot_interval_minutes: z.coerce.number().int().min(5).max(240),
  buffer_minutes: z.coerce.number().int().min(0).max(120),
  min_notice_minutes: z.coerce.number().int().min(0).max(10080),
  max_advance_days: z.coerce.number().int().min(1).max(365),
  cancellation_policy: z.string().trim().min(1).max(2000),
  require_calendar_sync: z.boolean(),
  calendar_events_block_all_staff: z.boolean(),
});
export async function saveBookingRules(input: z.input<typeof rulesSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    await updateSettings(ctx.salon.id, rulesSchema.parse(input));
    return { ok: true, message: "Booking rules saved" };
  } catch (e) {
    return actionError(e);
  }
}

const notifSchema = z.object({
  email_notifications_enabled: z.boolean(),
  reminder_hours_before: z.coerce.number().int().min(1).max(168),
});
export async function saveNotificationSettings(input: z.input<typeof notifSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    await updateSettings(ctx.salon.id, notifSchema.parse(input));
    return { ok: true, message: "Notification settings saved" };
  } catch (e) {
    return actionError(e);
  }
}

const phoneSchema = z.object({
  twilio_phone_number: z.string().trim().max(30),
  default_phone_assistant_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
  call_recording_enabled: z.boolean(),
  call_consent_message: z.string().trim().min(10, "The consent message is required").max(500),
});
export async function savePhoneSettings(input: z.input<typeof phoneSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = phoneSchema.parse(input);
    const number = d.twilio_phone_number ? normalizePhone(d.twilio_phone_number) : null;
    if (d.twilio_phone_number && !number) throw new Error("Enter the Twilio number in international format, e.g. +14155550123");
    if (d.call_recording_enabled && !/record/i.test(d.call_consent_message)) {
      throw new Error("When recording is on, the consent message must tell callers the call is recorded.");
    }
    if (d.default_phone_assistant_id) {
      const supabase = await createClient();
      const { data } = await supabase.from("assistants").select("id").eq("id", d.default_phone_assistant_id).eq("salon_id", ctx.salon.id).maybeSingle();
      if (!data) throw new Error("Assistant not found");
    }
    await updateSettings(ctx.salon.id, { ...d, twilio_phone_number: number });
    return { ok: true, message: "Phone settings saved" };
  } catch (e) {
    return actionError(e);
  }
}

/* ------------------------------- Team ------------------------------- */
const inviteSchema = z.object({
  email: z.email("Invalid email"),
  full_name: z.string().trim().min(1, "Name is required").max(120),
  role: z.enum(["admin", "staff"]),
});
export async function inviteMember(input: z.input<typeof inviteSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = inviteSchema.parse(input);
    if (d.role === "admin" && ctx.role !== "owner") throw new Error("Only the owner can invite admins.");
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(d.email, {
      redirectTo: `${env.appUrl()}/auth/confirm?next=/set-password`,
      data: { full_name: d.full_name },
    });
    if (error || !data.user) {
      throw new Error(/registered|exists/i.test(error?.message ?? "") ? "This email already has an account." : `Invite failed: ${error?.message}`);
    }
    const { error: pErr } = await admin.from("profiles").upsert({ id: data.user.id, salon_id: ctx.salon.id, full_name: d.full_name, role: d.role });
    if (pErr) throw new Error(pErr.message);
    revalidatePath("/settings");
    return { ok: true, message: `Invitation email sent to ${d.email}` };
  } catch (e) {
    return actionError(e);
  }
}

async function loadMember(salonId: string, userId: string) {
  const { data } = await createAdminClient().from("profiles").select("id, role, salon_id").eq("id", userId).maybeSingle();
  if (!data || data.salon_id !== salonId) throw new Error("Team member not found");
  return data as { id: string; role: "owner" | "admin" | "staff" };
}

export async function changeMemberRole(userId: string, role: "admin" | "staff"): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    if (ctx.role !== "owner") throw new Error("Only the owner can change roles.");
    const r = z.enum(["admin", "staff"]).parse(role);
    const m = await loadMember(ctx.salon.id, z.uuid().parse(userId));
    if (m.role === "owner") throw new Error("The owner's role cannot be changed.");
    const { error } = await createAdminClient().from("profiles").update({ role: r }).eq("id", m.id);
    if (error) throw new Error(error.message);
    revalidatePath("/settings");
    return { ok: true, message: "Role updated" };
  } catch (e) {
    return actionError(e);
  }
}

export async function removeMember(userId: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const m = await loadMember(ctx.salon.id, z.uuid().parse(userId));
    if (m.id === ctx.userId) throw new Error("You cannot remove yourself.");
    if (m.role === "owner") throw new Error("The owner cannot be removed.");
    if (m.role === "admin" && ctx.role !== "owner") throw new Error("Only the owner can remove admins.");
    const { error } = await createAdminClient().from("profiles").update({ salon_id: null, role: "staff" }).eq("id", m.id);
    if (error) throw new Error(error.message);
    revalidatePath("/settings");
    return { ok: true, message: "Member removed from the salon" };
  } catch (e) {
    return actionError(e);
  }
}
