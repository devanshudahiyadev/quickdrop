-- Cross-user reads and writes must fail
begin;
select plan(31);

create schema tests;

-- Sets the JWT claims a client would carry. otp_ago / pw: whether the amr has an otp / password step.
create function tests.act_as(p_uid uuid, p_methods text[]) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'amr', (select coalesce(json_agg(json_build_object('method', m, 'timestamp', extract(epoch from now())::bigint)), '[]'::json)
            from unnest(p_methods) m)
  )::text, true);
$$;

-- Users: customer A/B/C, driver 1/2
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local'),
  ('cccccccc-0000-0000-0000-000000000003', 'c@test.local'),
  ('d1d1d1d1-0000-0000-0000-000000000004', 'd1@test.local'),
  ('d2d2d2d2-0000-0000-0000-000000000005', 'd2@test.local');
insert into profiles (id, role, full_name, phone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'customer', 'Customer A', '+15550000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'customer', 'Customer B', '+15550000002'),
  ('cccccccc-0000-0000-0000-000000000003', 'customer', 'Customer C', '+15550000003'),
  ('d1d1d1d1-0000-0000-0000-000000000004', 'driver', 'Driver 1', '+15550000004'),
  ('d2d2d2d2-0000-0000-0000-000000000005', 'driver', 'Driver 2', '+15550000005');

-- A, B and the drivers did a password step a minute ago. C never did.
insert into login_steps (user_id, password_verified_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 minute'),
  ('bbbbbbbb-0000-0000-0000-000000000002', now() - interval '1 minute'),
  ('d1d1d1d1-0000-0000-0000-000000000004', now() - interval '1 minute'),
  ('d2d2d2d2-0000-0000-0000-000000000005', now() - interval '1 minute');

insert into products (id, name, unit, price_cents) values
  ('99999999-0000-0000-0000-000000000001', 'RLS Test Product', '1 unit', 100);

-- Order A (picked up by driver 1), order B (assigned to driver 2)
insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address) values
  ('0a0a0a0a-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'paid', 1000, 399, 182, 1581, '1 A St'),
  ('0b0b0b0b-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'paid', 1000, 399, 182, 1581, '2 B St');
insert into deliveries (id, order_id, driver_id, status) values
  ('e1e1e1e1-0000-0000-0000-000000000001', '0a0a0a0a-0000-0000-0000-000000000001', 'd1d1d1d1-0000-0000-0000-000000000004', 'picked_up'),
  ('e2e2e2e2-0000-0000-0000-000000000002', '0b0b0b0b-0000-0000-0000-000000000002', 'd2d2d2d2-0000-0000-0000-000000000005', 'assigned');
insert into driver_locations (driver_id, lat, lng) values
  ('d1d1d1d1-0000-0000-0000-000000000004', 43.65, -79.38);
insert into stripe_events (id, type) values ('evt_test', 'payment_intent.succeeded');

grant usage on schema tests to authenticated, anon;

-- ===== Customer A, fully signed in (password step + otp) =====
select tests.act_as('aaaaaaaa-0000-0000-0000-000000000001', array['password','otp']);
set local role authenticated;

select is((select count(*)::int from orders where id = '0a0a0a0a-0000-0000-0000-000000000001'), 1, 'customer A reads own order');
select is((select count(*)::int from orders where id = '0b0b0b0b-0000-0000-0000-000000000002'), 0, 'customer A cannot read B''s order');
select is((select count(*)::int from products where name = 'RLS Test Product'), 1, 'customer A reads active products');
select is((select count(*)::int from profiles), 1, 'customer A reads only own profile');
select is((select count(*)::int from deliveries), 1, 'customer A reads only own order''s delivery');
select is((select count(*)::int from driver_locations), 1, 'customer A reads driver location while order is picked_up');

select throws_ok(
  $$insert into orders (customer_id, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 1, 0, 0, 1, 'x')$$,
  '42501', null, 'customer cannot insert orders');
select lives_ok($$update orders set status = 'cancelled', total_cents = 1 where id = '0a0a0a0a-0000-0000-0000-000000000001'$$,
  'customer update runs but matches no rows');
select throws_ok($$insert into deliveries (order_id, driver_id) values ('0a0a0a0a-0000-0000-0000-000000000001', 'd2d2d2d2-0000-0000-0000-000000000005')$$,
  '42501', null, 'customer cannot insert deliveries');
select throws_ok($$insert into products (name, unit, price_cents) values ('x', 'x', 1)$$,
  '42501', null, 'customer cannot insert products');
select throws_ok($$select * from login_steps$$, '42501', null, 'customer cannot read login_steps');
select throws_ok($$select * from stripe_events$$, '42501', null, 'customer cannot read stripe_events');
select throws_ok($$insert into driver_locations (driver_id, lat, lng) values ('aaaaaaaa-0000-0000-0000-000000000001', 1, 1)$$,
  '42501', null, 'customer cannot write a location');
select lives_ok($$insert into device_tokens (token, user_id, platform) values ('tok-a', 'aaaaaaaa-0000-0000-0000-000000000001', 'android')$$,
  'customer writes own device token');
select throws_ok($$insert into device_tokens (token, user_id, platform) values ('tok-b', 'bbbbbbbb-0000-0000-0000-000000000002', 'android')$$,
  '42501', null, 'customer cannot write another user''s device token');

reset role;
select is((select status::text from orders where id = '0a0a0a0a-0000-0000-0000-000000000001'), 'paid', 'order unchanged after customer update');
select is((select total_cents from orders where id = '0a0a0a0a-0000-0000-0000-000000000001'), 1581, 'order total unchanged after customer update');

-- ===== Customer B: own order only, and no driver location (delivery is only assigned) =====
select tests.act_as('bbbbbbbb-0000-0000-0000-000000000002', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from orders), 1, 'customer B reads only own order');
select is((select count(*)::int from driver_locations), 0, 'customer B sees no driver location while delivery is only assigned');

-- Once A's delivery is delivered, A loses the location too.
reset role;
update deliveries set status = 'delivered' where id = 'e1e1e1e1-0000-0000-0000-000000000001';
select tests.act_as('aaaaaaaa-0000-0000-0000-000000000001', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from driver_locations), 0, 'customer A sees no driver location after delivery');
reset role;
update deliveries set status = 'picked_up' where id = 'e1e1e1e1-0000-0000-0000-000000000001';

-- ===== Driver 1 (picked_up delivery) =====
select tests.act_as('d1d1d1d1-0000-0000-0000-000000000004', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from deliveries), 1, 'driver 1 reads only own deliveries');
select is((select count(*)::int from orders), 1, 'driver 1 reads only the order of own delivery');
select lives_ok($$insert into driver_locations (driver_id, lat, lng) values ('d1d1d1d1-0000-0000-0000-000000000004', 43.7, -79.4)
  on conflict (driver_id) do update set lat = excluded.lat, lng = excluded.lng$$,
  'driver upserts own location with a picked_up delivery');

