import { auth, calendar, type calendar_v3 } from "@googleapis/calendar";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { errorMessage } from "@/lib/utils";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
];

export class CalendarError extends Error {
  constructor(message: string, public readonly needsReconnect = false) {
    super(message);
    this.name = "CalendarError";
  }
}

export interface GoogleIntegrationStatus {
  configured: boolean; // OAuth client credentials present in env
  connected: boolean; // tokens stored and status = connected
  status: "connected" | "error" | "disconnected";
  googleEmail: string | null;
  calendarId: string | null;
  calendarName: string | null;
  lastError: string | null;
  lastSyncedAt: string | null;
}

interface IntegrationRow {
  id: string;
  salon_id: string;
  google_email: string | null;
  access_token_enc: string | null;
  refresh_token_enc: string | null;
  token_expires_at: string | null;
  calendar_id: string | null;
  calendar_name: string | null;
  status: "connected" | "error" | "disconnected";
  last_error: string | null;
  last_synced_at: string | null;
}

export function createOAuthClient() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env.google();
  return new auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, env.googleRedirectUri());
}

export function buildGoogleAuthUrl(state: string): string {
  return createOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // guarantees a refresh token on re-connect
    include_granted_scopes: true,
    scope: GOOGLE_SCOPES,
    state,
  });
}

function emailFromIdToken(idToken: string | null | undefined): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1]!, "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

/** Exchange the OAuth code and persist encrypted tokens for the salon. */
export async function completeGoogleConnection(salonId: string, code: string, userId: string) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.access_token) throw new CalendarError("Google did not return an access token.");
  if (!tokens.refresh_token) {
    throw new CalendarError(
      "Google did not return a refresh token. Remove the app's access at myaccount.google.com/permissions and connect again.",
    );
  }
  const db = createAdminClient();
  const { error } = await db.from("google_integrations").upsert(
    {
      salon_id: salonId,
      google_email: emailFromIdToken(tokens.id_token),
      access_token_enc: encryptSecret(tokens.access_token),
      refresh_token_enc: encryptSecret(tokens.refresh_token),
      token_expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
      scope: tokens.scope ?? GOOGLE_SCOPES.join(" "),
      calendar_id: "primary",
      calendar_name: "Primary calendar",
      status: "connected",
      last_error: null,
      connected_by: userId,
    },
    { onConflict: "salon_id" },
  );
  if (error) throw new CalendarError(`Could not store Google credentials: ${error.message}`);
}

async function loadRow(salonId: string): Promise<IntegrationRow | null> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("google_integrations")
    .select(
      "id, salon_id, google_email, access_token_enc, refresh_token_enc, token_expires_at, calendar_id, calendar_name, status, last_error, last_synced_at",
    )
    .eq("salon_id", salonId)
    .maybeSingle();
  if (error) throw new CalendarError(`Could not load Google integration: ${error.message}`);
  return data as IntegrationRow | null;
}

export async function getGoogleStatus(salonId: string): Promise<GoogleIntegrationStatus> {
  const configured = env.googleConfigured();
  let row: IntegrationRow | null = null;
  try {
    row = await loadRow(salonId);
  } catch {
    row = null;
  }
  const connected = Boolean(row && row.status === "connected" && row.refresh_token_enc);
  return {
    configured,
    connected: configured && connected,
    status: row?.status ?? "disconnected",
    googleEmail: row?.google_email ?? null,
    calendarId: row?.calendar_id ?? null,
    calendarName: row?.calendar_name ?? null,
    lastError: row?.last_error ?? null,
    lastSyncedAt: row?.last_synced_at ?? null,
  };
}

async function markError(salonId: string, message: string, needsReconnect: boolean) {
  const db = createAdminClient();
  await db
    .from("google_integrations")
    .update({ last_error: message, ...(needsReconnect ? { status: "error" } : {}) })
    .eq("salon_id", salonId);
}

export interface SalonCalendar {
  api: calendar_v3.Calendar;
  calendarId: string;
}

/**
 * Returns an authenticated Calendar client for the salon, refreshing the
 * access token when needed, or null if Google Calendar is not connected.
 */
export async function getSalonCalendar(salonId: string): Promise<SalonCalendar | null> {
  if (!env.googleConfigured()) return null;
  const row = await loadRow(salonId);
  if (!row || row.status === "disconnected" || !row.refresh_token_enc) return null;
  if (row.status === "error") {
    throw new CalendarError(
      row.last_error ?? "Google Calendar connection needs to be re-authorised.",
      true,
    );
  }

  const client = createOAuthClient();
  client.setCredentials({
    access_token: row.access_token_enc ? decryptSecret(row.access_token_enc) : undefined,
    refresh_token: decryptSecret(row.refresh_token_enc),
    expiry_date: row.token_expires_at ? new Date(row.token_expires_at).getTime() : undefined,
  });

  const expiresAt = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0;
  if (expiresAt - Date.now() < 60_000) {
    try {
      const { credentials } = await client.refreshAccessToken();
      const db = createAdminClient();
      await db
        .from("google_integrations")
        .update({
          access_token_enc: credentials.access_token ? encryptSecret(credentials.access_token) : null,
          token_expires_at: credentials.expiry_date
            ? new Date(credentials.expiry_date).toISOString()
            : null,
          ...(credentials.refresh_token
            ? { refresh_token_enc: encryptSecret(credentials.refresh_token) }
            : {}),
          last_error: null,
        })
        .eq("salon_id", salonId);
    } catch (e) {
      const msg = errorMessage(e);
      const revoked = /invalid_grant|unauthorized_client|revoked/i.test(msg);
      await markError(
        salonId,
        revoked
          ? "Google access was revoked or expired. Please reconnect Google Calendar."
          : `Token refresh failed: ${msg}`,
        revoked,
      );
      throw new CalendarError(
        revoked ? "Google Calendar access has expired — reconnect required." : `Google token refresh failed: ${msg}`,
        revoked,
      );
    }
  }

  return {
    api: calendar({ version: "v3", auth: client }),
    calendarId: row.calendar_id ?? "primary",
  };
}

