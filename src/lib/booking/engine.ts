import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CalendarError,
  createCalendarEvent,
  deleteCalendarEvent,
  listBusyBlocks,
  updateCalendarEvent,
  type CalendarEventInput,
} from "@/lib/google/calendar";
import { notifyAppointment } from "@/lib/notifications";
import {
  addDays,
  formatDateLong,
  formatTime,
  isValidDateString,
  localDateString,
  localTimeString,
  minutesOf,
  weekdayOf,
  zonedToUtc,
} from "@/lib/time";
import type { BookingSource, Salon, SalonSettings, Service } from "@/lib/types";
import { errorMessage, formatMoney, normalizePhone } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------
export type Fail = { ok: false; code: string; message: string; [k: string]: unknown };
export type Ok<T> = { ok: true } & T;
export type Result<T> = Ok<T> | Fail;

const fail = (code: string, message: string, extra: Record<string, unknown> = {}): Fail => ({
  ok: false,
  code,
  message,
  ...extra,
});

export interface SlotStaff {
  id: string;
  name: string;
}
export interface Slot {
  start: string; // ISO UTC
  end: string;
  localTime: string; // HH:MM salon-local
  label: string; // "1:30 PM"
  staff: SlotStaff[];
}

interface SalonContext {
  salon: Salon;
  settings: SalonSettings;
}

export type Actor = { type: "ai" | "admin" | "system"; userId?: string | null };

// ---------------------------------------------------------------------------
// Loading helpers
// ---------------------------------------------------------------------------
export async function loadSalonContext(db: SupabaseClient, salonId: string): Promise<SalonContext> {
  const [{ data: salon, error: e1 }, { data: settings, error: e2 }] = await Promise.all([
    db.from("salons").select("*").eq("id", salonId).single(),
    db.from("salon_settings").select("*").eq("salon_id", salonId).single(),
  ]);
  if (e1 || !salon) throw new Error(`Salon not found: ${e1?.message ?? salonId}`);
  if (e2 || !settings) throw new Error(`Salon settings missing: ${e2?.message ?? salonId}`);
  return { salon: salon as Salon, settings: settings as SalonSettings };
}

export async function listActiveServices(db: SupabaseClient, salonId: string): Promise<Service[]> {
  const { data, error } = await db
    .from("services")
    .select("*")
    .eq("salon_id", salonId)
    .eq("is_active", true)
    .order("category", { ascending: true, nullsFirst: false })
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as Service[];
}

/** Resolve a service by id or (fuzzy) name among active services. */
export async function resolveService(
  db: SupabaseClient,
  salonId: string,
  ref: { serviceId?: string; serviceName?: string },
): Promise<Result<{ service: Service }>> {
  const services = await listActiveServices(db, salonId);
  if (ref.serviceId) {
    const s = services.find((x) => x.id === ref.serviceId);
    if (s) return { ok: true, service: s };
  }
  if (ref.serviceName) {
    const q = ref.serviceName.trim().toLowerCase();
    const exact = services.find((x) => x.name.toLowerCase() === q);
    if (exact) return { ok: true, service: exact };
    const partial = services.filter(
      (x) => x.name.toLowerCase().includes(q) || q.includes(x.name.toLowerCase()),
    );
    if (partial.length === 1) return { ok: true, service: partial[0]! };
    if (partial.length > 1) {
      return fail("ambiguous_service", `Several services match "${ref.serviceName}". Ask which one.`, {
        matches: partial.map((s) => ({ id: s.id, name: s.name, price: s.price, duration_minutes: s.duration_minutes })),
      });
    }
  }
  return fail("service_not_found", "That service was not found or is not currently offered.", {
    available_services: services.map((s) => s.name),
  });
}

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------
interface Interval {
  start: number; // epoch ms
  end: number;
}
const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

export interface AvailabilityInput {
  salonId: string;
  serviceId: string;
  date: string; // YYYY-MM-DD salon-local
  staffId?: string | null;
  excludeAppointmentId?: string | null;
}

export interface AvailabilityResult {
  date: string;
  service: { id: string; name: string; duration_minutes: number; price: number };
  slots: Slot[];
  closed: boolean;
  calendarChecked: boolean;
  note?: string;
}

