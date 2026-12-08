// GET /api/calendar?date=YYYY-MM-DD&service=Facial → what the AI assistant sees in Google Calendar
// on one day: free start times, the bookings already there, and whether it may add bookings.
// Used by the "Google Calendar" panel in the dashboard's assistant editor. Needs the dashboard password.
import { send, checkPassword, calendarConfigured, missing, env } from './_lib.js';
import { TZ_OFFSET, DAY_NAMES, SERVICES, openDays, openHours, karachiNow, dayOf, calendarClient, calId, serviceLength, checkDate, freeTimes } from './_calendar.js';

export default async function handler(req, res) {
  if (!checkPassword(req, res)) return;
  const url = new URL(req.url, 'http://x');
  const date = url.searchParams.get('date') || karachiNow().date;
  const service = url.searchParams.get('service') || '';
  const [o, c] = openHours();
  const info = {
    connected: calendarConfigured(),
    timeZone: 'Asia/Karachi',
    openDays: openDays().map(d => DAY_NAMES[d]),
    openHours: `${o}:00–${c}:00`,
    services: Object.keys(SERVICES),
    date, day: /^\d{4}-\d{2}-\d{2}$/.test(date) ? DAY_NAMES[dayOf(date)] : '',
    slotMinutes: serviceLength(service),
  };
  if (!info.connected) return send(res, 200, { ...info, error: 'Missing in Vercel: ' + missing(['GOOGLE_SERVICE_ACCOUNT_JSON', 'GOOGLE_CALENDAR_ID']).join(', ') });

  let client;
  try {
    client = calendarClient();
    info.serviceAccount = client.email;
    info.calendarId = env('GOOGLE_CALENDAR_ID');
  } catch {
    return send(res, 200, { ...info, error: 'GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file.' });
  }

  try {
    const params = new URLSearchParams({
      timeMin: `${date}T00:00:00${TZ_OFFSET}`, timeMax: `${date}T23:59:59${TZ_OFFSET}`,
      singleEvents: 'true', orderBy: 'startTime', maxResults: '100',
    });
    const r = await client.request({ url: `https://www.googleapis.com/calendar/v3/calendars/${calId()}/events?${params}` });
    // accessRole tells us what the calendar's sharing allows: "writer" or "owner" can book.
    info.accessRole = r.data.accessRole || 'unknown';
    info.canBook = ['writer', 'owner'].includes(info.accessRole);
    info.events = (r.data.items || []).filter(e => e.status !== 'cancelled').map(e => ({
      title: e.summary || 'Busy',
      start: e.start?.dateTime || e.start?.date,
      end: e.end?.dateTime || e.end?.date,
    }));
    const closed = checkDate(date);
    info.freeTimes = closed ? [] : await freeTimes(client, date, service);
    if (closed) info.note = closed;
    send(res, 200, info);
  } catch (err) {
    const s = err?.response?.status;
    send(res, 200, { ...info, error: s === 403 || s === 404 || err.message === 'calendar-access'
      ? `Calendar not shared. In Google Calendar → Settings → your calendar → "Share with specific people", add ${info.serviceAccount} with "Make changes to events".`
      : 'Could not read Google Calendar.' });
  }
}
