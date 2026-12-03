import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAppointment } from "@/lib/notifications";
import { env } from "@/lib/env";

export const maxDuration = 60;

function authorised(req: NextRequest, secret: string) {
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Sends appointment reminders. Call every 15–60 minutes with
 * `Authorization: Bearer $CRON_SECRET` (Vercel Cron does this automatically).
 * Each appointment is claimed atomically (reminder_sent_at) so overlapping runs never double-send.
 */
export async function GET(req: NextRequest) {
  const secret = env.cronSecret();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorised(req, secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = createAdminClient();
  const { data: salons, error } = await db.from("salon_settings").select("salon_id, reminder_hours_before");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = new Date();
  const summary = { checked: 0, sent: 0, skipped: 0, failed: 0 };
  for (const s of salons ?? []) {
    const until = new Date(now.getTime() + s.reminder_hours_before * 3_600_000);
    const { data: due } = await db
      .from("appointments")
      .select("id")
      .eq("salon_id", s.salon_id)
      .eq("status", "confirmed")
      .is("reminder_sent_at", null)
      .gt("starts_at", now.toISOString())
      .lte("starts_at", until.toISOString())
      .limit(200);
    for (const a of due ?? []) {
      const { data: claimed } = await db
        .from("appointments")
        .update({ reminder_sent_at: now.toISOString() })
        .eq("id", a.id)
        .is("reminder_sent_at", null)
        .select("id");
      if (!claimed?.length) continue;
      summary.checked++;
      const results = await notifyAppointment(db, a.id, "reminder");
      if (results.some((r) => r.status === "sent")) summary.sent++;
      else if (results.some((r) => r.status === "failed")) {
        summary.failed++;
        // Release the claim so a later run retries the failed delivery.
        await db.from("appointments").update({ reminder_sent_at: null }).eq("id", a.id);
      } else summary.skipped++;
    }
  }
  return NextResponse.json({ ok: true, ...summary });
}