export async function computeAvailability(
  db: SupabaseClient,
  input: AvailabilityInput,
  ctx?: SalonContext,
): Promise<Result<AvailabilityResult>> {
  const { salon, settings } = ctx ?? (await loadSalonContext(db, input.salonId));
  const tz = salon.timezone;
  if (!isValidDateString(input.date)) return fail("invalid_date", "Date must be in YYYY-MM-DD format.");

  const today = localDateString(new Date(), tz);
  if (input.date < today) return fail("date_in_past", "That date is in the past.");
  if (input.date > addDays(today, settings.max_advance_days)) {
    return fail("date_too_far", `Bookings can only be made up to ${settings.max_advance_days} days in advance.`);
  }

  const { data: serviceRow } = await db
    .from("services")
    .select("*")
    .eq("salon_id", input.salonId)
    .eq("id", input.serviceId)
    .eq("is_active", true)
    .maybeSingle();
  if (!serviceRow) return fail("service_not_found", "Service not found or inactive.");
  const service = serviceRow as Service;
  const serviceSummary = {
    id: service.id,
    name: service.name,
    duration_minutes: service.duration_minutes,
    price: Number(service.price),
  };

  const weekday = weekdayOf(input.date);
  const hours = settings.business_hours[String(weekday)];
  if (!hours || hours.closed) {
    return { ok: true, date: input.date, service: serviceSummary, slots: [], closed: true, calendarChecked: false, note: "The salon is closed on this day." };
  }

  // Staff who can perform the service. If nobody is explicitly assigned to a
  // service, every active staff member is considered qualified.
  const [{ data: assignments }, { data: staffRows }] = await Promise.all([
    db.from("staff_services").select("staff_id").eq("service_id", service.id),
    db.from("staff").select("id, full_name").eq("salon_id", input.salonId).eq("is_active", true),
  ]);
  const assigned = new Set((assignments ?? []).map((r) => r.staff_id as string));
  let staff = (staffRows ?? []) as { id: string; full_name: string }[];
  if (assigned.size > 0) staff = staff.filter((s) => assigned.has(s.id));
  if (input.staffId) staff = staff.filter((s) => s.id === input.staffId);
  if (staff.length === 0) {
    return fail(
      "no_staff",
      input.staffId
        ? "That staff member does not perform this service or is unavailable."
        : "No active staff member is assigned to this service.",
    );
  }
  const staffIds = staff.map((s) => s.id);

  const dayStart = zonedToUtc(input.date, "00:00", tz);
  const dayEnd = zonedToUtc(addDays(input.date, 1), "00:00", tz);

  const [{ data: schedule }, { data: timeOff }, { data: booked }] = await Promise.all([
    db.from("staff_availability").select("staff_id, start_time, end_time").in("staff_id", staffIds).eq("weekday", weekday),
    db
      .from("staff_time_off")
      .select("staff_id, starts_at, ends_at")
      .in("staff_id", staffIds)
      .lt("starts_at", dayEnd.toISOString())
      .gt("ends_at", dayStart.toISOString()),
    db
      .from("appointments")
      .select("id, staff_id, starts_at, ends_at")
      .eq("salon_id", input.salonId)
      .in("staff_id", staffIds)
      .in("status", ["pending", "confirmed"])
      .lt("starts_at", dayEnd.toISOString())
      .gt("ends_at", dayStart.toISOString()),
  ]);

  // Google Calendar existing events (STEP 6). A failure here aborts: we never
  // offer availability we could not verify.
  let calendarBlocks: Awaited<ReturnType<typeof listBusyBlocks>> = null;
  try {
    calendarBlocks = await listBusyBlocks(input.salonId, dayStart, dayEnd);
  } catch (e) {
    return fail(
      "calendar_unavailable",
      "The salon calendar could not be checked right now, so availability cannot be confirmed. Please try again shortly or contact the salon.",
      { detail: errorMessage(e) },
    );
  }
  if (calendarBlocks === null && settings.require_calendar_sync) {
    return fail(
      "calendar_not_connected",
      "Online booking is temporarily unavailable because the salon calendar is not connected. Please contact the salon directly.",
    );
  }

  const busyByStaff = new Map<string, Interval[]>(staffIds.map((id) => [id, []]));
  const bufferMs = settings.buffer_minutes * 60_000;
  const pushBusy = (staffId: string, start: number, end: number) =>
    busyByStaff.get(staffId)?.push({ start: start - bufferMs, end: end + bufferMs });

  const dbIds = new Set<string>();
  for (const b of booked ?? []) {
    dbIds.add(b.id as string);
    if (b.id === input.excludeAppointmentId) continue;
    pushBusy(b.staff_id as string, Date.parse(b.starts_at as string), Date.parse(b.ends_at as string));
  }
  for (const t of timeOff ?? []) {
    busyByStaff.get(t.staff_id as string)?.push({ start: Date.parse(t.starts_at as string), end: Date.parse(t.ends_at as string) });
  }
  for (const block of calendarBlocks ?? []) {
    if (block.appointmentId && (dbIds.has(block.appointmentId) || block.appointmentId === input.excludeAppointmentId)) {
      continue; // our own event, already represented by the DB row
    }
    if (block.staffId && busyByStaff.has(block.staffId)) {
      pushBusy(block.staffId, block.start.getTime(), block.end.getTime());
    } else if (!block.staffId && settings.calendar_events_block_all_staff) {
      for (const id of staffIds) pushBusy(id, block.start.getTime(), block.end.getTime());
    }
  }

  const durationMs = service.duration_minutes * 60_000;
  const stepMin = settings.slot_interval_minutes;
  const earliest = Date.now() + settings.min_notice_minutes * 60_000;
  const openMin = minutesOf(hours.open);
  const closeMin = minutesOf(hours.close);
  const slotMap = new Map<string, Slot>();

  for (const member of staff) {
    const windows = (schedule ?? []).filter((r) => r.staff_id === member.id);
    for (const w of windows) {
      const startMin = Math.max(openMin, minutesOf(w.start_time as string));
      const endMin = Math.min(closeMin, minutesOf(w.end_time as string));
      // Align slots to the salon's grid (multiples of the interval from opening).
      const firstMin = openMin + Math.ceil((startMin - openMin) / stepMin) * stepMin;
      for (let m = firstMin; m + service.duration_minutes <= endMin; m += stepMin) {
        const hh = String(Math.floor(m / 60)).padStart(2, "0");
        const mm = String(m % 60).padStart(2, "0");
        const start = zonedToUtc(input.date, `${hh}:${mm}`, tz).getTime();
        if (start < earliest) continue;
        const candidate = { start, end: start + durationMs };
        if ((busyByStaff.get(member.id) ?? []).some((b) => overlaps(candidate, b))) continue;
        const key = `${hh}:${mm}`;
        const slot =
          slotMap.get(key) ??
          ({
            start: new Date(start).toISOString(),
            end: new Date(candidate.end).toISOString(),
            localTime: key,
            label: formatTime(new Date(start), tz),
            staff: [],
          } satisfies Slot);
        if (!slot.staff.some((s) => s.id === member.id)) slot.staff.push({ id: member.id, name: member.full_name });
        slotMap.set(key, slot);
      }
    }
  }

  const slots = [...slotMap.values()].sort((a, b) => a.start.localeCompare(b.start));
  return {
    ok: true,
    date: input.date,
    service: serviceSummary,
    slots,
    closed: false,
    calendarChecked: calendarBlocks !== null,
  };
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export async function upsertCustomer(
  db: SupabaseClient,
  salonId: string,
  input: { name: string; phone: string; email?: string | null },
): Promise<Result<{ customerId: string; phoneNormalized: string }>> {
  const phoneNormalized = normalizePhone(input.phone);
  if (!phoneNormalized) return fail("invalid_phone", "The phone number looks invalid. Ask the customer to repeat it.");
  const email = input.email?.trim() || null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("invalid_email", "The email address looks invalid.");

  const { data: existing } = await db
    .from("customers")
    .select("id, email, full_name")
    .eq("salon_id", salonId)
    .eq("phone_normalized", phoneNormalized)
    .maybeSingle();
  if (existing) {
    const patch: Record<string, string> = {};
    if (email && email !== existing.email) patch.email = email;
    if (input.name.trim() && input.name.trim() !== existing.full_name) patch.full_name = input.name.trim();
    if (Object.keys(patch).length) await db.from("customers").update(patch).eq("id", existing.id);
    return { ok: true, customerId: existing.id as string, phoneNormalized };
  }
  const { data, error } = await db
    .from("customers")
    .insert({ salon_id: salonId, full_name: input.name.trim(), phone: input.phone.trim(), phone_normalized: phoneNormalized, email })
    .select("id")
    .single();
  if (error) {
    // Lost a race with a concurrent insert of the same phone: fetch it.
    if (error.code === "23505") {
      const { data: again } = await db
        .from("customers")
        .select("id")
        .eq("salon_id", salonId)
        .eq("phone_normalized", phoneNormalized)
        .single();
      if (again) return { ok: true, customerId: again.id as string, phoneNormalized };
    }
    return fail("customer_save_failed", `Could not save customer: ${error.message}`);
  }
  return { ok: true, customerId: data.id as string, phoneNormalized };
}

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------
export async function logBooking(
  db: SupabaseClient,
  row: {
    salonId: string;
    action: string;
    success: boolean;
    actor: Actor;
    appointmentId?: string | null;
    conversationId?: string | null;
    details?: Record<string, unknown>;
  },
) {
  await db.from("booking_logs").insert({
    salon_id: row.salonId,
    appointment_id: row.appointmentId ?? null,
    conversation_id: row.conversationId ?? null,
    action: row.action,
    success: row.success,
    actor: row.actor.type,
    actor_user_id: row.actor.userId ?? null,
    details: row.details ?? {},
  });
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------
export interface BookInput {
  salonId: string;
  serviceId: string;
  start: string; // ISO instant, or salon-local "YYYY-MM-DDTHH:MM"
  staffId?: string | null;
  customer: { name: string; phone: string; email?: string | null };
  source: BookingSource;
  actor: Actor;
  conversationId?: string | null;
  notes?: string | null;
  dryRun?: boolean;
  notify?: boolean;
}

export interface BookingSummary {
  appointment_id: string | null;
  booking_ref: string | null;
  service: string;
  staff: string;
  date: string;
  time: string;
  starts_at: string;
  duration_minutes: number;
  price: string;
  customer_name: string;
  status: string;
}

function resolveStart(start: string, tz: string): { instant: Date; date: string; localTime: string } | null {
  const local = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})$/.exec(start.trim());
  const instant = local ? zonedToUtc(local[1]!, local[2]!, tz) : new Date(start);
  if (Number.isNaN(instant.getTime())) return null;
  return { instant, date: localDateString(instant, tz), localTime: localTimeString(instant, tz) };
}

