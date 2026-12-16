-- driver_delivery_drops: name and drop-off position for the caller's own deliveries only
begin;
select plan(14);

create schema tests;

create function tests.act_as(p_uid uuid, p_methods text[]) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'amr', (select coalesce(json_agg(json_build_object('method', m, 'timestamp', extract(epoch from now())::bigint)), '[]'::json)
            from unnest(p_methods) m)
  )::text, true);
$$;

-- Drivers 1 and 2, and five customers with different name shapes
insert into auth.users (id, email) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'd1@dd.local'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'd2@dd.local'),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'c1@dd.local'),
  ('c2c2c2c2-0000-0000-0000-0000000000c2', 'c2@dd.local'),
  ('c3c3c3c3-0000-0000-0000-0000000000c3', 'c3@dd.local'),
  ('c4c4c4c4-0000-0000-0000-0000000000c4', 'c4@dd.local'),
  ('c5c5c5c5-0000-0000-0000-0000000000c5', 'c5@dd.local');
insert into profiles (id, role, full_name, phone, lat, lng) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'driver', 'Driver One', '+15550002001', null, null),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'driver', 'Driver Two', '+15550002002', null, null),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'customer', 'Maya Rivera', '+15550002003', 43.65, -79.38),
  ('c2c2c2c2-0000-0000-0000-0000000000c2', 'customer', '  Ana Maria  Perez ', '+15550002004', 43.66, -79.39),
  ('c3c3c3c3-0000-0000-0000-0000000000c3', 'customer', 'Cher', '+15550002005', 43.67, -79.40),
  ('c4c4c4c4-0000-0000-0000-0000000000c4', 'customer', 'Liam Chen', '+15550002006', 43.68, -79.41),
  ('c5c5c5c5-0000-0000-0000-0000000000c5', 'customer', 'Other Person', '+15550002007', 43.69, -79.42);
insert into login_steps (user_id, password_verified_at) values
  ('d1d1d1d1-0000-0000-0000-0000000000d1', now() - interval '1 minute'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', now() - interval '1 minute'),
  ('c1c1c1c1-0000-0000-0000-0000000000c1', now() - interval '1 minute');

insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address) values
  ('0a0a0a0a-0000-0000-0000-0000000000a1', 'c1c1c1c1-0000-0000-0000-0000000000c1', 'paid', 100, 0, 0, 100, '1 A St'),
  ('0b0b0b0b-0000-0000-0000-0000000000b2', 'c2c2c2c2-0000-0000-0000-0000000000c2', 'paid', 100, 0, 0, 100, '2 B St'),
  ('0c0c0c0c-0000-0000-0000-0000000000c3', 'c3c3c3c3-0000-0000-0000-0000000000c3', 'paid', 100, 0, 0, 100, '3 C St'),
  ('0d0d0d0d-0000-0000-0000-0000000000d4', 'c4c4c4c4-0000-0000-0000-0000000000c4', 'cancelled', 100, 0, 0, 100, '4 D St'),
  ('0e0e0e0e-0000-0000-0000-0000000000e5', 'c5c5c5c5-0000-0000-0000-0000000000c5', 'paid', 100, 0, 0, 100, '5 E St');
-- Driver 1: assigned (Maya), picked up (Ana), delivered (Cher), cancelled (Liam). Driver 2: assigned (Other).
insert into deliveries (id, order_id, driver_id, status) values
  ('e1e1e1e1-0000-0000-0000-0000000000a1', '0a0a0a0a-0000-0000-0000-0000000000a1', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'assigned'),
  ('e1e1e1e1-0000-0000-0000-0000000000b2', '0b0b0b0b-0000-0000-0000-0000000000b2', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'picked_up'),
  ('e1e1e1e1-0000-0000-0000-0000000000c3', '0c0c0c0c-0000-0000-0000-0000000000c3', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'delivered'),
  ('e1e1e1e1-0000-0000-0000-0000000000d4', '0d0d0d0d-0000-0000-0000-0000000000d4', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'cancelled'),
  ('e2e2e2e2-0000-0000-0000-0000000000e5', '0e0e0e0e-0000-0000-0000-0000000000e5', 'd2d2d2d2-0000-0000-0000-0000000000d2', 'assigned');

-- ===== Driver 1 =====
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;

select is((select count(*)::int from driver_delivery_drops()), 3, 'driver 1 gets own active and delivered deliveries, not the cancelled one');
select is((select display_name from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000a1'), 'Maya R.', 'name is first name and last initial');
select is((select display_name from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000b2'), 'Ana P.', 'extra spaces and a middle name: first word and last initial');
select is((select display_name from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000c3'), 'Cher', 'a single name is kept as it is');
select is((select lat from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000a1'), 43.65::double precision, 'assigned: drop-off position returned');
select is((select lng from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000b2'), -79.39::double precision, 'picked up: drop-off position returned');
select is((select (lat is null and lng is null) from driver_delivery_drops() where delivery_id = 'e1e1e1e1-0000-0000-0000-0000000000c3'), true, 'delivered: name only, no position');
select is((select count(*)::int from driver_delivery_drops('e1e1e1e1-0000-0000-0000-0000000000a1')), 1, 'one delivery by id');
select is((select count(*)::int from driver_delivery_drops('e2e2e2e2-0000-0000-0000-0000000000e5')), 0, 'another driver''s delivery id returns nothing');

-- ===== Driver 2 =====
reset role;
select tests.act_as('d2d2d2d2-0000-0000-0000-0000000000d2', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from driver_delivery_drops()), 1, 'driver 2 gets only own delivery');

-- ===== Customer =====
reset role;
select tests.act_as('c1c1c1c1-0000-0000-0000-0000000000c1', array['password','otp']);
set local role authenticated;
select throws_ok($$select * from driver_delivery_drops()$$, '42501', null, 'a customer is refused');

-- ===== Driver with a password-only session =====
reset role;
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password']);
set local role authenticated;
select throws_ok($$select * from driver_delivery_drops()$$, '42501', null, 'a password-only session is refused');

-- ===== Driver whose password step is stale =====
reset role;
update login_steps set password_verified_at = now() - interval '20 minutes' where user_id = 'd1d1d1d1-0000-0000-0000-0000000000d1';
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;
select throws_ok($$select * from driver_delivery_drops()$$, '42501', null, 'a stale password step is refused');

-- ===== anon =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select * from driver_delivery_drops()$$, '42501', null, 'anon cannot execute the function');

select * from finish();
rollback;
