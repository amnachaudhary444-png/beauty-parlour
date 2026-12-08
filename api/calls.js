// GET /api/calls → calls from the last 31 days handled by the Vapi AI receptionist.
// Needs: VAPI_API_KEY (Vapi dashboard → API Keys → Private key).
import { send, checkPassword, vapiConfigured, env } from './_lib.js';

export default async function handler(req, res) {
  if (!checkPassword(req, res)) return;
  if (!vapiConfigured()) return send(res, 503, { error: 'Vapi key is not set.' });

  try {
    const since = new Date(Date.now() - 31 * 864e5).toISOString();
    const r = await fetch(`https://api.vapi.ai/call?limit=200&createdAtGt=${encodeURIComponent(since)}`, {
      headers: { Authorization: `Bearer ${env('VAPI_API_KEY')}` },
    });
    if (r.status === 401) return send(res, 502, { error: 'Vapi rejected the key. Use the Private key, not the Public key.' });
    if (!r.ok) return send(res, 502, { error: `Vapi returned ${r.status}.` });
    const raw = await r.json();
    const list = Array.isArray(raw) ? raw : (raw.results || []);

    const calls = list.map(c => {
      const text = JSON.stringify(c.messages || c.artifact?.messages || []).toLowerCase();
      const summary = c.analysis?.summary || c.summary || '';
      const booked = /create[_ ]?event|calendar.*create|booking (is )?confirmed/.test(text);
      const callback = /callback|call back|transfer/.test(text + ' ' + summary.toLowerCase()) || /transfer/.test(c.endedReason || '');
      const started = c.startedAt || c.createdAt;
      const secs = c.startedAt && c.endedAt ? Math.round((new Date(c.endedAt) - new Date(c.startedAt)) / 1000) : 0;
      return {
        id: c.id,
        t: started,
        caller: c.customer?.number || 'Web call',
        name: c.customer?.name || '',
        outcome: booked ? 'booked' : callback ? 'transferred' : 'answered',
        secs,
        summary,
      };
    });
    send(res, 200, { calls });
  } catch {
    send(res, 502, { error: 'Could not reach Vapi.' });
  }
}
