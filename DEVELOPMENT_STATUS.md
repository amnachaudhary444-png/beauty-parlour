# Development status

Last updated: 2026-12-03 · Branch: `claude/cool-dijkstra-vm26ro`

## Built

| Area | Status |
|---|---|
| Auth: register, login, email confirm, onboarding, team invites, set password, sign out, roles (owner/admin/staff) | Done |
| Database: 19 tables, RLS, salon isolation, double-booking exclusion constraint, analytics RPCs, storage bucket | Done, SQL-tested |
| Dashboard: stats, 30-day trend, upcoming, recent bookings and conversations, setup checklist | Done |
| AI Assistants: list/create/delete/activate; tabs Persona, Model & Voice, Conversations, Tools, Knowledge Base, Data Collection, Analytics, Testing | Done |
| Claude agent: tool loop, 8 tools, prompt caching, refusal handling, dry run, persisted history | Done |
| Booking engine: availability, book, reschedule, cancel, customer de-duplication, logs, calendar rollback | Done |
| Appointments (views, filters, create/reschedule/cancel/status/notes), Calendar week view, Customers, Services (image upload), Staff (schedules, time off), Knowledge Base, Conversations, Voice Calls, Search | Done |
| Public chat page `/chat/[assistantId]`: text and browser voice, ratings | Done |
| Browser voice: Web Speech API STT, browser or ElevenLabs TTS, live transcript, mic/listening/speaking state | Done |
| Google Calendar: OAuth connect, callback, choose calendar, test, disconnect, encrypted tokens, refresh, reconnect on revoke | Done |
| Twilio: signed webhooks (voice, gather, status, recording), consent message, Media Streams voice server (Deepgram + ElevenLabs, barge-in), Gather fallback | Done |
| Notifications: Resend email; Twilio SMS/WhatsApp when configured; reminder cron with atomic claim | Done |
| Integrations page with honest statuses and live tests; Settings (salon, hours, booking rules, notifications, phone and consent, team); Analytics; Testing Lab (system checks, conversation, availability, dry-run tool runner) | Done |

## Verified in this environment
- `npm run typecheck`, `npm run lint` and `npm run build` pass (39 routes).
- Postgres tests in `supabase/tests/` pass. They cover overlapping bookings being rejected, adjacent and cancelled
  slots being allowed, cross-salon reads and writes being blocked, staff being read-only, role escalation being
  blocked, and the analytics RPCs.
- Production server smoke test:
  - Requests without configuration redirect to `/setup`.
  - Twilio webhooks reject unsigned or forged requests with 403 and accept correctly signed ones.
  - The cron endpoint rejects requests without the secret.
  - Chat endpoints reject invalid input and expired tokens.
- The voice server starts and answers `/health`.

## Not yet verified: needs real credentials
These code paths are complete but have not run against the live services, because no credentials were
available here:
- Supabase Auth and email flows against a hosted project, including email templates for invites and confirmation.
- Live Claude conversations (`ANTHROPIC_API_KEY`).
- Google OAuth consent, plus event create/update/delete on a real calendar.
- Twilio calls end to end, the Deepgram streaming connection, ElevenLabs audio, and Resend delivery.

Suggested first run: create a Supabase project → apply the migration → register → add services and staff →
connect Google → test in **Testing Lab** (dry run) → point a Twilio number at the app.

## Known limitations and next steps
- Urdu over the phone: Twilio `<Say>` has no Urdu voice, so use `media_stream` with ElevenLabs. Deepgram's Urdu
  support depends on the model; set `DEEPGRAM_MODEL` / `DEEPGRAM_LANGUAGE` to a supported combination.
- In Gather mode each turn must finish within Twilio's 15-second webhook timeout. Keep effort at **low**.
- Rate limiting is in memory, per instance. Use a shared store such as Upstash Redis for multi-instance deployments.
- Google Calendar sync is one way (app → calendar), plus busy-time reads. Events edited directly in Google are not
  pulled back into appointments.
- Possible additions: an outbound reminder-call option, a WhatsApp chat channel, two-way calendar sync, and
  billing/subscriptions for the SaaS.
