-- register_device_token: a driver claims a device token; the same token moves between drivers
begin;
select plan(13);

create schema tests;

create function tests.act_as(p_uid uuid, p_methods text[]) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'amr', (select coalesce(json_agg(json_build_object('method', m, 'timestamp', extract(epoch from now())::bigint)), '[]'::json)
            from unnest(p_methods) m)
  )::text, true);
$$;

insert into auth.users (id, email) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'd1@rt.local'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'd2@rt.local'),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'c1@rt.local');
insert into profiles (id, role, full_name, phone) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'driver', 'Driver One', '+15550003001'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'driver', 'Driver Two', '+15550003002'),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'customer', 'Customer One', '+15550003003');
insert into login_steps (user_id, password_verified_at) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', now() - interval '1 minute'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', now() - interval '1 minute'),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', now() - interval '1 minute');
-- A token that already belongs to driver 1, and an unrelated one that must stay untouched
insert into device_tokens (token, user_id, platform, updated_at) values
  ('tok-shared', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'android', now() - interval '1 day'),
  ('tok-other', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'android', now() - interval '1 day');

-- ===== Driver 1 registers a new token =====
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;
select lives_ok($$select register_device_token('tok-new', 'android')$$, 'driver registers a new token');
select is((select user_id from device_tokens where token = 'tok-new'), 'd1d1d1d1-0000-0000-0000-0000000000d1'::uuid, 'the new token belongs to the caller');
select is((select platform from device_tokens where token = 'tok-new'), 'android', 'the platform is stored');

-- registering the same token again keeps one row and refreshes it
select lives_ok($$select register_device_token('tok-shared', 'ios')$$, 'registering an own token again works');
select is((select count(*)::int from device_tokens where token = 'tok-shared'), 1, 'still exactly one row for the token');
select is((select platform from device_tokens where token = 'tok-shared'), 'ios', 'the platform is updated');
select ok((select updated_at > now() - interval '1 minute' from device_tokens where token = 'tok-shared'), 'updated_at is refreshed');

-- ===== Driver 2 takes over the shared token (same phone, other driver) =====
reset role;
select tests.act_as('d2d2d2d2-0000-0000-0000-0000000000d2', array['password','otp']);
set local role authenticated;
select lives_ok($$select register_device_token('tok-shared', 'android')$$, 'a second driver can register a token that was driver 1''s');
reset role;
select is((select user_id from device_tokens where token = 'tok-shared'), 'd2d2d2d2-0000-0000-0000-0000000000d2'::uuid, 'the token now belongs to driver 2, not driver 1');
select is((select user_id from device_tokens where token = 'tok-other'), 'd1d1d1d1-0000-0000-0000-0000000000d1'::uuid, 'driver 1''s other tokens are untouched');

-- ===== Refusals =====
select tests.act_as('c1c1c1c1-0000-0000-0000-0000000000c1', array['password','otp']);
set local role authenticated;
select throws_ok($$select register_device_token('tok-cust', 'android')$$, '42501', null, 'a customer is refused');

reset role;
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password']);
set local role authenticated;
select throws_ok($$select register_device_token('tok-pw', 'android')$$, '42501', null, 'a password-only session is refused');

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select register_device_token('tok-anon', 'android')$$, '42501', null, 'anon cannot execute the function');

select * from finish();
rollback;
