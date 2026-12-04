// GET /api/bookings → appointments from Google Calendar, 30 days back to 14 days ahead.
// Needs: GOOGLE_SERVICE_ACCOUNT_JSON (the whole key file) and GOOGLE_CALENDAR_ID.
// The calendar must be shared with the service account's email.
import { JWT } from 'google-auth-library';
import { send, checkPassword, calendarConfigured } from './_lib.js';

export default async function handler(req, res) {
  if (!checkPassword(req, res)) return;
  if (!calendarConfigured()) return send(res, 503, { error: 'Google Calendar keys are not set.' });

  let key;
  try {
    key = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  } catch {
    return send(res, 500, { error: 'GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file.' });
  }

  try {
    const client = new JWT({
      email: key.client_email,
      key: key.private_key,
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    });
    const day = 864e5;
    const params = new URLSearchParams({
      timeMin: new Date(Date.now() - 30 * day).toISOString(),
      timeMax: new Date(Date.now() + 14 * day).toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      showDeleted: 'true',
      maxResults: '500',
    });
    const calId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID);
    const r = await client.request({ url: `https://www.googleapis.com/calendar/v3/calendars/${calId}/events?${params}` });

    const events = (r.data.items || [])
      .filter(e => e.start && (e.start.dateTime || e.start.date))
      .map(e => {
        // The person who booked is the attendee who is not the calendar owner.
        const guest = (e.attendees || []).find(a => !a.self && !a.organizer) || {};
        return {
          id: e.id,
          title: e.summary || 'Appointment',
          description: e.description || '',
          start: e.start.dateTime || e.start.date,
          end: (e.end && (e.end.dateTime || e.end.date)) || null,
          cancelled: e.status === 'cancelled',
          guestName: guest.displayName || '',
          guestEmail: guest.email || '',
        };
      });
    send(res, 200, { events });
  } catch (err) {
    const status = err?.response?.status;
    const hint = status === 404 || status === 403
      ? 'Calendar not found. Share the calendar with the service account email, and check GOOGLE_CALENDAR_ID.'
      : 'Could not read Google Calendar.';
    send(res, 502, { error: hint });
  }
}