async function findSlot(
  db: SupabaseClient,
  ctx: SalonContext,
  args: { salonId: string; serviceId: string; start: string; staffId?: string | null; excludeAppointmentId?: string | null },
): Promise<Result<{ slot: Slot; staff: SlotStaff; availability: AvailabilityResult }>> {
  const when = resolveStart(args.start, ctx.salon.timezone);
  if (!when) return fail("invalid_start", "The appointment time could not be understood.");
  const availability = await computeAvailability(
    db,
    {
      salonId: args.salonId,
      serviceId: args.serviceId,
      date: when.date,
      staffId: args.staffId,
      excludeAppointmentId: args.excludeAppointmentId,
    },
    ctx,
  );
  if (!availability.ok) return availability;
  const slot = availability.slots.find((s) => s.localTime === when.localTime);
  if (!slot) {
    const alternatives = availability.slots.slice(0, 6).map((s) => s.label);
    return fail(
      "slot_unavailable",
      alternatives.length
        ? "That time is no longer available. Offer the customer one of the alternative times."
        : "That time is not available and there are no other openings that day. Suggest another date.",
      { alternatives },
    );
  }
  const staff = args.staffId ? slot.staff.find((s) => s.id === args.staffId) : slot.staff[0];
  if (!staff) return fail("staff_unavailable", "The requested staff member is not free at that time.");
  return { ok: true, slot, staff, availability };
}

