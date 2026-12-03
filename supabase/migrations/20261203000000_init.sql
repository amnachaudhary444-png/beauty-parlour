-- =====================================================================
-- AI Salon Booking Assistant — initial schema
-- Multi-tenant: every business row carries salon_id; RLS isolates salons.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. salons
-- ---------------------------------------------------------------------
create table public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  timezone text not null default 'Asia/Karachi',
  currency text not null default 'PKR' check (char_length(currency) = 3),
  phone text,
  email text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger salons_updated_at before update on public.salons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. profiles (one per auth user; links the user to a salon with a role)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  salon_id uuid references public.salons (id) on delete set null,
  full_name text,
  role text not null default 'staff' check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_salon_idx on public.profiles (salon_id);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Tenant helpers used by RLS. SECURITY DEFINER so they can read profiles
-- without recursive policy evaluation.
create or replace function public.current_salon_id()
returns uuid language sql stable security definer set search_path = public as $$
  select salon_id from public.profiles where id = auth.uid()
$$;

create or replace function public.app_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.can_manage_salon(p_salon uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and salon_id = p_salon and role in ('owner', 'admin')
  )
$$;

-- ---------------------------------------------------------------------
-- 3. salon_settings
-- ---------------------------------------------------------------------
create table public.salon_settings (
  salon_id uuid primary key references public.salons (id) on delete cascade,
  -- {"0":{"open":"10:00","close":"20:00","closed":false}, ... } keyed by weekday (0 = Sunday)
  business_hours jsonb not null default '{
    "0": {"open": "12:00", "close": "18:00", "closed": true},
    "1": {"open": "10:00", "close": "20:00", "closed": false},
    "2": {"open": "10:00", "close": "20:00", "closed": false},
    "3": {"open": "10:00", "close": "20:00", "closed": false},
    "4": {"open": "10:00", "close": "20:00", "closed": false},
    "5": {"open": "10:00", "close": "20:00", "closed": false},
    "6": {"open": "10:00", "close": "20:00", "closed": false}
  }'::jsonb,
  slot_interval_minutes int not null default 30 check (slot_interval_minutes between 5 and 240),
  buffer_minutes int not null default 0 check (buffer_minutes between 0 and 120),
  min_notice_minutes int not null default 60 check (min_notice_minutes between 0 and 10080),
  max_advance_days int not null default 60 check (max_advance_days between 1 and 365),
  cancellation_policy text not null default 'Please cancel or reschedule at least 24 hours before your appointment.',
  require_calendar_sync boolean not null default false,
  calendar_events_block_all_staff boolean not null default true,
  email_notifications_enabled boolean not null default true,
  reminder_hours_before int not null default 24 check (reminder_hours_before between 1 and 168),
  twilio_phone_number text,
  default_phone_assistant_id uuid,
  call_recording_enabled boolean not null default false,
  call_consent_message text not null default 'This call is answered by an AI assistant and may be transcribed to help us serve you.',
  updated_at timestamptz not null default now()
);
create trigger salon_settings_updated_at before update on public.salon_settings
  for each row execute function public.set_updated_at();
create unique index salon_settings_twilio_number_idx
  on public.salon_settings (twilio_phone_number) where twilio_phone_number is not null;

