import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { formatDateLong, formatTime } from "@/lib/time";
import { errorMessage, formatMoney } from "@/lib/utils";

export type NotificationType = "confirmation" | "reminder" | "reschedule" | "cancellation";
export type NotificationChannel = "email" | "sms" | "whatsapp";

interface RenderedMessage {
  subject: string;
  text: string;
  html: string;
}

interface SendResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
}

interface ChannelProvider {
  channel: NotificationChannel;
  name: string;
  isConfigured(): boolean;
  recipient(c: { email: string | null; phone_normalized: string }): string | null;
  send(to: string, msg: RenderedMessage): Promise<SendResult>;
}

// ---------------------------------------------------------------------------
// Providers. Email (Resend) is the primary channel; SMS/WhatsApp via Twilio
// activate automatically once their sender numbers are configured.
// ---------------------------------------------------------------------------
const resendEmail: ChannelProvider = {
  channel: "email",
  name: "resend",
  isConfigured: () => Boolean(env.resendApiKey() && env.emailFrom()),
  recipient: (c) => c.email,
  async send(to, msg) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.emailFrom(), to: [to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !body.id) return { ok: false, error: body.message ?? `Resend HTTP ${res.status}` };
    return { ok: true, providerMessageId: body.id };
  },
};

function twilioMessaging(channel: "sms" | "whatsapp", fromEnv: string): ChannelProvider {
  return {
    channel,
    name: `twilio-${channel}`,
    isConfigured: () => env.twilioConfigured() && Boolean(process.env[fromEnv]),
    recipient: (c) => (channel === "whatsapp" ? `whatsapp:${c.phone_normalized}` : c.phone_normalized),
    async send(to, msg) {
      const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = env.twilio();
      const from = process.env[fromEnv]!;
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            From: channel === "whatsapp" ? `whatsapp:${from}` : from,
            To: to,
            Body: msg.text,
          }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!res.ok || !body.sid) return { ok: false, error: body.message ?? `Twilio HTTP ${res.status}` };
      return { ok: true, providerMessageId: body.sid };
    },
  };
}

const PROVIDERS: ChannelProvider[] = [
  resendEmail,
  twilioMessaging("sms", "TWILIO_SMS_FROM"),
  twilioMessaging("whatsapp", "TWILIO_WHATSAPP_FROM"),
];

