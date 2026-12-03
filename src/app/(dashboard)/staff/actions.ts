"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { actionError, zOptionalText, type ActionResult } from "@/lib/actions";
import { zonedToUtc } from "@/lib/time";

const staffSchema = z.object({
  id: z.uuid().optional(),
  full_name: z.string().trim().min(1, "Name is required").max(120),
  email: z.preprocess((v) => (v === "" ? null : v), z.email().nullable().optional()),
  phone: zOptionalText,
  role_title: zOptionalText,
  bio: zOptionalText,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7c3aed"),
  is_active: z.boolean(),
  service_ids: z.array(z.uuid()).default([]),
});

export async function saveStaff(input: z.input<typeof staffSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = staffSchema.parse(input);
    const supabase = await createClient();
    const row = { salon_id: ctx.salon.id, full_name: d.full_name, email: d.email ?? null, phone: d.phone ?? null, role_title: d.role_title ?? null, bio: d.bio ?? null, color: d.color, is_active: d.is_active };
    let id = d.id;
    if (id) {
      const { error } = await supabase.from("staff").update(row).eq("id", id).eq("salon_id", ctx.salon.id);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await supabase.from("staff").insert(row).select("id").single();
      if (error) throw new Error(error.message);
      id = data.id;
      // Sensible default schedule from salon business hours.
      const { data: settings } = await supabase.from("salon_settings").select("business_hours").eq("salon_id", ctx.salon.id).single();
      const hours = (settings?.business_hours ?? {}) as Record<string, { open: string; close: string; closed: boolean }>;
      const rows = Object.entries(hours).filter(([, h]) => !h.closed).map(([wd, h]) => ({ staff_id: id!, salon_id: ctx.salon.id, weekday: Number(wd), start_time: h.open, end_time: h.close }));
      if (rows.length) await supabase.from("staff_availability").insert(rows);
    }
    await supabase.from("staff_services").delete().eq("staff_id", id!);
    if (d.service_ids.length) {
      const { error } = await supabase.from("staff_services").insert(d.service_ids.map((service_id) => ({ staff_id: id!, service_id, salon_id: ctx.salon.id })));
      if (error) throw new Error(error.message);
    }
    revalidatePath("/staff");
    return { ok: true, message: d.id ? "Staff member updated" : "Staff member added with default working hours" };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteStaff(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("staff").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) {
      if (error.code === "23503") throw new Error("This staff member has appointments. Deactivate them instead.");
      throw new Error(error.message);
    }
    revalidatePath("/staff");
    return { ok: true, message: "Staff member removed" };
  } catch (e) {
    return actionError(e);
  }
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/);
const scheduleSchema = z.object({
  staff_id: z.uuid(),
  days: z.array(z.object({ weekday: z.number().int().min(0).max(6), enabled: z.boolean(), start: time, end: time })).length(7),
});

export async function saveSchedule(input: z.input<typeof scheduleSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = scheduleSchema.parse(input);
    for (const day of d.days) if (day.enabled && day.end.slice(0, 5) <= day.start.slice(0, 5)) throw new Error("End time must be after start time.");
    const supabase = await createClient();
    const { data: member } = await supabase.from("staff").select("id").eq("id", d.staff_id).eq("salon_id", ctx.salon.id).single();
    if (!member) throw new Error("Staff member not found");
    const { error: delErr } = await supabase.from("staff_availability").delete().eq("staff_id", d.staff_id);
    if (delErr) throw new Error(delErr.message);
    const rows = d.days.filter((x) => x.enabled).map((x) => ({ staff_id: d.staff_id, salon_id: ctx.salon.id, weekday: x.weekday, start_time: x.start, end_time: x.end }));
    if (rows.length) {
      const { error } = await supabase.from("staff_availability").insert(rows);
      if (error) throw new Error(error.message);
    }
    revalidatePath("/staff");
    return { ok: true, message: "Schedule saved" };
  } catch (e) {
    return actionError(e);
  }
}

const timeOffSchema = z.object({
  staff_id: z.uuid(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: time,
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_time: time,
  reason: zOptionalText,
});

export async function addTimeOff(input: z.input<typeof timeOffSchema>): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = timeOffSchema.parse(input);
    const starts = zonedToUtc(d.start_date, d.start_time, ctx.salon.timezone);
    const ends = zonedToUtc(d.end_date, d.end_time, ctx.salon.timezone);
    if (ends <= starts) throw new Error("Time off must end after it starts.");
    const supabase = await createClient();
    const { error } = await supabase.from("staff_time_off").insert({ staff_id: d.staff_id, salon_id: ctx.salon.id, starts_at: starts.toISOString(), ends_at: ends.toISOString(), reason: d.reason ?? null });
    if (error) throw new Error(error.message);
    revalidatePath("/staff");
    return { ok: true, message: "Time off added" };
  } catch (e) {
    return actionError(e);
  }
}

export async function removeTimeOff(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const supabase = await createClient();
    const { error } = await supabase.from("staff_time_off").delete().eq("id", id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/staff");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}