function summarise(
  ctx: SalonContext,
  a: { id: string | null; booking_ref: string | null; starts_at: string; status: string },
  service: { name: string; duration_minutes: number; price: number },
  staffName: string,
  customerName: string,
): BookingSummary {
  const tz = ctx.salon.timezone;
  return {
    appointment_id: a.id,
    booking_ref: a.booking_ref,
    service: service.name,
    staff: staffName,
    date: formatDateLong(a.starts_at, tz),
    time: formatTime(a.starts_at, tz),
    starts_at: a.starts_at,
    duration_minutes: service.duration_minutes,
    price: formatMoney(service.price, ctx.salon.currency),
    customer_name: customerName,
    status: a.status,
  };
}

function eventInput(
  ctx: SalonContext,
  a: { id: string; booking_ref: string; staff_id: string; starts_at: string; ends_at: string },
  serviceName: string,
  staffName: string,
  customer: { name: string; phone: string; email?: string | null },
): CalendarEventInput {
  return {
    appointmentId: a.id,
    staffId: a.staff_id,
    bookingRef: a.booking_ref,
    summary: `${serviceName} — ${customer.name} (${staffName})`,
    description: [
      `Booking ID: ${a.booking_ref}`,
      `Customer: ${customer.name}`,
      `Phone: ${customer.phone}`,
      customer.email ? `Email: ${customer.email}` : "",
      `Staff: ${staffName}`,
      `Booked via ${ctx.salon.name} booking assistant`,
    ]
      .filter(Boolean)
      .join("\n"),
    start: new Date(a.starts_at),
    end: new Date(a.ends_at),
    timeZone: ctx.salon.timezone,
  };
}

