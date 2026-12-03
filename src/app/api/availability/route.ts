import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthorizationError, requireMember } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeAvailability } from "@/lib/booking/engine";
import { errorMessage } from "@/lib/utils";

const query = z.object({
  serviceId: z.uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  staffId: z.uuid().optional(),
  exclude: z.uuid().optional(),
});

/** Admin-side availability lookup (same engine the AI uses). */
export async function GET(req: NextRequest) {
  try {
    const ctx = await requireMember();
    const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
    const result = await computeAvailability(createAdminClient(), {
      salonId: ctx.salon.id,
      serviceId: q.serviceId,
      date: q.date,
      staffId: q.staffId ?? null,
      excludeAppointmentId: q.exclude ?? null,
    });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof AuthorizationError ? 401 : e instanceof z.ZodError ? 400 : 500;
    return NextResponse.json({ ok: false, message: errorMessage(e) }, { status });
  }
}
