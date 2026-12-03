import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  bookAppointment,
  cancelAppointment,
  computeAvailability,
  getCustomerHistory,
  listActiveServices,
  loadSalonContext,
  rescheduleAppointment,
  resolveService,
} from "@/lib/booking/engine";
import type { AssistantConfiguration, BookingSource, Channel } from "@/lib/types";
import { formatMoney, errorMessage } from "@/lib/utils";
import { isValidDateString, weekdayOf } from "@/lib/time";

export const ALL_TOOLS = [
  { name: "check_availability", label: "Check Appointment Availability", description: "Real-time open slots for a service on a date (working hours, staff schedules, existing bookings and Google Calendar)." },
  { name: "get_services", label: "Get Salon Services", description: "Current service menu from the database." },
  { name: "get_service_prices", label: "Get Service Prices", description: "Price and duration for one or all services." },
  { name: "check_staff_availability", label: "Check Staff Availability", description: "Which staff work on a given date and their hours." },
  { name: "book_appointment", label: "Book Appointment", description: "Books after customer confirmation; syncs Google Calendar; sends confirmation." },
  { name: "reschedule_appointment", label: "Reschedule Appointment", description: "Moves a booking after verifying the customer's phone number." },
  { name: "cancel_appointment", label: "Cancel Appointment", description: "Cancels a booking after verifying the customer's phone number." },
  { name: "get_booking_history", label: "Get Customer Booking History", description: "Past and upcoming bookings for a phone number." },
] as const;
export type ToolName = (typeof ALL_TOOLS)[number]["name"];

const date = z.string().refine(isValidDateString, "Use YYYY-MM-DD");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24h HH:MM");

const schemas = {
  check_availability: z.object({ service_name: z.string().min(1), date, staff_name: z.string().optional() }),
  get_services: z.object({ category: z.string().optional() }),
  get_service_prices: z.object({ service_name: z.string().optional() }),
  check_staff_availability: z.object({ date, service_name: z.string().optional() }),
  book_appointment: z.object({
    service_name: z.string().min(1),
    date,
    time,
    staff_name: z.string().optional(),
    customer_name: z.string().min(1),
    customer_phone: z.string().min(5),
    customer_email: z.string().optional(),
    notes: z.string().optional(),
    customer_confirmed: z.boolean(),
  }),
  reschedule_appointment: z.object({
    booking_id: z.string().min(3),
    phone: z.string().min(5),
    new_date: date,
    new_time: time,
    staff_name: z.string().optional(),
    customer_confirmed: z.boolean(),
  }),
  cancel_appointment: z.object({
    booking_id: z.string().min(3),
    phone: z.string().min(5),
    reason: z.string().optional(),
    customer_confirmed: z.boolean(),
  }),
  get_booking_history: z.object({ phone: z.string().min(5) }),
} satisfies Record<ToolName, z.ZodType>;

