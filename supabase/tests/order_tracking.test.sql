-- order_driver_name, display_name and the server-set location time
begin;
select plan(19);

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
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'c1@ot.local'),
  ('c2c2c2c2-0000-0000-0000-0000000000c2', 'c2@ot.local'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'd1@ot.local');
insert into profiles (id, role, full_name, phone) values
  ('c1c1c1c1-0000-0000-0000-0000000000c1', 'customer', 'Customer One', '+15550004001'),
  ('c2c2c2c2-0000-0000-0000-0000000000c2', 'customer', 'Customer Two', '+15550004002'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'driver', 'Sam Taylor', '+15550004003');
insert into login_steps (user_id, password_verified_at) values
  ('c1c1c1c1-0000-0000-0000-0000000000c1', now() - interval '1 minute'),
  ('c2c2c2c2-0000-0000-0000-0000000000c2', now() - interval '1 minute'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', now() - interval '1 minute');
-- Customer 1's order has a driver; customer 2's order has none yet
insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address) values
  ('0a0a0a0a-0000-0000-0000-0000000000a1', 'c1c1c1c1-0000-0000-0000-0000000000c1', 'paid', 100, 0, 0, 100, '1 A St'),
  ('0b0b0b0b-0000-0000-0000-0000000000b2', 'c2c2c2c2-0000-0000-0000-0000000000c2', 'paid', 100, 0, 0, 100, '2 B St');
insert into deliveries (id, order_id, driver_id, status) values
  ('e1e1e1e1-0000-0000-0000-0000000000e1', '0a0a0a0a-0000-0000-0000-0000000000a1', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'picked_up');

-- ===== display_name =====
select is(display_name('Maya Rivera'), 'Maya R.', 'first name and last initial');
select is(display_name('  Ana Maria  Perez '), 'Ana P.', 'extra spaces and a middle name: first word and last initial');
select is(display_name('Cher'), 'Cher', 'a single name is kept');
select is(display_name(null), null, 'null stays null');

-- ===== Customer 1 =====
select tests.act_as('c1c1c1c1-0000-0000-0000-0000000000c1', array['password','otp']);
set local role authenticated;
select is(order_driver_name('0a0a0a0a-0000-0000-0000-0000000000a1'), 'Sam T.', 'a customer gets the name of their own order''s driver');
select is(order_driver_name('0b0b0b0b-0000-0000-0000-0000000000b2'), null, 'another customer''s order gives nothing');
select is(order_driver_name('00000000-0000-0000-0000-000000000000'), null, 'an unknown order gives nothing');

-- ===== Customer 2: own order, no driver yet =====
reset role;
select tests.act_as('c2c2c2c2-0000-0000-0000-0000000000c2', array['password','otp']);
set local role authenticated;
select is(order_driver_name('0b0b0b0b-0000-0000-0000-0000000000b2'), null, 'an own order with no driver yet gives nothing');
select is(order_driver_name('0a0a0a0a-0000-0000-0000-0000000000a1'), null, 'customer 2 cannot learn customer 1''s driver');

-- ===== Refusals =====
reset role;
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;
select throws_ok($$select order_driver_name('0a0a0a0a-0000-0000-0000-0000000000a1')$$, '42501', null, 'a driver is refused');

reset role;
select tests.act_as('c1c1c1c1-0000-0000-0000-0000000000c1', array['password']);
set local role authenticated;
select throws_ok($$select order_driver_name('0a0a0a0a-0000-0000-0000-0000000000a1')$$, '42501', null, 'a password-only session is refused');

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select order_driver_name('0a0a0a0a-0000-0000-0000-0000000000a1')$$, '42501', null, 'anon cannot execute the function');

-- ===== driver_locations: the server sets recorded_at =====
reset role;
insert into driver_locations (driver_id, lat, lng, recorded_at)
values ('d1d1d1d1-0000-0000-0000-0000000000d1', 43.65, -79.38, now() - interval '1 day');
select ok((select recorded_at = now() from driver_locations where driver_id = 'd1d1d1d1-0000-0000-0000-0000000000d1'),
  'an insert with a time in the past is stamped with the server time');

update driver_locations set lat = 43.66, recorded_at = now() + interval '1 day'
where driver_id = 'd1d1d1d1-0000-0000-0000-0000000000d1';
select ok((select recorded_at = now() from driver_locations where driver_id = 'd1d1d1d1-0000-0000-0000-0000000000d1'),
  'an update with a time in the future is stamped with the server time');

-- the same through the driver's own RLS path (the way the app writes it)
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;
select lives_ok(
  $$insert into driver_locations (driver_id, lat, lng, recorded_at)
    values ('d1d1d1d1-0000-0000-0000-0000000000d1', 43.67, -79.39, now() - interval '1 hour')
    on conflict (driver_id) do update set lat = excluded.lat, lng = excluded.lng, recorded_at = excluded.recorded_at$$,
  'the driver can upsert their own position');
reset role;
select ok((select recorded_at = now() and lat = 43.67 from driver_locations where driver_id = 'd1d1d1d1-0000-0000-0000-0000000000d1'),
  'the app''s upsert gets the server time and keeps the new position');

-- ===== Who can read a driver's position: only the customer whose order that driver is delivering =====
insert into auth.users (id, email) values ('d2d2d2d2-0000-0000-0000-0000000000d2', 'd2@ot.local');
insert into profiles (id, role, full_name, phone) values
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'driver', 'Lee Walker', '+15550004004');
insert into deliveries (id, order_id, driver_id, status) values
  ('e2e2e2e2-0000-0000-0000-0000000000e2', '0b0b0b0b-0000-0000-0000-0000000000b2', 'd2d2d2d2-0000-0000-0000-0000000000d2', 'picked_up');
insert into driver_locations (driver_id, lat, lng) values ('d2d2d2d2-0000-0000-0000-0000000000d2', 43.70, -79.40);

select tests.act_as('c1c1c1c1-0000-0000-0000-0000000000c1', array['password','otp']);
set local role authenticated;
select results_eq($$select driver_id from driver_locations$$,
  $$values ('d1d1d1d1-0000-0000-0000-0000000000d1'::uuid)$$,
  'with two drivers on the road, a customer reads only their own driver''s position');

reset role;
select tests.act_as('c2c2c2c2-0000-0000-0000-0000000000c2', array['password','otp']);
set local role authenticated;
select results_eq($$select driver_id from driver_locations$$,
  $$values ('d2d2d2d2-0000-0000-0000-0000000000d2'::uuid)$$,
  'the other customer reads only theirs');

-- Their driver delivers: the position disappears for them, the other customer is unaffected
reset role;
update deliveries set status = 'delivered' where id = 'e2e2e2e2-0000-0000-0000-0000000000e2';
select tests.act_as('c2c2c2c2-0000-0000-0000-0000000000c2', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from driver_locations), 0, 'once their own delivery is delivered a customer reads no position at all');
reset role;

select * from finish();
rollback;