-- ---------------------------------------------------------------------
-- 4. assistants
-- ---------------------------------------------------------------------
create table public.assistants (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  role text not null default 'Virtual Receptionist',
  personality text not null default 'Warm, friendly, professional and helpful.',
  communication_style text not null default 'Concise and natural. Asks one question at a time.',
  language text not null default 'en' check (language in ('en', 'ur', 'en-ur')),
  welcome_message text not null default 'Hello! Welcome to our salon. How can I help you today?',
  system_instructions text not null default '',
  business_description text not null default '',
  is_active boolean not null default true,
  chat_enabled boolean not null default true,
  voice_enabled boolean not null default true,
  phone_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assistants_salon_idx on public.assistants (salon_id);
create trigger assistants_updated_at before update on public.assistants
  for each row execute function public.set_updated_at();

alter table public.salon_settings
  add constraint salon_settings_default_phone_assistant_fk
  foreign key (default_phone_assistant_id) references public.assistants (id) on delete set null;

-- ---------------------------------------------------------------------
-- 5. assistant_configurations
-- ---------------------------------------------------------------------
create table public.assistant_configurations (
  assistant_id uuid primary key references public.assistants (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  ai_provider text not null default 'anthropic' check (ai_provider in ('anthropic')),
  ai_model text not null default 'claude-opus-5-5',
  effort text not null default 'low' check (effort in ('low', 'medium', 'high')),
  voice_provider text not null default 'browser' check (voice_provider in ('browser', 'elevenlabs')),
  voice_id text,
  stt_provider text not null default 'browser' check (stt_provider in ('browser', 'deepgram', 'twilio')),
  tts_provider text not null default 'browser' check (tts_provider in ('browser', 'elevenlabs', 'twilio')),
  speaking_speed numeric(3, 2) not null default 1.00 check (speaking_speed between 0.5 and 2.0),
  voice_language text not null default 'en-US',
  enabled_tools text[] not null default array[
    'check_availability', 'get_services', 'get_service_prices', 'check_staff_availability',
    'book_appointment', 'reschedule_appointment', 'cancel_appointment', 'get_booking_history'
  ],
  -- {"full_name":{"enabled":true,"required":true}, ...}
  data_fields jsonb not null default '{
    "full_name": {"enabled": true, "required": true},
    "phone": {"enabled": true, "required": true},
    "email": {"enabled": true, "required": false},
    "service": {"enabled": true, "required": true},
    "preferred_date": {"enabled": true, "required": true},
    "preferred_time": {"enabled": true, "required": true}
  }'::jsonb,
  updated_at timestamptz not null default now()
);
create trigger assistant_configurations_updated_at before update on public.assistant_configurations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 6. customers
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text not null,
  phone_normalized text not null check (phone_normalized ~ '^\+?[0-9]{7,15}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, phone_normalized)
);
create index customers_salon_name_idx on public.customers (salon_id, full_name);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7. services
-- ---------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  category text,
  price numeric(10, 2) not null check (price >= 0),
  duration_minutes int not null check (duration_minutes between 5 and 600),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (salon_id, name)
);
create index services_salon_idx on public.services (salon_id, is_active);
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 8. staff
-- ---------------------------------------------------------------------
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text,
  phone text,
  role_title text,
  bio text,
  avatar_url text,
  color text not null default '#7c3aed',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_salon_idx on public.staff (salon_id, is_active);
create trigger staff_updated_at before update on public.staff
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 9. staff_services
-- ---------------------------------------------------------------------
create table public.staff_services (
  staff_id uuid not null references public.staff (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  primary key (staff_id, service_id)
);
create index staff_services_service_idx on public.staff_services (service_id);

-- ---------------------------------------------------------------------
-- 10. staff_availability (weekly schedule) + time off
-- ---------------------------------------------------------------------
create table public.staff_availability (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);
create index staff_availability_staff_idx on public.staff_availability (staff_id, weekday);

create table public.staff_time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (ends_at > starts_at)
);
create index staff_time_off_staff_idx on public.staff_time_off (staff_id, starts_at);

