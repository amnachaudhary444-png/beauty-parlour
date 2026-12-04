// Shared helpers for the API routes. Files starting with "_" are not routes on Vercel.
// All keys come from environment variables set in the Vercel dashboard, never from this code.
import { timingSafeEqual } from 'node:crypto';

// Settings this project reads from Vercel's environment variables.
const KNOWN = ['GEMINI_API_KEY', 'GOOGLE_CALENDAR_ID', 'GOOGLE_SERVICE_ACCOUNT_JSON', 'DASHBOARD_PASSWORD', 'VAPI_API_KEY', 'GEMINI_MODEL', 'OPEN_DAYS', 'OPEN_HOURS'];

function clean(v) {
  if (typeof v !== 'string') return '';
  v = v.trim();
  if (v.length > 1 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) v = v.slice(1, -1).trim();
  return v;
}

// Values found inside other variables, for when several settings were pasted into one
// variable (for example "GEMINI_API_KEY=… GOOGLE_CALENDAR_ID=…" saved under one name).
let found = null;
function scanOtherVariables() {
  if (found) return found;
  found = {};
  const namePattern = new RegExp('(?:^|\\s)(' + KNOWN.join('|') + ')\\s*[=:]\\s*', 'g');
  for (const [k, raw] of Object.entries(process.env)) {
    if (KNOWN.includes(k) || /^(VERCEL|NODE|AWS|LAMBDA|PATH|HOME|LANG|TZ|PWD|_)/.test(k) || typeof raw !== 'string') continue;
    const v = raw.trim();
    // 1) "NAME=value" lines pasted together
    const hits = [...v.matchAll(namePattern)];
    hits.forEach((m, i) => {
      const start = m.index + m[0].length, end = i + 1 < hits.length ? hits[i + 1].index : v.length;
      const val = clean(v.slice(start, end));
      if (val && !found[m[1]]) found[m[1]] = val;
    });
    if (hits.length) continue;
    // 2) a value that is plainly one of our keys
    if (/^\{[\s\S]*"private_key"[\s\S]*"client_email"[\s\S]*\}$|^\{[\s\S]*"client_email"[\s\S]*"private_key"[\s\S]*\}$/.test(v)) found.GOOGLE_SERVICE_ACCOUNT_JSON ??= v;
    else if (/^(AIza[0-9A-Za-z_\-]{30,}|AQ\.[0-9A-Za-z_\-]{20,})$/.test(v)) found.GEMINI_API_KEY ??= v;
    else if (/^[\w.+-]+@(gmail\.com|group\.calendar\.google\.com)$/i.test(v)) found.GOOGLE_CALENDAR_ID ??= v;
  }
  return found;
}

// Read a setting. Forgiving about common paste mistakes: spaces and quotes around the value,
// the name in the wrong letter case, or the setting pasted inside another variable.
export function env(name) {
  let v = process.env[name];
  if (v === undefined) {
    const k = Object.keys(process.env).find(k => k.trim().toUpperCase() === name);
    v = k ? process.env[k] : undefined;
  }
  return clean(v) || scanOtherVariables()[name] || '';
}

// For error messages: which of our settings are present (names only, never values).
export function settingsReport() {
  const have = KNOWN.filter(n => env(n));
  const extra = Object.keys(process.env).filter(k => !KNOWN.includes(k) && /gemini|google|dashboard|luxe|salon|key/i.test(k) && !/^VERCEL/.test(k));
  return 'Found: ' + (have.length ? have.join(', ') : 'none of the needed settings') + (extra.length ? '. Other variables: ' + extra.join(', ') : '') + '.';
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
