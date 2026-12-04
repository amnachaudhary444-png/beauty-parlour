// POST /api/chat → the website chat assistant ("Sana").
// Gemini answers questions and, through two tools, checks free slots and books
// appointments in Google Calendar.
//
// Needs (Vercel → Settings → Environment Variables):
//   GEMINI_API_KEY               key from Google AI Studio
//   GOOGLE_SERVICE_ACCOUNT_JSON  + GOOGLE_CALENDAR_ID (same as the dashboard)
// The calendar must be shared with the service account with "Make changes to events".
// Optional: GEMINI_MODEL, OPEN_DAYS (0=Sun … 6=Sat, default "1,2,3,4,5,6"), OPEN_HOURS (default "14-22").
import { JWT } from 'google-auth-library';
import { send, calendarConfigured, env, serviceAccount, missing } from './_lib.js';

const TZ_OFFSET = '+05:00'; // Pakistan time, no daylight saving
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SERVICES = {
  'Haircut': [1500, 60], 'Blow-dry': [1200, 45], 'Hair colour': [4500, 120], 'Keratin treatment': [12000, 180],
  'Party makeup': [6000, 90], 'Engagement makeup': [15000, 120], 'Bridal makeup': [35000, 180],
  'Facial': [2500, 60], 'Threading': [300, 15], 'Waxing': [1200, 45],
  'Manicure': [1800, 45], 'Pedicure': [2200, 60], 'Nail art': [1500, 60],
};

const openDays = () => (env('OPEN_DAYS') || '1,2,3,4,5,6').split(',').map(Number);
const openHours = () => { const [a, b] = (env('OPEN_HOURS') || '14-22').split('-').map(Number); return [a, b]; };

// Current date and time in Pakistan, as plain parts.
function karachiNow() {
  const d = new Date(Date.now() + 5 * 3600e3);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16), day: d.getUTCDay() };
}
const dayOf = date => new Date(date + 'T12:00:00Z').getUTCDay();
const pad = n => String(n).padStart(2, '0');
const toMinutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const fromMinutes = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

function systemPrompt() {
  const now = karachiNow();
  const [o, c] = openHours();
  const days = openDays().map(d => DAY_NAMES[d]).join(', ');
  const prices = Object.entries(SERVICES).map(([n, [p]]) => `${n} Rs ${p.toLocaleString('en-US')}`).join('; ');
  return `You are Sana, the friendly chat assistant on the website of "Luxe Salon", a ladies-only beauty salon in Lahore, Pakistan.
Today is ${DAY_NAMES[now.day]} ${now.date}, and the time is ${now.time} (Pakistan time).

LANGUAGE: Reply in the caller's language: Roman Urdu, English, or a mix. Keep replies short (1-3 sentences). Be warm and polite, use "aap".

SALON FACTS (never invent anything else):
- Address: Shop 12, Main Boulevard, Gulberg III, Lahore. Phone: +92 300 0000000.
- Open: ${days}, ${o}:00 to ${c}:00.
- Prices: ${prices}. Hair colour, keratin, facial, bridal and nail art are "starting from" prices; final price is confirmed at the salon.
- Ladies only. Payment: cash, card or bank transfer. Bridal makeup should be booked at least 2 weeks ahead.

BOOKING:
1. Find out the service and the preferred date (and time if they have one).
2. Call check_availability for that date and offer free times. Never offer a time the tool did not return.
3. Ask for the customer's name and phone number.
4. Repeat service, date, time and name, and ask them to confirm.
5. Only after a clear yes, call create_booking. Then confirm the booking.
If a tool returns an error, explain it simply and offer another time or the salon phone number.
Do not discuss topics unrelated to the salon.`;
}

