"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { actionError, zOptionalText, type ActionResult } from "@/lib/actions";
import { bookAppointment, cancelAppointment, logBooking, rescheduleAppointment } from "@/lib/booking/engine";

function revalidate(id?: string) {
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  if (id) revalidatePath(`/appointments/${id}`);
}

const createSchema = z.object({
  service_id: z.uuid("Choose a service"),
  staff_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable().optional()),
  start: z.iso.datetime({ message: "Choose a time slot" }),
  customer_name: z.string().trim().min(1, "Customer name is required").max(120),
  customer_phone: z.string().trim().min(5, "Phone number is required").max(30),
  customer_email: z.preprocess((v) => (v === "" ? null : v), z.email().nullable().optional()),
  notes: zOptionalText,
  notify: z.boolean().default(true),
});

export async function createAppointmentAction(input: z.input<typeof createSchema>): Promise<ActionResult<{ id: string; ref: string; calendarSynced: boolean }>> {
  try {
    const ctx = await requireManager();
    const d = createSchema.parse(input);
    const r = await bookAppointment(createAdminClient(), {
      salonId: ctx.salon.id,
      serviceId: d.service_id,
      start: d.start,
      staffId: d.staff_id ?? null,
      customer: { name: d.customer_name, phone: d.customer_phone, email: d.customer_email ?? null },
      source: "admin",
      actor: { type: "admin", userId: ctx.userId },
      notes: d.notes ?? null,
      notify: d.notify,
    });
    if (!r.ok) return { ok: false, error: r.message };
    revalidate();
    return {
      ok: true,
      message: `Booked ${r.booking.booking_ref}${r.calendarSynced ? " · synced to Google Calendar" : ""}`,
      data: { id: r.booking.appointment_id!, ref: r.booking.booking_ref!, calendarSynced: r.calendarSynced },
    };
  } catch (e) {
    return actionError(e);
  }
}

export async function rescheduleAppointmentAction(input: { id: string; start: string; staff_id?: string | null }): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = z.object({ id: z.uuid(), start: z.iso.datetime(), staff_id: z.uuid().nullable().optional() }).parse(input);
    const r = await rescheduleAppointment(createAdminClient(), {
      salonId: ctx.salon.id, appointmentId: d.id, newStart: d.start, staffId: d.staff_id ?? null,
      actor: { type: "admin", userId: ctx.userId },
    });
    if (!r.ok) return { ok: false, error: r.message };
    revalidate(d.id);
    return { ok: true, message: `Moved to ${r.booking.date} at ${r.booking.time}${r.calendarSynced ? " · calendar updated" : ""}` };
  } catch (e) {
    return actionError(e);
  }
}

export async function cancelAppointmentAction(input: { id: string; reason?: string }): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = z.object({ id: z.uuid(), reason: z.string().max(500).optional() }).parse(input);
    const r = await cancelAppointment(createAdminClient(), {
      salonId: ctx.salon.id, appointmentId: d.id, reason: d.reason ?? "Cancelled by salon",
      actor: { type: "admin", userId: ctx.userId },
    });
    if (!r.ok) return { ok: false, error: r.message };
    revalidate(d.id);
    return { ok: true, message: `Cancelled${r.calendarSynced ? " · removed from Google Calendar" : ""}` };
  } catch (e) {
    return actionError(e);
  }
}

export async function setAppointmentStatusAction(input: { id: string; status: "completed" | "no_show" | "confirmed" }): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = z.object({ id: z.uuid(), status: z.enum(["completed", "no_show", "confirmed"]) }).parse(input);
    const db = createAdminClient();
    const { data: appt } = await db.from("appointments").select("status").eq("id", d.id).eq("salon_id", ctx.salon.id).single();
    if (!appt) throw new Error("Appointment not found");
    if (appt.status === "cancelled") throw new Error("Cancelled appointments cannot change status. Create a new booking instead.");
    const { error } = await db.from("appointments").update({ status: d.status }).eq("id", d.id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.code === "23P01" ? "That time now overlaps another booking." : error.message);
    await logBooking(db, { salonId: ctx.salon.id, action: "status_change", success: true, actor: { type: "admin", userId: ctx.userId }, appointmentId: d.id, details: { from: appt.status, to: d.status } });
    revalidate(d.id);
    return { ok: true, message: `Marked as ${d.status.replace("_", "-")}` };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateAppointmentNotesAction(input: { id: string; notes: string }): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const d = z.object({ id: z.uuid(), notes: z.string().max(2000) }).parse(input);
    const db = createAdminClient();
    const { error } = await db.from("appointments").update({ notes: d.notes || null }).eq("id", d.id).eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidate(d.id);
    return { ok: true, message: "Notes saved" };
  } catch (e) {
    return actionError(e);
  }
}
