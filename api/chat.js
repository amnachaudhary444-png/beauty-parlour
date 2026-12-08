// POST /api/chat → the website chat assistant ("Sana").
// Gemini answers questions and, through two tools, checks free slots and books
// appointments in Google Calendar.
//
// Needs (Vercel → Settings → Environment Variables):
//   GEMINI_API_KEY               key from Google AI Studio
//   GOOGLE_SERVICE_ACCOUNT_JSON  + GOOGLE_CALENDAR_ID (same as the dashboard)
// The calendar must be shared with the service account with "Make changes to events".
// Optional: GEMINI_MODEL, OPEN_DAYS (0=Sun … 6=Sat, default "1,2,3,4,5,6"), OPEN_HOURS (default "14-22").
import { send, calendarConfigured, env, missing, settingsReport } from './_lib.js';
import { TZ_OFFSET, DAY_NAMES, SERVICES, openDays, openHours, karachiNow, toMinutes, fromMinutes, calendarClient, calId, serviceLength, checkDate, freeTimes } from './_calendar.js';

function systemPrompt() {
  const now = karachiNow();
  const [o, c] = openHours();
  const days = openDays().map(d => DAY_NAMES[d]).join(', ');
  const prices = Object.entries(SERVICES).map(([n, [p]]) => `${n} Rs ${p.toLocaleString('en-US')}`).join('; ');
  return `You are Sana, the friendly chat assistant on the website of "Luxe Salon", a ladies-only beauty salon in Lahore, Pakistan.
Today is ${DAY_NAMES[now.day]} ${now.date}, and the time is ${now.time} (Pakistan time).

LANGUAGE: Reply in English by default. Only if the customer writes in Urdu or Roman Urdu, reply in Roman Urdu and use "aap". Keep replies short (1-3 sentences). Be warm and polite.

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

/* ---------- Booking tools ---------- */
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
const FALLBACK_MODEL = 'gemini-2.5-flash';
// Tried in turn when the chosen model is busy (503), retired (404) or out of free quota (429).
const BACKUP_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];
let cachedModel = null;
async function pickModel(key) {
  if (cachedModel) return cachedModel;
  if (env('GEMINI_MODEL')) return (cachedModel = env('GEMINI_MODEL'));
  // Use the newest "flash" model this key can call, so the code keeps working when models change.
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(5000) });
    const j = await r.json();
    const names = (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace('models/', ''))
      .filter(n => /^gemini-[\d.]+-flash$/.test(n) || /^gemini-flash-latest$/.test(n));
    names.sort((a, b) => (b === 'gemini-flash-latest') - (a === 'gemini-flash-latest') || parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]));
    if (names[0]) return (cachedModel = names[0]);
  } catch { /* fall through */ }
  return (cachedModel = FALLBACK_MODEL);
}

async function gemini(key, model, contents) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(12000), // a model that hangs counts as busy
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

// Ask Gemini, moving on to a backup model when one is busy, retired or over its limit.
async function geminiAny(key, model, contents) {
  const models = [...new Set([model, ...BACKUP_MODELS])];
  const giveUpAt = Date.now() + 40000; // stay well inside the function's time limit
  let last;
  for (const m of models) {
    if (last && Date.now() > giveUpAt) break;
    try { return await gemini(key, m, contents); }
    catch (err) {
      let e = err;
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') { e = new Error('Gemini took too long to answer.'); e.status = 504; }
      last = e;
      const retired = e.status === 404 || /not found|not supported/i.test(e.message || '');
      if (retired && m === cachedModel) cachedModel = null; // pick again next time
      if (!(retired || e.status === 429 || e.status >= 500)) throw e; // e.g. a bad key: no use trying others
      console.error('Gemini model', m, 'failed:', e.status, e.message);
    }
  }
  throw last;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const key = env('GEMINI_API_KEY');
  if (!key) return send(res, 503, { error: 'Chat is not set up yet: GEMINI_API_KEY is missing in Vercel. ' + settingsReport() + ' Add it, then Redeploy.' });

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
      const out = await geminiAny(key, model, contents);
      const content = out.candidates?.[0]?.content;
      const parts = content?.parts || [];
      const calls = parts.filter(p => p.functionCall);
      if (!calls.length) {
        const text = parts.map(p => p.text || '').join('').trim();
        return send(res, 200, { reply: text || 'Sorry, could you write that again?', booked });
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
    send(res, 200, { reply: 'Sorry, something went wrong. Please call the salon on +92 300 0000000.', booked });
  } catch (e) {
    console.error('Gemini error', e.status, e.message); // visible in Vercel → Logs
    const reason = String(e.message || '').replace(/AIza[0-9A-Za-z_\-]+/g, '[key]').slice(0, 200);
    const msg = /api key/i.test(e.message || '') || e.status === 403 ? 'The Gemini key was rejected. Check GEMINI_API_KEY.'
      : e.status === 429 ? 'Too many messages right now, or the Gemini free limit is used up. Please wait a minute. (' + reason + ')'
      : 'The assistant is not available right now. Reason: ' + (reason || 'unknown error') + (e.status ? ' (' + e.status + ')' : '');
    send(res, 502, { error: msg });
  }
}
