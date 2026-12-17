-- order_items are readable only through an order the caller may read
begin;
select plan(9);

create schema tests;

create function tests.act_as(p_uid uuid, p_methods text[]) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'amr', (select coalesce(json_agg(json_build_object('method', m, 'timestamp', extract(epoch from now())::bigint)), '[]'::json)
            from unnest(p_methods) m)
  )::text, true);
$$;

-- Customers A and B, drivers 1 and 2. Order A is delivered by driver 1, order B by driver 2.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'a@oi.local'),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', 'b@oi.local'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'd1@oi.local'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'd2@oi.local');
insert into profiles (id, role, full_name, phone) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'customer', 'Customer A', '+15550001001'),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', 'customer', 'Customer B', '+15550001002'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', 'driver', 'Driver 1', '+15550001003'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', 'driver', 'Driver 2', '+15550001004');
insert into login_steps (user_id, password_verified_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', now() - interval '1 minute'),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', now() - interval '1 minute'),
  ('d1d1d1d1-0000-0000-0000-0000000000d1', now() - interval '1 minute'),
  ('d2d2d2d2-0000-0000-0000-0000000000d2', now() - interval '1 minute');
insert into products (id, name, unit, price_cents) values
  ('99999999-0000-0000-0000-0000000000f1', 'Items Test Product', '1 unit', 100);
insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address) values
  ('0a0a0a0a-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'paid', 100, 0, 0, 100, '1 A St'),
  ('0b0b0b0b-0000-0000-0000-0000000000b2', 'bbbbbbbb-0000-0000-0000-0000000000b2', 'paid', 100, 0, 0, 100, '2 B St');
insert into order_items (order_id, product_id, name, unit_price_cents, quantity) values
  ('0a0a0a0a-0000-0000-0000-0000000000a1', '99999999-0000-0000-0000-0000000000f1', 'Items Test Product', 100, 1),
  ('0b0b0b0b-0000-0000-0000-0000000000b2', '99999999-0000-0000-0000-0000000000f1', 'Items Test Product', 100, 2);
insert into deliveries (id, order_id, driver_id, status) values
  ('e1e1e1e1-0000-0000-0000-0000000000e1', '0a0a0a0a-0000-0000-0000-0000000000a1', 'd1d1d1d1-0000-0000-0000-0000000000d1', 'assigned'),
  ('e2e2e2e2-0000-0000-0000-0000000000e2', '0b0b0b0b-0000-0000-0000-0000000000b2', 'd2d2d2d2-0000-0000-0000-0000000000d2', 'assigned');

-- ===== Customer A =====
select tests.act_as('aaaaaaaa-0000-0000-0000-0000000000a1', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from order_items where order_id = '0a0a0a0a-0000-0000-0000-0000000000a1'), 1, 'customer A reads own order items');
select is((select count(*)::int from order_items where order_id = '0b0b0b0b-0000-0000-0000-0000000000b2'), 0, 'customer A cannot read B''s order items');
select throws_ok(
  $$insert into order_items (order_id, product_id, name, unit_price_cents, quantity)
    values ('0a0a0a0a-0000-0000-0000-0000000000a1', '99999999-0000-0000-0000-0000000000f1', 'x', 1, 1)$$,
  '42501', null, 'customer cannot insert order items');

-- ===== Driver 1 =====
reset role;
select tests.act_as('d1d1d1d1-0000-0000-0000-0000000000d1', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from order_items where order_id = '0a0a0a0a-0000-0000-0000-0000000000a1'), 1, 'driver 1 reads the items of own delivery');
select is((select count(*)::int from order_items where order_id = '0b0b0b0b-0000-0000-0000-0000000000b2'), 0, 'driver 1 cannot read another driver''s items');

-- ===== Driver 2 =====
reset role;
select tests.act_as('d2d2d2d2-0000-0000-0000-0000000000d2', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from order_items), 1, 'driver 2 reads only own delivery items');

-- ===== anon =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from order_items), 0, 'anon reads no order items');

-- ===== password-only session (no otp step) =====
reset role;
select tests.act_as('aaaaaaaa-0000-0000-0000-0000000000a1', array['password']);
set local role authenticated;
select is((select count(*)::int from order_items), 0, 'password-only session reads no order items');

-- ===== a customer with no orders =====
reset role;
insert into auth.users (id, email) values ('cccccccc-0000-0000-0000-0000000000c3', 'c@oi.local');
insert into profiles (id, role, full_name, phone) values ('cccccccc-0000-0000-0000-0000000000c3', 'customer', 'Customer C', '+15550001005');
insert into login_steps (user_id, password_verified_at) values ('cccccccc-0000-0000-0000-0000000000c3', now() - interval '1 minute');
select tests.act_as('cccccccc-0000-0000-0000-0000000000c3', array['password','otp']);
set local role authenticated;
select is((select count(*)::int from order_items), 0, 'a customer with no orders reads no order items');

select * from finish();
rollback;