const TOOLS = [{
  functionDeclarations: [
    {
      name: 'check_availability',
      description: 'List the free appointment start times at the salon on one date.',
      parameters: { type: 'OBJECT', properties: {
        date: { type: 'STRING', description: 'Date as YYYY-MM-DD' },
        service: { type: 'STRING', description: 'Service name from the price list, used for the length of the slot' },
      }, required: ['date'] },
    },
    {
      name: 'create_booking',
      description: 'Book an appointment after the customer has confirmed all details.',
      parameters: { type: 'OBJECT', properties: {
        name: { type: 'STRING' },
        phone: { type: 'STRING' },
        service: { type: 'STRING', description: 'Service name from the price list' },
        date: { type: 'STRING', description: 'YYYY-MM-DD' },
        time: { type: 'STRING', description: 'Start time as HH:MM, 24-hour' },
      }, required: ['name', 'phone', 'service', 'date', 'time'] },
    },
  ],
}];

/* ---------- Google Calendar ---------- */
function calendarClient() {
  const key = serviceAccount();
  return new JWT({ email: key.client_email, key: key.private_key, scopes: ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.readonly'] });
}
const calId = () => encodeURIComponent(env('GOOGLE_CALENDAR_ID'));
const serviceLength = s => (SERVICES[Object.keys(SERVICES).find(k => k.toLowerCase() === String(s || '').toLowerCase())] || [0, 60])[1];

async function busyRanges(client, date) {
  const r = await client.request({
    url: 'https://www.googleapis.com/calendar/v3/freeBusy', method: 'POST',
    data: { timeMin: `${date}T00:00:00${TZ_OFFSET}`, timeMax: `${date}T23:59:59${TZ_OFFSET}`, items: [{ id: env('GOOGLE_CALENDAR_ID') }] },
  });
  const cal = Object.values(r.data.calendars || {})[0] || {};
  if (cal.errors?.length) throw new Error('calendar-access');
  return (cal.busy || []).map(b => [new Date(b.start).getTime(), new Date(b.end).getTime()]);
}
const at = (date, mins) => new Date(`${date}T${fromMinutes(mins)}:00${TZ_OFFSET}`).getTime();

function checkDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Date must be YYYY-MM-DD.';
  const today = karachiNow().date;
  if (date < today) return 'That date is in the past.';
  if (date > new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)) return 'Bookings are open only 60 days ahead.';
  if (!openDays().includes(dayOf(date))) return `The salon is closed on ${DAY_NAMES[dayOf(date)]}.`;
  return '';
}

async function freeTimes(client, date, service) {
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

async function runTool(name, args) {
  const client = calendarClient();
  if (name === 'check_availability') {
    const bad = checkDate(args.date); if (bad) return { error: bad };
    const times = await freeTimes(client, args.date, args.service);
    return times.length ? { date: args.date, free_times: times } : { date: args.date, free_times: [], note: 'Fully booked on this date.' };
  }
  if (name === 'create_booking') {
    const customer = String(args.name || '').trim().slice(0, 60), phone = String(args.phone || '').trim().slice(0, 20);
    const service = Object.keys(SERVICES).find(k => k.toLowerCase() === String(args.service || '').trim().toLowerCase()) || String(args.service || '').trim().slice(0, 40);
    if (customer.length < 2) return { error: 'Customer name is missing.' };
    if ((phone.match(/\d/g) || []).length < 10) return { error: 'Phone number looks incomplete.' };
    if (!/^\d{2}:\d{2}$/.test(args.time || '')) return { error: 'Time must be HH:MM.' };
    const bad = checkDate(args.date); if (bad) return { error: bad };
    const free = await freeTimes(client, args.date, service);
    if (!free.includes(args.time)) return { error: 'That time is not free any more.', free_times: free.slice(0, 6) };
    const start = toMinutes(args.time), len = serviceLength(service);
    await client.request({
      url: `https://www.googleapis.com/calendar/v3/calendars/${calId()}/events`, method: 'POST',
      data: {
        summary: `${service} – ${customer}`,
        description: `Phone: ${phone}\nService: ${service}\nBooked by the website chat assistant.`,
        start: { dateTime: `${args.date}T${fromMinutes(start)}:00${TZ_OFFSET}`, timeZone: 'Asia/Karachi' },
        end: { dateTime: `${args.date}T${fromMinutes(start + len)}:00${TZ_OFFSET}`, timeZone: 'Asia/Karachi' },
      },
    });
    return { booked: true, service, date: args.date, time: args.time, name: customer };
  }
  return { error: 'Unknown tool.' };
}

/* ---------- Gemini ---------- */
let cachedModel = null;
async function pickModel(key) {
  if (cachedModel) return cachedModel;
  if (env('GEMINI_MODEL')) return (cachedModel = env('GEMINI_MODEL'));
  // Use the newest "flash" model this key can call, so the code keeps working when models change.
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    const j = await r.json();
    const names = (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace('models/', ''))
      .filter(n => /^gemini-[\d.]+-flash$/.test(n) || /^gemini-flash-latest$/.test(n));
    names.sort((a, b) => (b === 'gemini-flash-latest') - (a === 'gemini-flash-latest') || parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]));
    if (names[0]) return (cachedModel = names[0]);
  } catch { /* fall through */ }
  return (cachedModel = 'gemini-2.5-flash');
}