const DEFINITIONS: Record<ToolName, Anthropic.Tool> = {
  check_availability: {
    name: "check_availability",
    description:
      "Return the real, currently bookable start times for a service on a date, considering salon hours, staff schedules, existing bookings and the salon's Google Calendar. Always call this before offering times; never offer times it did not return.",
    input_schema: {
      type: "object",
      properties: {
        service_name: { type: "string", description: "Service name from the menu, e.g. 'Haircut'." },
        date: { type: "string", description: "Salon-local date, YYYY-MM-DD." },
        staff_name: { type: "string", description: "Optional preferred stylist name." },
      },
      required: ["service_name", "date"],
    },
  },
  get_services: {
    name: "get_services",
    description: "List the salon's currently offered services with category, price, duration and description.",
    input_schema: {
      type: "object",
      properties: { category: { type: "string", description: "Optional category filter, e.g. 'Hair'." } },
    },
  },
  get_service_prices: {
    name: "get_service_prices",
    description: "Get the exact price and duration of a service (or all services if no name is given).",
    input_schema: {
      type: "object",
      properties: { service_name: { type: "string", description: "Service name; omit for all." } },
    },
  },
  check_staff_availability: {
    name: "check_staff_availability",
    description: "List which staff members work on a date (and their hours), optionally only those who perform a given service.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD" },
        service_name: { type: "string" },
      },
      required: ["date"],
    },
  },
  book_appointment: {
    name: "book_appointment",
    description:
      "Book an appointment. Only call after the customer has explicitly confirmed the full booking details read back to them (set customer_confirmed=true). The result's ok field says whether the booking really succeeded.",
    input_schema: {
      type: "object",
      properties: {
        service_name: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD salon-local" },
        time: { type: "string", description: "Start time HH:MM, 24-hour, salon-local, exactly as offered by check_availability" },
        staff_name: { type: "string", description: "Optional stylist chosen by the customer" },
        customer_name: { type: "string" },
        customer_phone: { type: "string" },
        customer_email: { type: "string" },
        notes: { type: "string", description: "Optional notes from the customer" },
        customer_confirmed: { type: "boolean", description: "true only if the customer explicitly confirmed" },
      },
      required: ["service_name", "date", "time", "customer_name", "customer_phone", "customer_confirmed"],
    },
  },
  reschedule_appointment: {
    name: "reschedule_appointment",
    description:
      "Move an existing appointment to a new date/time. Requires the booking ID and the phone number on the booking. Call only after the customer confirms the new time.",
    input_schema: {
      type: "object",
      properties: {
        booking_id: { type: "string", description: "Booking ID like BK-1A2B3C4D" },
        phone: { type: "string" },
        new_date: { type: "string", description: "YYYY-MM-DD" },
        new_time: { type: "string", description: "HH:MM 24-hour" },
        staff_name: { type: "string" },
        customer_confirmed: { type: "boolean" },
      },
      required: ["booking_id", "phone", "new_date", "new_time", "customer_confirmed"],
    },
  },
  cancel_appointment: {
    name: "cancel_appointment",
    description:
      "Cancel an existing appointment. Requires the booking ID and the phone number on the booking. Call only after the customer confirms they want to cancel.",
    input_schema: {
      type: "object",
      properties: {
        booking_id: { type: "string" },
        phone: { type: "string" },
        reason: { type: "string" },
        customer_confirmed: { type: "boolean" },
      },
      required: ["booking_id", "phone", "customer_confirmed"],
    },
  },
  get_booking_history: {
    name: "get_booking_history",
    description: "Look up a customer's past and upcoming appointments by their phone number.",
    input_schema: {
      type: "object",
      properties: { phone: { type: "string" } },
      required: ["phone"],
    },
  },
};

export function toolDefinitions(config: Pick<AssistantConfiguration, "enabled_tools">): Anthropic.Tool[] {
  const enabled = new Set(config.enabled_tools);
  return ALL_TOOLS.filter((t) => enabled.has(t.name)).map((t) => DEFINITIONS[t.name]);
}

export interface ToolContext {
  db: SupabaseClient;
  salonId: string;
  conversationId: string | null;
  channel: Channel;
  dryRun: boolean;
  config: AssistantConfiguration;
}

export interface ToolOutcome {
  output: Record<string, unknown>;
  isError: boolean;
  bookingEvent?: "booked" | "rescheduled" | "cancelled" | "failed";
}

const SOURCE: Record<Channel, BookingSource> = { chat: "chat", voice: "voice", phone: "phone" };

async function resolveStaffId(ctx: ToolContext, name?: string): Promise<string | null | "not_found"> {
  if (!name?.trim()) return null;
  const { data } = await ctx.db.from("staff").select("id, full_name").eq("salon_id", ctx.salonId).eq("is_active", true);
  const q = name.trim().toLowerCase();
  const match =
    (data ?? []).find((s) => s.full_name.toLowerCase() === q) ??
    (data ?? []).find((s) => s.full_name.toLowerCase().split(/\s+/).includes(q)) ??
    (data ?? []).find((s) => s.full_name.toLowerCase().includes(q));
  return match ? (match.id as string) : "not_found";
}