export async function bookAppointment(
  db: SupabaseClient,
  input: BookInput,
): Promise<Result<{ booking: BookingSummary; dryRun: boolean; calendarSynced: boolean; notifications: unknown[] }>> {
  const ctx = await loadSalonContext(db, input.salonId);
  const name = input.customer.name?.trim();
  if (!name) return fail("missing_name", "Customer name is required.");
  const phoneNormalized = normalizePhone(input.customer.phone ?? "");
  if (!phoneNormalized) return fail("invalid_phone", "A valid phone number is required.");

  // STEP 11: re-check availability right before booking.
  const found = await findSlot(db, ctx, input);
  if (!found.ok) {
    await logBooking(db, {
      salonId: input.salonId, action: "book", success: false, actor: input.actor,
      conversationId: input.conversationId, details: { reason: found.code, start: input.start, dryRun: input.dryRun ?? false },
    });
    return found;
  }
  const { slot, staff, availability } = found;
  const service = availability.service;

  if (input.dryRun) {
    return {
      ok: true,
      dryRun: true,
      calendarSynced: false,
      notifications: [],
      booking: summarise(ctx, { id: null, booking_ref: "TEST-DRY-RUN", starts_at: slot.start, status: "dry_run" }, service, staff.name, name),
    };
  }

  const customer = await upsertCustomer(db, input.salonId, input.customer);
  if (!customer.ok) return customer;

  // Insert as pending: the exclusion constraint makes this atomic against
  // concurrent bookings of the same staff/time.
  const { data: appt, error: insertError } = await db
    .from("appointments")
    .insert({
      salon_id: input.salonId,
      customer_id: customer.customerId,
      service_id: service.id,
      staff_id: staff.id,
      starts_at: slot.start,
      ends_at: slot.end,
      duration_minutes: service.duration_minutes,
      price: service.price,
      status: "pending",
      source: input.source,
      conversation_id: input.conversationId ?? null,
      notes: input.notes ?? null,
    })
    .select("id, booking_ref, staff_id, starts_at, ends_at")
    .single();
  if (insertError || !appt) {
    const taken = insertError?.code === "23P01";
    await logBooking(db, {
      salonId: input.salonId, action: "book", success: false, actor: input.actor, conversationId: input.conversationId,
      details: { reason: taken ? "double_booking_prevented" : "insert_failed", error: insertError?.message },
    });
    return taken
      ? fail("slot_taken", "Someone just booked that time. Please choose another slot.")
      : fail("booking_failed", "The appointment could not be saved. Please try again.");
  }

  // STEP 12: create the Google Calendar event. If it fails the booking is
  // rolled back and the customer must NOT be told it is confirmed.
  let calendarSynced = false;
  let eventId: string | null = null;
  let calendarId: string | null = null;
  try {
    const ev = await createCalendarEvent(
      input.salonId,
      eventInput(ctx, appt, service.name, staff.name, { ...input.customer, name }),
    );
    if (ev) {
      calendarSynced = true;
      eventId = ev.eventId;
      calendarId = ev.calendarId;
    } else if (ctx.settings.require_calendar_sync) {
      throw new CalendarError("Google Calendar is not connected.");
    }
  } catch (e) {
    await db.from("appointments").delete().eq("id", appt.id);
    await logBooking(db, {
      salonId: input.salonId, action: "book", success: false, actor: input.actor, conversationId: input.conversationId,
      details: { reason: "calendar_failed", error: errorMessage(e) },
    });
    return fail(
      "calendar_failed",
      "The appointment could NOT be confirmed because the salon calendar could not be updated. Apologise and suggest trying again or calling the salon.",
    );
  }

  // STEP 13: mark confirmed in Supabase.
  const { error: confirmError } = await db
    .from("appointments")
    .update({ status: "confirmed", google_event_id: eventId, google_calendar_id: calendarId })
    .eq("id", appt.id);
  if (confirmError) {
    if (eventId && calendarId) await deleteCalendarEvent(input.salonId, calendarId, eventId).catch(() => undefined);
    await db.from("appointments").delete().eq("id", appt.id);
    return fail("booking_failed", "The appointment could not be confirmed. Please try again.");
  }

  await logBooking(db, {
    salonId: input.salonId, action: "book", success: true, actor: input.actor, appointmentId: appt.id,
    conversationId: input.conversationId, details: { calendarSynced, source: input.source },
  });
  if (input.conversationId) {
    await db
      .from("conversations")
      .update({ booking_status: "booked", appointment_id: appt.id, customer_id: customer.customerId, customer_name: name, customer_phone: phoneNormalized })
      .eq("id", input.conversationId);
  }

  // STEP 14: confirmation notification (status recorded per provider result).
  const notifications = input.notify === false ? [] : await notifyAppointment(db, appt.id, "confirmation");

  return {
    ok: true,
    dryRun: false,
    calendarSynced,
    notifications,
    booking: summarise(ctx, { id: appt.id, booking_ref: appt.booking_ref, starts_at: appt.starts_at, status: "confirmed" }, service, staff.name, name),
  };
}

