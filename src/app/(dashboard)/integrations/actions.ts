"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import twilio from "twilio";
import { requireManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { actionError, type ActionResult } from "@/lib/actions";
import { disconnectGoogle, listBusyBlocks, listCalendars } from "@/lib/google/calendar";
import { sendTestEmail } from "@/lib/notifications";
import { env } from "@/lib/env";

export async function disconnectGoogleAction(): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    await disconnectGoogle(ctx.salon.id);
    revalidatePath("/integrations");
    return { ok: true, message: "Google Calendar disconnected" };
  } catch (e) {
    return actionError(e);
  }
}

export async function listCalendarsAction(): Promise<ActionResult<{ id: string; name: string; primary: boolean }[]>> {
  try {
    const ctx = await requireManager();
    const cals = await listCalendars(ctx.salon.id);
    return { ok: true, data: cals.map(({ id, name, primary }) => ({ id, name, primary })) };
  } catch (e) {
    return actionError(e);
  }
}

export async function selectCalendarAction(calendarId: string): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const id = z.string().min(1).max(300).parse(calendarId);
    // Only calendars the connected account can write to are accepted.
    const cal = (await listCalendars(ctx.salon.id)).find((c) => c.id === id);
    if (!cal) throw new Error("That calendar is not available on the connected Google account.");
    const { error } = await createAdminClient()
      .from("google_integrations")
      .update({ calendar_id: cal.id, calendar_name: cal.name })
      .eq("salon_id", ctx.salon.id);
    if (error) throw new Error(error.message);
    revalidatePath("/integrations");
    return { ok: true, message: `Bookings will sync to “${cal.name}”` };
  } catch (e) {
    return actionError(e);
  }
}

export async function testGoogleAction(): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const from = new Date();
    const blocks = await listBusyBlocks(ctx.salon.id, from, new Date(from.getTime() + 7 * 86400_000));
    if (blocks === null) throw new Error("Google Calendar is not connected.");
    revalidatePath("/integrations");
    return { ok: true, message: `Connection works — read ${blocks.length} busy block(s) in the next 7 days.` };
  } catch (e) {
    return actionError(e);
  }
}

export async function testTwilioAction(): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = env.twilio();
    const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    const account = await client.api.v2010.accounts(TWILIO_ACCOUNT_SID).fetch();
    const { data: settings } = await createAdminClient().from("salon_settings").select("twilio_phone_number").eq("salon_id", ctx.salon.id).single();
    if (!settings?.twilio_phone_number) {
      return { ok: true, message: `Credentials valid (account “${account.friendlyName}”). Add your Twilio number in Settings to receive calls.` };
    }
    const numbers = await client.incomingPhoneNumbers.list({ phoneNumber: settings.twilio_phone_number, limit: 1 });
    const n = numbers[0];
    if (!n) throw new Error(`${settings.twilio_phone_number} is not a number in this Twilio account.`);
    const expected = `${env.appUrl()}/api/twilio/voice`;
    if (n.voiceUrl !== expected) {
      return { ok: false, error: `Credentials valid, but ${n.phoneNumber}'s voice webhook is “${n.voiceUrl || "not set"}”. Set it to ${expected} (HTTP POST) in the Twilio console.` };
    }
    return { ok: true, message: `Twilio ready: ${n.phoneNumber} points to this app.` };
  } catch (e) {
    return actionError(e);
  }
}

export async function testEmailAction(): Promise<ActionResult> {
  try {
    const ctx = await requireManager();
    if (!ctx.email) throw new Error("Your account has no email address.");
    const r = await sendTestEmail(ctx.email, ctx.salon.name);
    if (!r.ok) throw new Error(r.error);
    return { ok: true, message: `Test email accepted by Resend for ${ctx.email} (id ${r.providerMessageId}).` };
  } catch (e) {
    return actionError(e);
  }
}
