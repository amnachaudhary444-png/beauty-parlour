// Shared helpers for the API routes. Files starting with "_" are not routes on Vercel.
// All keys come from environment variables set in the Vercel dashboard, never from this code.
import { timingSafeEqual } from 'node:crypto';

// Read a setting from Vercel's environment variables. Forgiving about common paste mistakes:
// spaces around the value, wrapping quotes, and a name typed in the wrong letter case.
export function env(name) {
  let v = process.env[name];
  if (v === undefined) {
    const k = Object.keys(process.env).find(k => k.trim().toUpperCase() === name);
    v = k ? process.env[k] : undefined;
  }
  if (typeof v !== 'string') return '';
  v = v.trim();
  if (v.length > 1 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) v = v.slice(1, -1).trim();
  return v;
}

// Parse the service account key file. Accepts the JSON pasted as is, or with escaped quotes.
export function serviceAccount() {
  const raw = env('GOOGLE_SERVICE_ACCOUNT_JSON');
  let key;
  try { key = JSON.parse(raw); } catch { key = JSON.parse(raw.replace(/\\"/g, '"')); }
  if (typeof key === 'string') key = JSON.parse(key);
  if (key.private_key) key.private_key = key.private_key.replace(/\\n/g, '\n');
  return key;
}

export const missing = names => names.filter(n => !env(n));

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

// Every route needs the dashboard password, sent in the "x-dashboard-password" header.
export function checkPassword(req, res) {
  const expected = env('DASHBOARD_PASSWORD');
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

export const calendarConfigured = () => Boolean(env('GOOGLE_SERVICE_ACCOUNT_JSON') && env('GOOGLE_CALENDAR_ID'));
export const vapiConfigured = () => Boolean(env('VAPI_API_KEY'));