// ---------------------------------------------------------------------------
// Look-up + verification for changes
// ---------------------------------------------------------------------------
interface LoadedAppointment {
  id: string;
  salon_id: string;
  booking_ref: string;
  status: string;
  staff_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  google_event_id: string | null;
  google_calendar_id: string | null;
  customer: { id: string; full_name: string; phone: string; phone_normalized: string; email: string | null };
  service: { id: string; name: string; duration_minutes: number; price: number };
  staff: { id: string; full_name: string };
}

async function loadForChange(
  db: SupabaseClient,
  salonId: string,
  ref: { bookingRef?: string; appointmentId?: string },
  verifyPhone: string | null | undefined,
  requirePhone: boolean,
): Promise<Result<{ appt: LoadedAppointment }>> {
  let q = db
    .from("appointments")
    .select(
      "id, salon_id, booking_ref, status, staff_id, service_id, starts_at, ends_at, google_event_id, google_calendar_id, customer:customers(id, full_name, phone, phone_normalized, email), service:services(id, name, duration_minutes, price), staff:staff(id, full_name)",
    )
    .eq("salon_id", salonId);
  if (ref.appointmentId) q = q.eq("id", ref.appointmentId);
  else if (ref.bookingRef) q = q.eq("booking_ref", ref.bookingRef.trim().toUpperCase());
  else return fail("missing_reference", "A booking ID is required.");
  const { data } = await q.maybeSingle();
  if (!data) return fail("not_found", "No appointment was found with that booking ID.");
  const appt = data as unknown as LoadedAppointment;

  // Customers may only change their own bookings: the phone number on file must match.
  if (requirePhone || verifyPhone) {
    const given = verifyPhone ? normalizePhone(verifyPhone) : null;
    if (!given || given !== appt.customer.phone_normalized) {
      return fail("verification_failed", "The phone number does not match this booking, so it cannot be changed.");
    }
  }
  if (!["pending", "confirmed"].includes(appt.status)) {
    return fail("not_modifiable", `This appointment is already ${appt.status} and cannot be changed.`);
  }
  return { ok: true, appt };
}

