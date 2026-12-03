-- Run after supabase_shim.sql + migrations on a throwaway local database.
\set ON_ERROR_STOP 1
grant all on all tables in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated;

insert into auth.users values
  ('00000000-0000-0000-0000-0000000000a1', 'owner-a@test'),
  ('00000000-0000-0000-0000-0000000000a2', 'staff-a@test'),
  ('00000000-0000-0000-0000-0000000000b1', 'owner-b@test');
insert into public.salons (id, name, slug) values
  ('10000000-0000-0000-0000-00000000000a', 'Salon A', 'salon-a'),
  ('10000000-0000-0000-0000-00000000000b', 'Salon B', 'salon-b');
insert into public.salon_settings (salon_id) values
  ('10000000-0000-0000-0000-00000000000a'), ('10000000-0000-0000-0000-00000000000b');
insert into public.profiles (id, salon_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'owner'),
  ('00000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-00000000000a', 'staff'),
  ('00000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-00000000000b', 'owner');
insert into public.services (id, salon_id, name, price, duration_minutes) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Haircut', 1500, 45),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'Facial', 3000, 60);
insert into public.staff (id, salon_id, full_name) values
  ('30000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Ayesha');
insert into public.customers (id, salon_id, full_name, phone, phone_normalized) values
  ('40000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Sarah', '03001234567', '+923001234567');

-- Double booking: second overlapping active appointment must fail.
insert into public.appointments (salon_id, customer_id, service_id, staff_id, starts_at, ends_at, duration_minutes, price, status, source)
values ('10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a',
        '30000000-0000-0000-0000-00000000000a', '2030-01-10 10:00+00', '2030-01-10 10:45+00', 45, 1500, 'confirmed', 'chat');
do $$ begin
  insert into public.appointments (salon_id, customer_id, service_id, staff_id, starts_at, ends_at, duration_minutes, price, status, source)
  values ('10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a',
          '30000000-0000-0000-0000-00000000000a', '2030-01-10 10:30+00', '2030-01-10 11:15+00', 45, 1500, 'pending', 'chat');
  raise exception 'FAIL: overlapping booking was accepted';
exception when exclusion_violation then raise notice 'PASS: overlap rejected';
end $$;
-- Back-to-back is fine; cancelled rows do not block.
insert into public.appointments (salon_id, customer_id, service_id, staff_id, starts_at, ends_at, duration_minutes, price, status, source)
values ('10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a',
        '30000000-0000-0000-0000-00000000000a', '2030-01-10 10:45+00', '2030-01-10 11:30+00', 45, 1500, 'cancelled', 'admin');
insert into public.appointments (salon_id, customer_id, service_id, staff_id, starts_at, ends_at, duration_minutes, price, status, source)
values ('10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a',
        '30000000-0000-0000-0000-00000000000a', '2030-01-10 10:45+00', '2030-01-10 11:30+00', 45, 1500, 'confirmed', 'admin');
\echo PASS: adjacent and cancelled-overlap bookings accepted

-- RLS: owner B cannot see salon A data.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $$ begin
  if (select count(*) from public.services) <> 1 then raise exception 'FAIL: B sees % services', (select count(*) from public.services); end if;
  if exists (select 1 from public.appointments) then raise exception 'FAIL: B sees A appointments'; end if;
  if exists (select 1 from public.google_integrations) then raise exception 'FAIL: tokens table readable'; end if;
  raise notice 'PASS: cross-salon isolation';
end $$;
-- B cannot write into A.
do $$ begin
  insert into public.services (salon_id, name, price, duration_minutes)
  values ('10000000-0000-0000-0000-00000000000a', 'Hack', 1, 10);
  raise exception 'FAIL: cross-salon insert allowed';
exception when insufficient_privilege then raise notice 'PASS: cross-salon insert blocked';
end $$;

-- Staff role in A: can read, cannot write.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $$ begin
  if (select count(*) from public.appointments) <> 3 then raise exception 'FAIL: staff read'; end if;
  insert into public.services (salon_id, name, price, duration_minutes)
  values ('10000000-0000-0000-0000-00000000000a', 'Nope', 1, 10);
  raise exception 'FAIL: staff insert allowed';
exception when insufficient_privilege then raise notice 'PASS: staff is read-only';
end $$;
-- Staff cannot escalate own role.
do $$ begin
  update public.profiles set role = 'owner' where id = '00000000-0000-0000-0000-0000000000a2';
  raise exception 'FAIL: role escalation allowed';
exception when insufficient_privilege then raise notice 'PASS: role escalation blocked';
end $$;

-- Owner A: stats function works under RLS.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.dashboard_stats() ->> 'total_appointments' as total_appts,
       public.dashboard_stats() ->> 'upcoming_appointments' as upcoming;
select count(*) as timeseries_days from public.appointments_timeseries(14);
select public.analytics_summary(30) -> 'staff_performance' as staff_perf;
reset role;
\echo ALL TESTS DONE
