// Shared helpers for the API routes. Files starting with "_" are not routes on Vercel.
// All keys come from environment variables set in the Vercel dashboard, never from this code.
import { timingSafeEqual } from 'node:crypto';

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

// Every route needs the dashboard password, sent in the "x-dashboard-password" header.
export function checkPassword(req, res) {
  const expected = process.env.DASHBOARD_PASSWORD || '';
  if (!expected) {
    send(res, 500, { error: 'DASHBOARD_PASSWORD is not set in Vercel.' });
    return false;
  }
  const given = String(req.headers['x-dashboard-password'] || '');
  const a = Buffer.from(given), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    send(res, 401, { error: 'Wrong password.' });
    return false;
  }
  return true;
}

export const calendarConfigured = () => Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_CALENDAR_ID);
export const vapiConfigured = () => Boolean(process.env.VAPI_API_KEY);