export interface RescheduleInput {
  salonId: string;
  bookingRef?: string;
  appointmentId?: string;
  verifyPhone?: string | null;
  newStart: string;
  staffId?: string | null;
  actor: Actor;
  conversationId?: string | null;
  dryRun?: boolean;
}

export async function rescheduleAppointment(
  db: SupabaseClient,
  input: RescheduleInput,
): Promise<Result<{ booking: BookingSummary; previous: { date: string; time: string }; dryRun: boolean; calendarSynced: boolean }>> {
  const ctx = await loadSalonContext(db, input.salonId);
  const loaded = await loadForChange(db, input.salonId, input, input.verifyPhone, input.actor.type === "ai");
  if (!loaded.ok) return loaded;
  const { appt } = loaded;
  const tz = ctx.salon.timezone;
  const previous = { date: formatDateLong(appt.starts_at, tz), time: formatTime(appt.starts_at, tz) };

  const found = await findSlot(db, ctx, {
    salonId: input.salonId,
    serviceId: appt.service_id,
    start: input.newStart,
    staffId: input.staffId ?? undefined,
    excludeAppointmentId: appt.id,
  });
  if (!found.ok) return found;
  // Prefer keeping the same stylist when they are free at the new time.
  const staff = input.staffId ? found.staff : (found.slot.staff.find((s) => s.id === appt.staff_id) ?? found.staff);
  const service = { name: appt.service.name, duration_minutes: appt.service.duration_minutes, price: Number(appt.service.price) };

  if (input.dryRun) {
    return {
      ok: true, dryRun: true, calendarSynced: false, previous,
      booking: summarise(ctx, { id: appt.id, booking_ref: appt.booking_ref, starts_at: found.slot.start, status: "dry_run" }, service, staff.name, appt.customer.full_name),
    };
  }

  const { error } = await db
    .from("appointments")
    .update({ starts_at: found.slot.start, ends_at: found.slot.end, staff_id: staff.id, reminder_sent_at: null })
    .eq("id", appt.id);
  if (error) {
    return error.code === "23P01"
      ? fail("slot_taken", "Someone just booked that time. Please choose another slot.")
      : fail("reschedule_failed", "The appointment could not be rescheduled.");
  }

  let calendarSynced = false;
  try {
    const evInput = eventInput(
      ctx,
      { id: appt.id, booking_ref: appt.booking_ref, staff_id: staff.id, starts_at: found.slot.start, ends_at: found.slot.end },
      service.name,
      staff.name,
      { name: appt.customer.full_name, phone: appt.customer.phone, email: appt.customer.email },
    );
    if (appt.google_event_id && appt.google_calendar_id) {
      await updateCalendarEvent(input.salonId, appt.google_calendar_id, appt.google_event_id, evInput);
      calendarSynced = true;
    } else {
      const ev = await createCalendarEvent(input.salonId, evInput);
      if (ev) {
        calendarSynced = true;
        await db.from("appointments").update({ google_event_id: ev.eventId, google_calendar_id: ev.calendarId }).eq("id", appt.id);
      } else if (ctx.settings.require_calendar_sync) {
        throw new CalendarError("Google Calendar is not connected.");
      }
    }
  } catch (e) {
    await db.from("appointments").update({ starts_at: appt.starts_at, ends_at: appt.ends_at, staff_id: appt.staff_id }).eq("id", appt.id);
    await logBooking(db, {
      salonId: input.salonId, action: "reschedule", success: false, actor: input.actor, appointmentId: appt.id,
      conversationId: input.conversationId, details: { reason: "calendar_failed", error: errorMessage(e) },
    });
    return fail("calendar_failed", "The appointment could NOT be rescheduled because the salon calendar could not be updated. The original time is unchanged.");
  }

  await logBooking(db, {
    salonId: input.salonId, action: "reschedule", success: true, actor: input.actor, appointmentId: appt.id,
    conversationId: input.conversationId, details: { from: appt.starts_at, to: found.slot.start, calendarSynced },
  });
  if (input.conversationId) {
    await db.from("conversations").update({ booking_status: "rescheduled", appointment_id: appt.id, customer_id: appt.customer.id }).eq("id", input.conversationId);
  }
  await notifyAppointment(db, appt.id, "reschedule");
  return {
    ok: true, dryRun: false, calendarSynced, previous,
    booking: summarise(ctx, { id: appt.id, booking_ref: appt.booking_ref, starts_at: found.slot.start, status: "confirmed" }, service, staff.name, appt.customer.full_name),
  };
}