// ---------------------------------------------------------------------------
interface AppointmentContext {
  id: string;
  salon_id: string;
  booking_ref: string;
  starts_at: string;
  price: number;
  duration_minutes: number;
  customer: { id: string; full_name: string; email: string | null; phone_normalized: string } | null;
  service: { name: string } | null;
  staff: { full_name: string } | null;
  salon: { name: string; timezone: string; currency: string; phone: string | null; address: string | null } | null;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function render(type: NotificationType, a: AppointmentContext, policy: string): RenderedMessage {
  const salon = a.salon!;
  const when = `${formatDateLong(a.starts_at, salon.timezone)} at ${formatTime(a.starts_at, salon.timezone)}`;
  const heading = {
    confirmation: "Your appointment is confirmed",
    reminder: "Appointment reminder",
    reschedule: "Your appointment has been rescheduled",
    cancellation: "Your appointment has been cancelled",
  }[type];
  const lines = [
    `Hi ${a.customer?.full_name ?? "there"},`,
    type === "cancellation"
      ? `Your ${a.service?.name ?? "appointment"} on ${when} has been cancelled.`
      : `${a.service?.name ?? "Appointment"} — ${when}`,
    ...(type !== "cancellation"
      ? [
          `Stylist: ${a.staff?.full_name ?? "Our team"}`,
          `Duration: ${a.duration_minutes} min · Price: ${formatMoney(a.price, salon.currency)}`,
        ]
      : []),
    `Booking ID: ${a.booking_ref}`,
    ...(salon.address ? [`Address: ${salon.address}`] : []),
    ...(type !== "cancellation" && policy ? [`Policy: ${policy}`] : []),
    salon.phone ? `Questions? Call us at ${salon.phone}.` : "",
    `— ${salon.name}`,
  ].filter(Boolean);
  const text = `${heading}\n\n${lines.join("\n")}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
<h2 style="color:#6d28d9;margin-top:0">${escapeHtml(heading)}</h2>
${lines.map((l) => `<p style="margin:6px 0;color:#333">${escapeHtml(l)}</p>`).join("\n")}
</div>`;
  return { subject: `${heading} — ${salon.name}`, text, html };
}

/**
 * Sends a notification for an appointment over every configured channel and
 * records each attempt. A row is only marked `sent` when the provider
 * returned a message id.
 */
export async function notifyAppointment(
  db: SupabaseClient,
  appointmentId: string,
  type: NotificationType,
): Promise<{ channel: NotificationChannel; status: "sent" | "failed" | "skipped"; detail?: string }[]> {
  const { data, error } = await db
    .from("appointments")
    .select(
      "id, salon_id, booking_ref, starts_at, price, duration_minutes, customer:customers(id, full_name, email, phone_normalized), service:services(name), staff:staff(full_name), salon:salons(name, timezone, currency, phone, address)",
    )
    .eq("id", appointmentId)
    .single();
  if (error || !data) return [{ channel: "email", status: "failed", detail: error?.message ?? "Appointment not found" }];
  const a = data as unknown as AppointmentContext;
  if (!a.customer || !a.salon) return [];

  const { data: settings } = await db
    .from("salon_settings")
    .select("email_notifications_enabled, cancellation_policy")
    .eq("salon_id", a.salon_id)
    .single();

  const results: { channel: NotificationChannel; status: "sent" | "failed" | "skipped"; detail?: string }[] = [];
  for (const provider of PROVIDERS) {
    if (provider.channel !== "email" && !provider.isConfigured()) continue; // optional channels stay silent
    const recipient = provider.recipient(a.customer);
    let status: "sent" | "failed" | "skipped";
    let detail: string | undefined;
    let providerMessageId: string | undefined;

    if (provider.channel === "email" && settings && !settings.email_notifications_enabled) {
      status = "skipped";
      detail = "Email notifications are disabled in settings";
    } else if (!provider.isConfigured()) {
      status = "skipped";
      detail = `${provider.name} is not configured`;
    } else if (!recipient) {
      status = "skipped";
      detail = "Customer has no address for this channel";
    } else {
      try {
        const r = await provider.send(recipient, render(type, a, settings?.cancellation_policy ?? ""));
        status = r.ok ? "sent" : "failed";
        detail = r.error;
        providerMessageId = r.providerMessageId;
      } catch (e) {
        status = "failed";
        detail = errorMessage(e);
      }
    }

    await db.from("notifications").insert({
      salon_id: a.salon_id,
      appointment_id: a.id,
      customer_id: a.customer.id,
      channel: provider.channel,
      type,
      recipient,
      status,
      provider: provider.name,
      provider_message_id: providerMessageId ?? null,
      error: status === "sent" ? null : (detail ?? null),
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });
    results.push({ channel: provider.channel, status, detail });
  }
  return results;
}

/** Which delivery channels have provider credentials configured (not a delivery guarantee). */
export function notificationChannelStatus(): { channel: NotificationChannel; provider: string; configured: boolean }[] {
  return PROVIDERS.map((p) => ({ channel: p.channel, provider: p.name, configured: p.isConfigured() }));
}

/** Sends a real test email through the configured provider; returns the provider's verdict. */
export async function sendTestEmail(to: string, salonName: string): Promise<SendResult> {
  if (!resendEmail.isConfigured()) return { ok: false, error: "RESEND_API_KEY and EMAIL_FROM are not set." };
  return resendEmail.send(to, {
    subject: `Test email from ${salonName}`,
    text: `This is a test message confirming that ${salonName} can send appointment emails.`,
    html: `<p>This is a test message confirming that <b>${escapeHtml(salonName)}</b> can send appointment emails.</p>`,
  });
}