-- ===== Driver 2 (only assigned) =====
select tests.act_as('d2d2d2d2-0000-0000-0000-000000000005', array['password','otp']);
set local role authenticated;
select throws_ok($$insert into driver_locations (driver_id, lat, lng) values ('d2d2d2d2-0000-0000-0000-000000000005', 1, 1)$$,
  '42501', null, 'driver cannot write a location without a picked_up delivery');
select is((select count(*)::int from deliveries), 1, 'driver 2 reads only own deliveries');

-- ===== anon =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from orders), 0, 'anon reads no orders');
select is((select count(*)::int from products), 0, 'anon reads no products');
select is((select count(*)::int from profiles), 0, 'anon reads no profiles');

-- ===== password-only session (no otp step) =====
reset role;
select tests.act_as('aaaaaaaa-0000-0000-0000-000000000001', array['password']);
set local role authenticated;
select is((select count(*)::int from orders) + (select count(*)::int from products) + (select count(*)::int from profiles), 0,
  'password-only session reads nothing');

-- ===== otp session without a recent password step =====
reset role;
select tests.act_as('cccccccc-0000-0000-0000-000000000003', array['otp']);
set local role authenticated;
select is((select count(*)::int from products), 0, 'otp session with no login_steps row reads nothing');
reset role;
insert into login_steps (user_id, password_verified_at) values ('cccccccc-0000-0000-0000-000000000003', now() - interval '20 minutes');
select tests.act_as('cccccccc-0000-0000-0000-000000000003', array['otp']);
set local role authenticated;
select is((select count(*)::int from products), 0, 'otp session with a stale (20 min) login_steps row reads nothing');

select * from finish();
rollback;