-- ---------------------------------------------------------------------
-- 12/13. conversations + messages (declared before appointments for FK)
-- ---------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  assistant_id uuid references public.assistants (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  channel text not null check (channel in ('chat', 'voice', 'phone')),
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned', 'failed')),
  booking_status text not null default 'none'
    check (booking_status in ('none', 'booked', 'rescheduled', 'cancelled', 'failed')),
  is_test boolean not null default false,
  dry_run boolean not null default false,
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds int,
  satisfaction_rating smallint check (satisfaction_rating between 1 and 5),
  customer_name text,
  customer_phone text,
  -- Anthropic Messages API history (content blocks), replayed on each turn.
  llm_state jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index conversations_salon_idx on public.conversations (salon_id, started_at desc);
create index conversations_assistant_idx on public.conversations (assistant_id, started_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool', 'system')),
  content text not null default '',
  tool_name text,
  tool_input jsonb,
  tool_output jsonb,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------
-- 11. appointments
-- ---------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  booking_ref text not null unique
    default ('BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  customer_id uuid not null references public.customers (id) on delete restrict,
  service_id uuid not null references public.services (id) on delete restrict,
  staff_id uuid not null references public.staff (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  duration_minutes int not null check (duration_minutes > 0),
  price numeric(10, 2) not null check (price >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  source text not null check (source in ('chat', 'voice', 'phone', 'admin')),
  google_event_id text,
  google_calendar_id text,
  conversation_id uuid references public.conversations (id) on delete set null,
  notes text,
  cancelled_reason text,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Database-level double-booking protection: a staff member can never hold
  -- two overlapping active appointments, even under concurrent requests.
  constraint appointments_no_overlap exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);
create index appointments_salon_start_idx on public.appointments (salon_id, starts_at);
create index appointments_salon_status_idx on public.appointments (salon_id, status);
create index appointments_customer_idx on public.appointments (customer_id, starts_at desc);
create index appointments_staff_start_idx on public.appointments (staff_id, starts_at);
create trigger appointments_updated_at before update on public.appointments
  for each row execute function public.set_updated_at();

alter table public.conversations
  add column appointment_id uuid references public.appointments (id) on delete set null;

-- ---------------------------------------------------------------------
-- 14. knowledge_base
-- ---------------------------------------------------------------------
create table public.knowledge_base (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  category text not null check (category in (
    'salon_info', 'business_hours', 'address', 'contact', 'services', 'pricing',
    'staff', 'policy', 'faq', 'other'
  )),
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 20000),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index knowledge_base_salon_idx on public.knowledge_base (salon_id, category, sort_order);
create trigger knowledge_base_updated_at before update on public.knowledge_base
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 15. google_integrations (tokens encrypted at the application layer;
--     never readable by browser clients — no RLS policies grant access)
-- ---------------------------------------------------------------------
create table public.google_integrations (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null unique references public.salons (id) on delete cascade,
  google_email text,
  access_token_enc text,
  refresh_token_enc text,
  token_expires_at timestamptz,
  scope text,
  calendar_id text,
  calendar_name text,
  status text not null default 'disconnected' check (status in ('connected', 'error', 'disconnected')),
  last_error text,
  connected_by uuid references auth.users (id) on delete set null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger google_integrations_updated_at before update on public.google_integrations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 16. voice_calls
-- ---------------------------------------------------------------------
create table public.voice_calls (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  assistant_id uuid references public.assistants (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete set null,
  call_sid text not null unique,
  from_number text,
  to_number text,
  direction text not null default 'inbound' check (direction in ('inbound', 'outbound')),
  status text not null default 'ringing' check (status in (
    'queued', 'ringing', 'in-progress', 'completed', 'busy', 'no-answer', 'failed', 'canceled'
  )),
  transport text not null default 'media_stream' check (transport in ('media_stream', 'gather')),
  answered_at timestamptz,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds int,
  booking_result text not null default 'none'
    check (booking_result in ('none', 'booked', 'rescheduled', 'cancelled', 'failed')),
  recording_url text,
  consent_notice_played boolean not null default false,
  created_at timestamptz not null default now()
);
create index voice_calls_salon_idx on public.voice_calls (salon_id, started_at desc);

-- ---------------------------------------------------------------------
-- 17. notifications
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  channel text not null check (channel in ('email', 'sms', 'whatsapp')),
  type text not null check (type in ('confirmation', 'reminder', 'reschedule', 'cancellation')),
  recipient text,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  provider text,
  provider_message_id text,
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_salon_idx on public.notifications (salon_id, created_at desc);
-- Reminder de-duplication is enforced by the atomic claim on appointments.reminder_sent_at
-- (reset when an appointment is rescheduled, so a moved booking gets a fresh reminder).
create index notifications_appointment_idx on public.notifications (appointment_id, type);

-- ---------------------------------------------------------------------
-- 18. booking_logs (audit trail of every booking operation)
-- ---------------------------------------------------------------------
create table public.booking_logs (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete set null,
  action text not null,
  success boolean not null,
  actor text not null check (actor in ('ai', 'admin', 'system')),
  actor_user_id uuid references auth.users (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index booking_logs_salon_idx on public.booking_logs (salon_id, created_at desc);

-- =====================================================================
-- Row Level Security
-- Reads: any member of the salon. Writes: owner/admin only.
-- Public channels (chat widget, phone) run server-side with the service
-- role after their own validation, so no anon policies are granted.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'salon_settings', 'assistants', 'assistant_configurations', 'customers', 'services',
    'staff', 'staff_services', 'staff_availability', 'staff_time_off', 'appointments',
    'conversations', 'messages', 'knowledge_base', 'voice_calls', 'notifications', 'booking_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "%1$s_member_read" on public.%1$I for select to authenticated using (salon_id = public.current_salon_id())', t);
    execute format(
      'create policy "%1$s_admin_insert" on public.%1$I for insert to authenticated with check (public.can_manage_salon(salon_id))', t);
    execute format(
      'create policy "%1$s_admin_update" on public.%1$I for update to authenticated using (public.can_manage_salon(salon_id)) with check (public.can_manage_salon(salon_id))', t);
    execute format(
      'create policy "%1$s_admin_delete" on public.%1$I for delete to authenticated using (public.can_manage_salon(salon_id))', t);
  end loop;
end $$;

alter table public.salons enable row level security;
create policy salons_member_read on public.salons for select to authenticated
  using (id = public.current_salon_id());
create policy salons_admin_update on public.salons for update to authenticated
  using (public.can_manage_salon(id)) with check (public.can_manage_salon(id));

alter table public.profiles enable row level security;
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or salon_id = public.current_salon_id());
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid())
  -- users may edit their own name but not escalate role or switch salon
  with check (id = auth.uid() and role = public.app_user_role() and salon_id is not distinct from public.current_salon_id());

-- OAuth tokens: RLS on, no policies => only the service role can read/write.
alter table public.google_integrations enable row level security;

-- =====================================================================
-- Reporting functions (SECURITY INVOKER: they run under the caller's RLS)
-- =====================================================================
create or replace function public.dashboard_stats()
returns jsonb language sql stable security invoker set search_path = public as $$
  with s as (
    select id, timezone from public.salons where id = public.current_salon_id()
  ),
  a as (
    select ap.*, (ap.starts_at at time zone s.timezone)::date as local_day,
           (now() at time zone s.timezone)::date as today
    from public.appointments ap join s on s.id = ap.salon_id
  ),
  conv as (
    select * from public.conversations c join s on s.id = c.salon_id where not c.is_test
  )
  select jsonb_build_object(
    'total_appointments', (select count(*) from a where status <> 'cancelled'),
    'today_appointments', (select count(*) from a where local_day = today and status in ('pending', 'confirmed', 'completed')),
    'upcoming_appointments', (select count(*) from a where starts_at > now() and status in ('pending', 'confirmed')),
    'completed_appointments', (select count(*) from a where status = 'completed'),
    'cancelled_appointments', (select count(*) from a where status = 'cancelled'),
    'total_customers', (select count(*) from public.customers c join s on s.id = c.salon_id),
    'active_assistants', (select count(*) from public.assistants x join s on s.id = x.salon_id where x.is_active),
    'total_revenue', coalesce((select sum(price) from a where status = 'completed'), 0),
    'booked_revenue', coalesce((select sum(price) from a where status in ('confirmed', 'completed')), 0),
    'total_conversations', (select count(*) from conv),
    'booking_conversations', (select count(*) from conv where booking_status in ('booked', 'rescheduled')),
    'conversion_rate', case when (select count(*) from conv) = 0 then 0
      else round(100.0 * (select count(*) from conv where booking_status = 'booked') / (select count(*) from conv), 1) end
  )
$$;

create or replace function public.appointments_timeseries(p_days int default 30)
returns table (day date, total bigint, completed bigint, cancelled bigint, revenue numeric, ai_bookings bigint)
language sql stable security invoker set search_path = public as $$
  with s as (select id, timezone from public.salons where id = public.current_salon_id()),
  days as (
    select generate_series(
      (now() at time zone (select timezone from s))::date - (p_days - 1),
      (now() at time zone (select timezone from s))::date,
      interval '1 day'
    )::date as day
  ),
  a as (
    select (ap.created_at at time zone s.timezone)::date as d, ap.status, ap.price, ap.source
    from public.appointments ap join s on s.id = ap.salon_id
  )
  select days.day,
    count(a.d) filter (where a.d is not null),
    count(a.d) filter (where a.status = 'completed'),
    count(a.d) filter (where a.status = 'cancelled'),
    coalesce(sum(a.price) filter (where a.status in ('confirmed', 'completed')), 0),
    count(a.d) filter (where a.source in ('chat', 'voice', 'phone'))
  from days left join a on a.d = days.day
  group by days.day order by days.day
$$;

create or replace function public.analytics_summary(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with s as (select id, timezone from public.salons where id = public.current_salon_id()),
  a as (
    select ap.* from public.appointments ap join s on s.id = ap.salon_id
    where ap.created_at >= now() - make_interval(days => p_days)
  ),
  conv as (
    select c.* from public.conversations c join s on s.id = c.salon_id
    where not c.is_test and c.started_at >= now() - make_interval(days => p_days)
  )
  select jsonb_build_object(
    'by_source', coalesce((select jsonb_object_agg(source, n) from (select source, count(*) n from a group by source) x), '{}'::jsonb),
    'popular_services', coalesce((select jsonb_agg(x order by x.bookings desc) from (
      select sv.name, count(*) bookings, coalesce(sum(a.price) filter (where a.status in ('confirmed','completed')), 0) revenue
      from a join public.services sv on sv.id = a.service_id
      where a.status <> 'cancelled' group by sv.name order by count(*) desc limit 8) x), '[]'::jsonb),
    'staff_performance', coalesce((select jsonb_agg(x order by x.appointments desc) from (
      select st.full_name as name, count(*) appointments,
        count(*) filter (where a.status = 'completed') completed,
        coalesce(sum(a.price) filter (where a.status = 'completed'), 0) revenue
      from a join public.staff st on st.id = a.staff_id group by st.full_name) x), '[]'::jsonb),
    'channels', coalesce((select jsonb_agg(x) from (
      select channel, count(*) conversations,
        count(*) filter (where booking_status = 'booked') bookings,
        count(*) filter (where booking_status = 'failed') failed
      from conv group by channel) x), '[]'::jsonb),
    'returning_customers', (select count(*) from (
      select customer_id from public.appointments ap join s on s.id = ap.salon_id
      where ap.status <> 'cancelled' group by customer_id having count(*) > 1) r),
    'customers_with_bookings', (select count(distinct customer_id) from public.appointments ap join s on s.id = ap.salon_id where ap.status <> 'cancelled'),
    'weekly_bookings', (select count(*) from a where a.created_at >= now() - interval '7 days'),
    'monthly_bookings', (select count(*) from a where a.created_at >= now() - interval '30 days'),
    'avg_conversation_seconds', coalesce((select round(avg(duration_seconds)) from conv where duration_seconds is not null), 0),
    'avg_satisfaction', (select round(avg(satisfaction_rating)::numeric, 2) from conv where satisfaction_rating is not null)
  )
$$;

grant execute on function public.dashboard_stats() to authenticated;
grant execute on function public.appointments_timeseries(int) to authenticated;
grant execute on function public.analytics_summary(int) to authenticated;
revoke execute on function public.dashboard_stats() from anon;
revoke execute on function public.appointments_timeseries(int) from anon;
revoke execute on function public.analytics_summary(int) from anon;

-- =====================================================================
-- Storage bucket for service images (public read, salon-scoped writes)
-- Path convention: <salon_id>/<file>
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('service-images', 'service-images', true)
on conflict (id) do nothing;

create policy "service images public read" on storage.objects for select
  using (bucket_id = 'service-images');
create policy "service images admin write" on storage.objects for insert to authenticated
  with check (bucket_id = 'service-images'
    and public.can_manage_salon(((storage.foldername(name))[1])::uuid));
create policy "service images admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'service-images'
    and public.can_manage_salon(((storage.foldername(name))[1])::uuid));
