// Google Calendar helpers shared by /api/chat (the AI assistant) and /api/calendar (the dashboard).
// Files starting with "_" are not routes on Vercel.
import { JWT } from 'google-auth-library';
import { env, serviceAccount } from './_lib.js';

export const TZ_OFFSET = '+05:00'; // Pakistan time, no daylight saving
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const SERVICES = {
  'Haircut': [1500, 60], 'Blow-dry': [1200, 45], 'Hair colour': [4500, 120], 'Keratin treatment': [12000, 180],
  'Party makeup': [6000, 90], 'Engagement makeup': [15000, 120], 'Bridal makeup': [35000, 180],
  'Facial': [2500, 60], 'Threading': [300, 15], 'Waxing': [1200, 45],
  'Manicure': [1800, 45], 'Pedicure': [2200, 60], 'Nail art': [1500, 60],
};

export const openDays = () => (env('OPEN_DAYS') || '1,2,3,4,5,6').split(',').map(Number);
export const openHours = () => { const [a, b] = (env('OPEN_HOURS') || '14-22').split('-').map(Number); return [a, b]; };

// Current date and time in Pakistan, as plain parts.
export function karachiNow() {
  const d = new Date(Date.now() + 5 * 3600e3);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16), day: d.getUTCDay() };
}
export const dayOf = date => new Date(date + 'T12:00:00Z').getUTCDay();
const pad = n => String(n).padStart(2, '0');
export const toMinutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const fromMinutes = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

export function calendarClient() {
  const key = serviceAccount();
  return new JWT({ email: key.client_email, key: key.private_key, scopes: ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'] });
}
export const calId = () => encodeURIComponent(env('GOOGLE_CALENDAR_ID'));
export const serviceLength = s => (SERVICES[Object.keys(SERVICES).find(k => k.toLowerCase() === String(s || '').toLowerCase())] || [0, 60])[1];

export async function busyRanges(client, date) {
  const r = await client.request({
    url: 'https://www.googleapis.com/calendar/v3/freeBusy', method: 'POST',
    data: { timeMin: `${date}T00:00:00${TZ_OFFSET}`, timeMax: `${date}T23:59:59${TZ_OFFSET}`, items: [{ id: env('GOOGLE_CALENDAR_ID') }] },
  });
  const cal = Object.values(r.data.calendars || {})[0] || {};
  if (cal.errors?.length) throw new Error('calendar-access');
  return (cal.busy || []).map(b => [new Date(b.start).getTime(), new Date(b.end).getTime()]);
}
const at = (date, mins) => new Date(`${date}T${fromMinutes(mins)}:00${TZ_OFFSET}`).getTime();

export function checkDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Date must be YYYY-MM-DD.';
  const today = karachiNow().date;
  if (date < today) return 'That date is in the past.';
  if (date > new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)) return 'Bookings are open only 60 days ahead.';
  if (!openDays().includes(dayOf(date))) return `The salon is closed on ${DAY_NAMES[dayOf(date)]}.`;
  return '';
}

export async function freeTimes(client, date, service) {
  const len = serviceLength(service);
  const [o, c] = openHours();
  const busy = await busyRanges(client, date);
  const earliest = Date.now() + 2 * 3600e3; // at least 2 hours' notice
  const out = [];
  for (let m = o * 60; m + len <= c * 60; m += 30) {
    const s = at(date, m), e = s + len * 60e3;
    if (s >= earliest && !busy.some(([bs, be]) => s < be && e > bs)) out.push(fromMinutes(m));
  }
  return out;
}