export async function executeTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  if (!ctx.config.enabled_tools.includes(name)) {
    return { isError: true, output: { ok: false, message: `Tool ${name} is disabled for this assistant.` } };
  }
  const schema = schemas[name as ToolName];
  if (!schema) return { isError: true, output: { ok: false, message: `Unknown tool ${name}` } };
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      isError: true,
      output: { ok: false, message: "Invalid tool input", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
    };
  }

  try {
    switch (name as ToolName) {
      case "get_services":
      case "get_service_prices": {
        const { salon } = await loadSalonContext(ctx.db, ctx.salonId);
        let services = await listActiveServices(ctx.db, ctx.salonId);
        const input = parsed.data as { category?: string; service_name?: string };
        if (input.category) services = services.filter((s) => s.category?.toLowerCase() === input.category!.toLowerCase());
        if (input.service_name) {
          const r = await resolveService(ctx.db, ctx.salonId, { serviceName: input.service_name });
          if (!r.ok) return { isError: false, output: r };
          services = [r.service];
        }
        return {
          isError: false,
          output: {
            ok: true,
            services: services.map((s) => ({
              name: s.name,
              category: s.category,
              price: formatMoney(s.price, salon.currency),
              duration_minutes: s.duration_minutes,
              description: s.description,
            })),
          },
        };
      }

      case "check_staff_availability": {
        const input = parsed.data as z.infer<typeof schemas.check_staff_availability>;
        const weekday = weekdayOf(input.date);
        let staffQuery = ctx.db.from("staff").select("id, full_name, role_title").eq("salon_id", ctx.salonId).eq("is_active", true);
        if (input.service_name) {
          const r = await resolveService(ctx.db, ctx.salonId, { serviceName: input.service_name });
          if (!r.ok) return { isError: false, output: r };
          const { data: links } = await ctx.db.from("staff_services").select("staff_id").eq("service_id", r.service.id);
          if (links && links.length) staffQuery = staffQuery.in("id", links.map((l) => l.staff_id));
        }
        const { data: staff } = await staffQuery;
        const ids = (staff ?? []).map((s) => s.id);
        const { data: sched } = ids.length
          ? await ctx.db.from("staff_availability").select("staff_id, start_time, end_time").in("staff_id", ids).eq("weekday", weekday)
          : { data: [] };
        return {
          isError: false,
          output: {
            ok: true,
            date: input.date,
            staff: (staff ?? []).map((s) => {
              const hours = (sched ?? []).filter((h) => h.staff_id === s.id).map((h) => `${String(h.start_time).slice(0, 5)}–${String(h.end_time).slice(0, 5)}`);
              return { name: s.full_name, role: s.role_title, working: hours.length > 0, hours };
            }),
            note: "Working hours only; use check_availability for actual free slots.",
          },
        };
      }

      case "check_availability": {
        const input = parsed.data as z.infer<typeof schemas.check_availability>;
        const svc = await resolveService(ctx.db, ctx.salonId, { serviceName: input.service_name });
        if (!svc.ok) return { isError: false, output: svc };
        const staffId = await resolveStaffId(ctx, input.staff_name);
        if (staffId === "not_found") return { isError: false, output: { ok: false, message: `No stylist named "${input.staff_name}".` } };
        const r = await computeAvailability(ctx.db, { salonId: ctx.salonId, serviceId: svc.service.id, date: input.date, staffId });
        if (!r.ok) return { isError: false, output: r };
        return {
          isError: false,
          output: {
            ok: true,
            date: r.date,
            service: r.service.name,
            duration_minutes: r.service.duration_minutes,
            closed: r.closed,
            note: r.note,
            available_times: r.slots.map((s) => ({ time: s.localTime, label: s.label, staff: s.staff.map((x) => x.name) })),
            total_slots: r.slots.length,
          },
        };
      }

      case "book_appointment": {
        const input = parsed.data as z.infer<typeof schemas.book_appointment>;
        if (!input.customer_confirmed) {
          return { isError: false, output: { ok: false, code: "not_confirmed", message: "Read the booking details back and get explicit confirmation first." } };
        }
        const emailCfg = ctx.config.data_fields?.email;
        if (emailCfg?.enabled && emailCfg.required && !input.customer_email) {
          return { isError: false, output: { ok: false, code: "missing_email", message: "This salon requires an email address for bookings." } };
        }
        const svc = await resolveService(ctx.db, ctx.salonId, { serviceName: input.service_name });
        if (!svc.ok) return { isError: false, output: svc };
        const staffId = await resolveStaffId(ctx, input.staff_name);
        if (staffId === "not_found") return { isError: false, output: { ok: false, message: `No stylist named "${input.staff_name}".` } };
        const r = await bookAppointment(ctx.db, {
          salonId: ctx.salonId,
          serviceId: svc.service.id,
          start: `${input.date}T${input.time}`,
          staffId,
          customer: { name: input.customer_name, phone: input.customer_phone, email: input.customer_email ?? null },
          source: SOURCE[ctx.channel],
          actor: { type: "ai" },
          conversationId: ctx.conversationId,
          notes: input.notes ?? null,
          dryRun: ctx.dryRun,
        });
        if (!r.ok) return { isError: false, output: r, bookingEvent: "failed" };
        return {
          isError: false,
          bookingEvent: r.dryRun ? undefined : "booked",
          output: {
            ok: true,
            dry_run: r.dryRun,
            booking: r.booking,
            calendar_synced: r.calendarSynced,
            confirmation_messages: (r.notifications as { channel: string; status: string }[]).map((n) => `${n.channel}: ${n.status}`),
          },
        };
      }

      case "reschedule_appointment": {
        const input = parsed.data as z.infer<typeof schemas.reschedule_appointment>;
        if (!input.customer_confirmed) {
          return { isError: false, output: { ok: false, code: "not_confirmed", message: "Confirm the new time with the customer first." } };
        }
        const staffId = await resolveStaffId(ctx, input.staff_name);
        if (staffId === "not_found") return { isError: false, output: { ok: false, message: `No stylist named "${input.staff_name}".` } };
        const r = await rescheduleAppointment(ctx.db, {
          salonId: ctx.salonId,
          bookingRef: input.booking_id,
          verifyPhone: input.phone,
          newStart: `${input.new_date}T${input.new_time}`,
          staffId,
          actor: { type: "ai" },
          conversationId: ctx.conversationId,
          dryRun: ctx.dryRun,
        });
        return { isError: false, output: r as Record<string, unknown>, bookingEvent: r.ok ? (r.dryRun ? undefined : "rescheduled") : "failed" };
      }

      case "cancel_appointment": {
        const input = parsed.data as z.infer<typeof schemas.cancel_appointment>;
        if (!input.customer_confirmed) {
          return { isError: false, output: { ok: false, code: "not_confirmed", message: "Confirm the cancellation with the customer first." } };
        }
        const r = await cancelAppointment(ctx.db, {
          salonId: ctx.salonId,
          bookingRef: input.booking_id,
          verifyPhone: input.phone,
          reason: input.reason ?? null,
          actor: { type: "ai" },
          conversationId: ctx.conversationId,
          dryRun: ctx.dryRun,
        });
        return { isError: false, output: r as Record<string, unknown>, bookingEvent: r.ok ? (r.dryRun ? undefined : "cancelled") : "failed" };
      }

      case "get_booking_history": {
        const input = parsed.data as z.infer<typeof schemas.get_booking_history>;
        const r = await getCustomerHistory(ctx.db, ctx.salonId, input.phone);
        return { isError: false, output: r as Record<string, unknown> };
      }
    }
  } catch (e) {
    return { isError: true, output: { ok: false, message: `The ${name} tool failed: ${errorMessage(e)}` } };
  }
  return { isError: true, output: { ok: false, message: "Unhandled tool" } };
}