export interface CancelInput {
  salonId: string;
  bookingRef?: string;
  appointmentId?: string;
  verifyPhone?: string | null;
  reason?: string | null;
  actor: Actor;
  conversationId?: string | null;
  dryRun?: boolean;
}

export async function cancelAppointment(
  db: SupabaseClient,
  input: CancelInput,
): Promise<Result<{ booking_ref: string; service: string; date: string; time: string; dryRun: boolean; calendarSynced: boolean }>> {
  const ctx = await loadSalonContext(db, input.salonId);
  const loaded = await loadForChange(db, input.salonId, input, input.verifyPhone, input.actor.type === "ai");
  if (!loaded.ok) return loaded;
  const { appt } = loaded;
  const tz = ctx.salon.timezone;
  const base = {
    booking_ref: appt.booking_ref,
    service: appt.service.name,
    date: formatDateLong(appt.starts_at, tz),
    time: formatTime(appt.starts_at, tz),
  };
  if (input.dryRun) return { ok: true, dryRun: true, calendarSynced: false, ...base };

  const { error } = await db
    .from("appointments")
    .update({ status: "cancelled", cancelled_reason: input.reason ?? null })
    .eq("id", appt.id);
  if (error) return fail("cancel_failed", "The appointment could not be cancelled.");

  let calendarSynced = false;
  if (appt.google_event_id && appt.google_calendar_id) {
    try {
      await deleteCalendarEvent(input.salonId, appt.google_calendar_id, appt.google_event_id);
      calendarSynced = true;
    } catch (e) {
      await db.from("appointments").update({ status: appt.status, cancelled_reason: null }).eq("id", appt.id);
      await logBooking(db, {
        salonId: input.salonId, action: "cancel", success: false, actor: input.actor, appointmentId: appt.id,
        conversationId: input.conversationId, details: { reason: "calendar_failed", error: errorMessage(e) },
      });
      return fail("calendar_failed", "The appointment could NOT be cancelled because the salon calendar could not be updated. Please try again or call the salon.");
    }
  }
  await logBooking(db, {
    salonId: input.salonId, action: "cancel", success: true, actor: input.actor, appointmentId: appt.id,
    conversationId: input.conversationId, details: { reason: input.reason ?? null, calendarSynced },
  });
  if (input.conversationId) {
    await db.from("conversations").update({ booking_status: "cancelled", appointment_id: appt.id, customer_id: appt.customer.id }).eq("id", input.conversationId);
  }
  await notifyAppointment(db, appt.id, "cancellation");
  return { ok: true, dryRun: false, calendarSynced, ...base };
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------
export async function getCustomerHistory(db: SupabaseClient, salonId: string, phone: string) {
  const ctx = await loadSalonContext(db, salonId);
  const normalized = normalizePhone(phone);
  if (!normalized) return fail("invalid_phone", "A valid phone number is required.");
  const { data: customer } = await db
    .from("customers")
    .select("id, full_name")
    .eq("salon_id", salonId)
    .eq("phone_normalized", normalized)
    .maybeSingle();
  if (!customer) return { ok: true as const, found: false, appointments: [] };
  const { data } = await db
    .from("appointments")
    .select("booking_ref, starts_at, status, price, service:services(name), staff:staff(full_name)")
    .eq("customer_id", customer.id)
    .order("starts_at", { ascending: false })
    .limit(15);
  const tz = ctx.salon.timezone;
  return {
    ok: true as const,
    found: true,
    customer_name: customer.full_name,
    appointments: (data ?? []).map((a) => {
      const row = a as unknown as { booking_ref: string; starts_at: string; status: string; price: number; service: { name: string } | null; staff: { full_name: string } | null };
      return {
        booking_ref: row.booking_ref,
        service: row.service?.name ?? "—",
        staff: row.staff?.full_name ?? "—",
        date: formatDateLong(row.starts_at, tz),
        time: formatTime(row.starts_at, tz),
        status: row.status,
        price: formatMoney(row.price, ctx.salon.currency),
        upcoming: Date.parse(row.starts_at) > Date.now() && ["pending", "confirmed"].includes(row.status),
      };
    }),
  };
}
