# Beauty Parlour AI — Salon Booking Assistant & Virtual Receptionist

A multi-tenant SaaS for beauty salons. Each salon gets an admin dashboard and AI
assistants (Claude) that answer customers by **website chat**, **browser voice**
and **real phone calls** (Twilio). They quote services and prices from the live database and check
real availability against staff schedules, existing bookings and Google Calendar.
They book, reschedule and cancel appointments, and send notifications.

Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn-style UI on Radix ·
Supabase (Postgres, Auth, RLS, Storage) · Anthropic Claude (tool use) · Google Calendar API (OAuth 2.0) ·
Twilio Voice (Media Streams or Gather) · Deepgram · ElevenLabs · Resend.

---

## Quick start

```bash
npm install
cp .env.example .env.local      # fill in the values (see "Credentials" below)
npm run dev                      # http://localhost:3000
```

Without Supabase variables every page redirects to `/setup`, which lists what is missing.

### 1. Database (Supabase)

1. Create a Supabase project.
2. Run `supabase/migrations/20261203000000_init.sql` with the CLI (`supabase db push`) or paste it into the SQL editor.
   It creates the 19 tables, row-level security, the double-booking exclusion constraint, analytics functions
   and the `service-images` storage bucket.
3. **Auth → URL configuration:** set the Site URL to `NEXT_PUBLIC_APP_URL`, and add
   `${NEXT_PUBLIC_APP_URL}/auth/callback` and `${NEXT_PUBLIC_APP_URL}/auth/confirm` as redirect URLs.
4. **Auth → Email templates** (needed for team invitations and email confirmation): make the links point to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite` (Invite user) and
   `...&type=signup` (Confirm signup). Set up custom SMTP for production volumes.

Then open `/register` to create the first salon (you become its owner). You can opt in to a starter service menu.

### 2. Claude
Set `ANTHROPIC_API_KEY`. Pick the model and reasoning effort per assistant in **AI Assistants → Model & Voice**.
Low effort is the default and fits live chat and calls best.

### 3. Google Calendar
1. In Google Cloud Console enable the **Google Calendar API** and configure the OAuth consent screen.
2. Create an OAuth client (**Web application**) with redirect URI
   `${NEXT_PUBLIC_APP_URL}/api/integrations/google/callback`.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY`.
4. In the app: **Integrations → Connect Google Calendar**, then pick the calendar and click **Test connection**.

Tokens are stored AES-256-GCM encrypted in a table no browser client can read; they refresh automatically,
and a revoked or expired grant shows **Needs attention / Reconnect**.

### 4. Phone calls (Twilio)
1. Buy a voice-capable number. In its configuration:
   - *A call comes in* → Webhook, `POST ${NEXT_PUBLIC_APP_URL}/api/twilio/voice`
   - *Call status changes* → `POST ${NEXT_PUBLIC_APP_URL}/api/twilio/status`
2. Set `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`. In **Settings → Phone & consent**, enter the number and choose
   the assistant that answers. Use **Integrations → Verify Twilio setup** to confirm the webhook.
3. Pick a voice mode:
   - **`media_stream`** (recommended; real-time, barge-in, natural voices). Run the voice server and expose it over TLS:
     ```bash
     npm run voice-server            # listens on VOICE_SERVER_PORT (default 8081), GET /health
     ```
     Set `VOICE_SERVER_WSS_URL=wss://your-host`, `DEEPGRAM_API_KEY` and `ELEVENLABS_API_KEY`. The voice server
     needs the same environment as the web app; it reads `.env.local`/`.env` itself.
   - **`gather`**: no extra services. It uses Twilio speech recognition and `<Say>`. Twilio has no Urdu `<Say>`
     voice, so Urdu salons should use `media_stream` with ElevenLabs.

   If `media_stream` is selected but its requirements are missing, calls fall back to `gather` automatically.

Every Twilio webhook is checked against `X-Twilio-Signature` (unsigned or forged requests get 403), and the
voice server only accepts streams that carry a signed session token for that exact call.
Every call starts with the salon's AI-disclosure and consent message. Recording is off by default; when it
is on, the consent message must mention recording.

### 5. Notifications
Set `RESEND_API_KEY` and `EMAIL_FROM` (a verified domain) for confirmation, reschedule, cancellation and
reminder emails. SMS and WhatsApp turn on when `TWILIO_SMS_FROM` or `TWILIO_WHATSAPP_FROM` is set. Every
attempt is logged in `notifications`. A message is marked `sent` only after the provider returns a message ID.

Reminders: schedule `GET /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET`. `vercel.json`
already runs it hourly on Vercel.

---

## How booking works

1. The assistant collects service, date and time, then calls `check_availability`. Slots come from business hours,
   staff working hours and time off, existing appointments plus a buffer, minimum notice and the booking
   window, and Google Calendar busy times. Nothing is hard-coded.
2. It reads the details back. Only after the customer explicitly confirms does it call `book_appointment`
   with `customer_confirmed: true`.
3. The engine re-checks the slot and inserts a `pending` appointment. A Postgres exclusion constraint makes
   double booking impossible, even under concurrency. Next it creates the Google event and only then
   marks the appointment `confirmed`. If the calendar fails, the appointment is rolled back and the customer
   is told it could not be confirmed.
4. Rescheduling and cancelling through the AI require the booking ID plus the matching phone number.
5. Every attempt, including failures, is written to `booking_logs`.

**Dry run.** Test conversations (assistant **Testing** tab and **Testing Lab**) use dry-run mode by default.
Availability is real, but bookings, reschedules and cancellations are simulated and nothing is written.
Live test mode exists and carries a clear warning.

## Security model
- Row-level security on every table: each salon's data is visible only to its own members. Owners and admins
  can write; staff are read-only. Users cannot change their own role or salon.
- The service-role client is used only after the session, a signed token or the Twilio signature has been
  verified. Queries always filter by `salon_id`.
- Secrets live only in server environment variables. Nothing secret is bundled for the browser.
- All inputs are validated with Zod. Public chat endpoints are rate-limited and use signed, expiring
  session tokens.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript |
| `npm run voice-server` | Twilio Media Streams voice server |

Database tests (RLS isolation, double-booking constraint, RPCs) are in `supabase/tests/`. Run them against a
scratch Postgres 15+ with `psql -f supabase/tests/supabase_shim.sql -f supabase/migrations/*.sql -f supabase/tests/rls_and_booking_test.sql`.

See `DEVELOPMENT_STATUS.md` for what has been verified and what still needs real credentials.