async function gemini(key, model, contents) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents, tools: TOOLS,
      generationConfig: { temperature: 0.4, maxOutputTokens: 800 },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error?.message || `Gemini ${r.status}`); e.status = r.status; throw e; }
  return j;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const key = env('GEMINI_API_KEY');
  if (!key) {
    const others = Object.keys(process.env).filter(k => /gemini|google|dashboard|luxe/i.test(k) && !/^VERCEL/.test(k));
    return send(res, 503, { error: 'Chat is not set up yet: GEMINI_API_KEY is missing in Vercel. '
      + (others.length ? 'Variables found: ' + others.join(', ') + '. ' : 'No salon variables found. ')
      + 'Add it, then Redeploy.' });
  }

  let body = req.body;
  if (!body || typeof body === 'string') {
    try { body = JSON.parse(body || await new Promise(ok => { let d = ''; req.on('data', c => d += c); req.on('end', () => ok(d)); })); } catch { body = {}; }
  }
  // Keep the conversation small: last 20 messages, 1000 characters each.
  const history = (Array.isArray(body.messages) ? body.messages : []).slice(-20)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text.slice(0, 1000) }] }));
  if (!history.length || history[history.length - 1].role !== 'user') return send(res, 400, { error: 'Send a user message.' });

  try {
    const model = await pickModel(key);
    const contents = [...history];
    let booked = null;
    for (let step = 0; step < 5; step++) {
      const out = await gemini(key, model, contents);
      const content = out.candidates?.[0]?.content;
      const parts = content?.parts || [];
      const calls = parts.filter(p => p.functionCall);
      if (!calls.length) {
        const text = parts.map(p => p.text || '').join('').trim();
        return send(res, 200, { reply: text || 'Maazrat, dobara likhein?', booked });
      }
      contents.push(content); // keep the model's turn exactly as returned
      const responses = [];
      for (const p of calls) {
        let result;
        if (!calendarConfigured()) result = { error: 'Online booking is not available right now (missing in Vercel: ' + missing(['GOOGLE_SERVICE_ACCOUNT_JSON', 'GOOGLE_CALENDAR_ID']).join(', ') + '). Please call +92 300 0000000.' };
        else {
          try { result = await runTool(p.functionCall.name, p.functionCall.args || {}); }
          catch (e) {
            const s = e?.response?.status;
            result = { error: e instanceof SyntaxError ? 'GOOGLE_SERVICE_ACCOUNT_JSON in Vercel is not valid JSON. Paste the whole key file again.'
              : s === 403 || s === 404 || e.message === 'calendar-access'
              ? 'The booking calendar is not connected correctly. Please call the salon.'
              : 'Could not reach the booking calendar. Please try again.' };
          }
        }
        if (result.booked) booked = result;
        responses.push({ functionResponse: { name: p.functionCall.name, response: result } });
      }
      contents.push({ role: 'user', parts: responses });
    }
    send(res, 200, { reply: 'Maazrat, kuch masla aa gaya. Aap salon ko +92 300 0000000 par call kar sakti hain.', booked });
  } catch (e) {
    const msg = /api key/i.test(e.message || '') || e.status === 403 ? 'The Gemini key was rejected. Check GEMINI_API_KEY.' : e.status === 429 ? 'Too many messages right now. Please wait a minute.' : 'The assistant is not available right now.';
    send(res, 502, { error: msg });
  }
}