async function wrap<T>(salonId: string, op: string, fn: () => Promise<T>): Promise<T> {
  try {
    const result = await fn();
    return result;
  } catch (e) {
    if (e instanceof CalendarError) throw e;
    const msg = errorMessage(e);
    const authFailure = /invalid_grant|invalid credentials|401/i.test(msg);
    await markError(salonId, `${op} failed: ${msg}`, authFailure);
    throw new CalendarError(`Google Calendar ${op} failed: ${msg}`, authFailure);
  }
}

export interface BusyBlock {
  start: Date;
  end: Date;
  appointmentId: string | null; // set for events this app created
  staffId: string | null;
  summary: string | null;
}

/** All timed, non-transparent, non-cancelled events overlapping [from, to). */
export async function listBusyBlocks(salonId: string, from: Date, to: Date): Promise<BusyBlock[] | null> {
  const cal = await getSalonCalendar(salonId);
  if (!cal) return null;
  return wrap(salonId, "event lookup", async () => {
    const blocks: BusyBlock[] = [];
    let pageToken: string | undefined;
    do {
      const res = await cal.api.events.list({
        calendarId: cal.calendarId,
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: true,
        orderBy: "startTime",
        maxResults: 250,
        pageToken,
      });
      for (const ev of res.data.items ?? []) {
        if (ev.status === "cancelled" || ev.transparency === "transparent") continue;
        const startRaw = ev.start?.dateTime ?? ev.start?.date;
        const endRaw = ev.end?.dateTime ?? ev.end?.date;
        if (!startRaw || !endRaw) continue;
        const priv = ev.extendedProperties?.private ?? {};
        blocks.push({
          start: new Date(startRaw),
          end: new Date(endRaw),
          appointmentId: priv.salonAppointmentId ?? null,
          staffId: priv.salonStaffId ?? null,
          summary: ev.summary ?? null,
        });
      }
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken);
    await createAdminClient()
      .from("google_integrations")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("salon_id", salonId);
    return blocks;
  });
}

export interface CalendarEventInput {
  appointmentId: string;
  staffId: string;
  bookingRef: string;
  summary: string;
  description: string;
  start: Date;
  end: Date;
  timeZone: string;
}

function toEventBody(input: CalendarEventInput): calendar_v3.Schema$Event {
  return {
    summary: input.summary,
    description: input.description,
    start: { dateTime: input.start.toISOString(), timeZone: input.timeZone },
    end: { dateTime: input.end.toISOString(), timeZone: input.timeZone },
    extendedProperties: {
      private: {
        salonAppointmentId: input.appointmentId,
        salonStaffId: input.staffId,
        salonBookingRef: input.bookingRef,
      },
    },
    reminders: { useDefault: true },
  };
}

export async function createCalendarEvent(salonId: string, input: CalendarEventInput) {
  const cal = await getSalonCalendar(salonId);
  if (!cal) return null;
  return wrap(salonId, "event creation", async () => {
    const res = await cal.api.events.insert({ calendarId: cal.calendarId, requestBody: toEventBody(input) });
    if (!res.data.id) throw new Error("Google returned no event id");
    return { eventId: res.data.id, calendarId: cal.calendarId };
  });
}

export async function updateCalendarEvent(
  salonId: string,
  calendarId: string,
  eventId: string,
  input: CalendarEventInput,
) {
  const cal = await getSalonCalendar(salonId);
  if (!cal) throw new CalendarError("Google Calendar is no longer connected.");
  return wrap(salonId, "event update", async () => {
    await cal.api.events.patch({ calendarId, eventId, requestBody: toEventBody(input) });
  });
}

export async function deleteCalendarEvent(salonId: string, calendarId: string, eventId: string) {
  const cal = await getSalonCalendar(salonId);
  if (!cal) throw new CalendarError("Google Calendar is no longer connected.");
  return wrap(salonId, "event deletion", async () => {
    try {
      await cal.api.events.delete({ calendarId, eventId });
    } catch (e) {
      // Already deleted in Google → treat as success.
      if (/404|410|Not Found|deleted/i.test(errorMessage(e))) return;
      throw e;
    }
  });
}

export async function listCalendars(salonId: string) {
  const cal = await getSalonCalendar(salonId);
  if (!cal) throw new CalendarError("Google Calendar is not connected.");
  return wrap(salonId, "calendar list", async () => {
    const res = await cal.api.calendarList.list({ minAccessRole: "writer" });
    return (res.data.items ?? []).map((c) => ({
      id: c.id!,
      name: c.summaryOverride ?? c.summary ?? c.id!,
      primary: Boolean(c.primary),
      timeZone: c.timeZone ?? null,
    }));
  });
}

export async function disconnectGoogle(salonId: string) {
  const db = createAdminClient();
  const row = await loadRow(salonId);
  if (row?.refresh_token_enc) {
    try {
      await createOAuthClient().revokeToken(decryptSecret(row.refresh_token_enc));
    } catch {
      // Revocation is best-effort; credentials are wiped locally regardless.
    }
  }
  await db
    .from("google_integrations")
    .update({
      access_token_enc: null,
      refresh_token_enc: null,
      token_expires_at: null,
      status: "disconnected",
      last_error: null,
    })
    .eq("salon_id", salonId);
}
