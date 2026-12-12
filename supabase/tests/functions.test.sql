-- Delivery and payment functions: every allowed and refused transition, and idempotency
begin;
select plan(47);

create schema tests;
grant usage on schema tests to authenticated, anon, service_role;

create function tests.act_as(p_uid uuid, p_methods text[]) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_uid,
    'role', 'authenticated',
    'amr', (select coalesce(json_agg(json_build_object('method', m, 'timestamp', extract(epoch from now())::bigint)), '[]'::json)
            from unnest(p_methods) m)
  )::text, true);
$$;

create function tests.mk_order(p_id uuid, p_status order_status) returns void language sql as $$
  insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address)
  values (p_id, 'c1c1c1c1-0000-0000-0000-000000000001', p_status, 1000, 399, 182, 1581, '1 Test St');
$$;

-- The local database may already hold the seeded drivers; start from a known set.
delete from profiles where role = 'driver';

insert into auth.users (id, email) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'c@fn.local'),
  ('d1d1d1d1-0000-0000-0000-000000000001', 'd1@fn.local'),
  ('d2d2d2d2-0000-0000-0000-000000000002', 'd2@fn.local'),
  ('d3d3d3d3-0000-0000-0000-000000000003', 'd3@fn.local');
insert into profiles (id, role, full_name, phone) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'customer', 'Customer', '+15551000001'),
  ('d1d1d1d1-0000-0000-0000-000000000001', 'driver', 'Driver 1', '+15551000002'),
  ('d2d2d2d2-0000-0000-0000-000000000002', 'driver', 'Driver 2', '+15551000003'),
  ('d3d3d3d3-0000-0000-0000-000000000003', 'driver', 'Driver 3', '+15551000004');
insert into login_steps (user_id, password_verified_at)
  select id, now() - interval '1 minute' from auth.users where email like '%@fn.local';

-- advance_delivery fixtures: dA, dB, dD belong to driver 1, dC to driver 2.
select tests.mk_order('a0000000-0000-0000-0000-00000000000a', 'paid');
select tests.mk_order('b0000000-0000-0000-0000-00000000000b', 'paid');
select tests.mk_order('c0000000-0000-0000-0000-00000000000c', 'paid');
select tests.mk_order('d0000000-0000-0000-0000-00000000000d', 'paid');
insert into deliveries (id, order_id, driver_id, status) values
  ('aa000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a', 'd1d1d1d1-0000-0000-0000-000000000001', 'assigned'),
  ('bb000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-00000000000b', 'd1d1d1d1-0000-0000-0000-000000000001', 'assigned'),
  ('cc000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-00000000000c', 'd2d2d2d2-0000-0000-0000-000000000002', 'assigned'),
  ('dd000000-0000-0000-0000-00000000000d', 'd0000000-0000-0000-0000-00000000000d', 'd1d1d1d1-0000-0000-0000-000000000001', 'delivered');

-- ===== advance_delivery =====
select tests.act_as('d1d1d1d1-0000-0000-0000-000000000001', array['password','otp']);
set local role authenticated;

select is((select (advance_delivery('aa000000-0000-0000-0000-00000000000a', 'picked_up')).status::text), 'picked_up', 'assigned -> picked_up allowed');
select ok((select picked_up_at is not null from deliveries where id = 'aa000000-0000-0000-0000-00000000000a'), 'picked_up_at is set');
select is((select (advance_delivery('aa000000-0000-0000-0000-00000000000a', 'delivered')).status::text), 'delivered', 'picked_up -> delivered allowed');
select ok((select delivered_at is not null from deliveries where id = 'aa000000-0000-0000-0000-00000000000a'), 'delivered_at is set');

select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'delivered')$$, '22023', null, 'assigned -> delivered refused');
select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'cancelled')$$, '22023', null, 'driver cannot cancel');
select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'assigned')$$, '22023', null, 'assigned -> assigned refused');
select throws_ok($$select advance_delivery('dd000000-0000-0000-0000-00000000000d', 'picked_up')$$, '22023', null, 'delivered -> picked_up refused');
select throws_ok($$select advance_delivery('aa000000-0000-0000-0000-00000000000a', 'delivered')$$, '22023', null, 'delivered -> delivered refused');
select throws_ok($$select advance_delivery('cc000000-0000-0000-0000-00000000000c', 'picked_up')$$, 'P0002', null, 'driver cannot advance another driver''s delivery');

select tests.act_as('c1c1c1c1-0000-0000-0000-000000000001', array['password','otp']);
select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'picked_up')$$, '42501', null, 'customer cannot advance a delivery');
select tests.act_as('d1d1d1d1-0000-0000-0000-000000000001', array['password']);
select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'picked_up')$$, '42501', null, 'password-only session cannot advance a delivery');
reset role;
set local role anon;
select throws_ok($$select advance_delivery('bb000000-0000-0000-0000-00000000000b', 'picked_up')$$, '42501', null, 'anon cannot execute advance_delivery');
reset role;
select is((select status::text from deliveries where id = 'bb000000-0000-0000-0000-00000000000b'), 'assigned', 'refused calls changed nothing');

-- ===== assign_driver (driver 1 and 2 have one active delivery each, driver 3 none) =====
select tests.mk_order('e0000000-0000-0000-0000-00000000000e', 'paid');
select tests.mk_order('f0000000-0000-0000-0000-00000000000f', 'paid');
select tests.mk_order('90000000-0000-0000-0000-000000000009', 'paid');
create temp table assigned as select assign_driver('e0000000-0000-0000-0000-00000000000e') as d;
select is((select (d).driver_id from assigned), 'd3d3d3d3-0000-0000-0000-000000000003'::uuid, 'assign_driver picks the driver with the fewest active deliveries');
select is((select (d).status::text from assigned), 'assigned', 'new delivery is assigned');
select is((select (assign_driver('e0000000-0000-0000-0000-00000000000e')).id), (select (d).id from assigned), 'assign_driver twice returns the same delivery');
select ok((select (assign_driver('f0000000-0000-0000-0000-00000000000f')).driver_id in
  ('d1d1d1d1-0000-0000-0000-000000000001','d2d2d2d2-0000-0000-0000-000000000002','d3d3d3d3-0000-0000-0000-000000000003')), 'tie goes to one of the tied drivers');
set local role authenticated;
select throws_ok($$select assign_driver('90000000-0000-0000-0000-000000000009')$$, '42501', null, 'authenticated cannot execute assign_driver');
reset role;
set local role anon;
select throws_ok($$select assign_driver('90000000-0000-0000-0000-000000000009')$$, '42501', null, 'anon cannot execute assign_driver');
reset role;
set local role service_role;
select ok((select (assign_driver('90000000-0000-0000-0000-000000000009')).id is not null), 'service role can execute assign_driver');
reset role;

-- ===== mark_paid_and_assign =====
select tests.mk_order('10000000-0000-0000-0000-000000000001', 'pending_payment');
select tests.mk_order('20000000-0000-0000-0000-000000000002', 'pending_payment');
select tests.mk_order('30000000-0000-0000-0000-000000000003', 'cancelled');
create temp table pay1 as select mark_paid_and_assign('10000000-0000-0000-0000-000000000001', 'pi_1', 1581, 'cad') as r;
select is((select r->>'action' from pay1), 'paid', 'matching payment marks the order paid');
select ok((select r->>'delivery_id' is not null from pay1), 'a delivery is returned');
select ok((select status = 'paid' and paid_at is not null and stripe_payment_intent_id = 'pi_1' from orders where id = '10000000-0000-0000-0000-000000000001'), 'order is paid with paid_at and payment intent');
select is((select count(*)::int from deliveries where order_id = '10000000-0000-0000-0000-000000000001'), 1, 'exactly one delivery');
create temp table pay2 as select mark_paid_and_assign('10000000-0000-0000-0000-000000000001', 'pi_1', 1581, 'cad') as r;
select is((select r->>'action' from pay2), 'noop', 'second call is a no-op');
select is((select r->>'status' from pay2), 'paid', 'second call reports the current status');
select is((select count(*)::int from deliveries where order_id = '10000000-0000-0000-0000-000000000001'), 1, 'second call creates no second delivery');

select is((select mark_paid_and_assign('20000000-0000-0000-0000-000000000002', 'pi_2', 1580, 'cad')->>'action'), 'mismatch', 'wrong amount is a mismatch');
select is((select mark_paid_and_assign('20000000-0000-0000-0000-000000000002', 'pi_2', 1581, 'usd')->>'action'), 'mismatch', 'wrong currency is a mismatch');
select is((select status::text from orders where id = '20000000-0000-0000-0000-000000000002'), 'pending_payment', 'mismatch leaves the order pending');
select is((select count(*)::int from deliveries where order_id = '20000000-0000-0000-0000-000000000002'), 0, 'mismatch creates no delivery');

select is((select mark_paid_and_assign('30000000-0000-0000-0000-000000000003', 'pi_3', 1581, 'cad')->>'status'), 'cancelled', 'payment on a cancelled order is a no-op');
select is((select count(*)::int from deliveries where order_id = '30000000-0000-0000-0000-000000000003'), 0, 'cancelled order gets no delivery');

set local role authenticated;
select throws_ok($$select mark_paid_and_assign('20000000-0000-0000-0000-000000000002', 'pi_2', 1581, 'cad')$$, '42501', null, 'authenticated cannot execute mark_paid_and_assign');
reset role;
set local role anon;
select throws_ok($$select mark_paid_and_assign('20000000-0000-0000-0000-000000000002', 'pi_2', 1581, 'cad')$$, '42501', null, 'anon cannot execute mark_paid_and_assign');
reset role;

-- ===== cancel_order_tx =====
select tests.mk_order('40000000-0000-0000-0000-000000000004', 'pending_payment');
select tests.mk_order('50000000-0000-0000-0000-000000000005', 'paid');
select tests.mk_order('60000000-0000-0000-0000-000000000006', 'paid');
select tests.mk_order('70000000-0000-0000-0000-000000000007', 'cancelled');
insert into deliveries (id, order_id, driver_id, status) values
  ('55000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000005', 'd2d2d2d2-0000-0000-0000-000000000002', 'assigned'),
  ('66000000-0000-0000-0000-000000000006', '60000000-0000-0000-0000-000000000006', 'd2d2d2d2-0000-0000-0000-000000000002', 'picked_up');

select is((select cancel_order_tx('40000000-0000-0000-0000-000000000004', null)->>'action'), 'cancelled', 'unpaid order is cancelled');
select ok((select status = 'cancelled' and cancelled_at is not null from orders where id = '40000000-0000-0000-0000-000000000004'), 'cancelled_at is set');

select is((select cancel_order_tx('50000000-0000-0000-0000-000000000005', 're_1')->>'action'), 'cancelled', 'paid order before pickup is cancelled');
select is((select stripe_refund_id from orders where id = '50000000-0000-0000-0000-000000000005'), 're_1', 'refund id is stored');
select is((select status::text from deliveries where id = '55000000-0000-0000-0000-000000000005'), 'cancelled', 'assigned delivery is cancelled');

select is((select cancel_order_tx('60000000-0000-0000-0000-000000000006', 're_2')->>'action'), 'refused', 'picked up order is refused');
select is((select status::text from orders where id = '60000000-0000-0000-0000-000000000006'), 'paid', 'refused cancel leaves the order paid');
select is((select status::text from deliveries where id = '66000000-0000-0000-0000-000000000006'), 'picked_up', 'refused cancel leaves the delivery picked up');

select is((select cancel_order_tx('70000000-0000-0000-0000-000000000007', 're_3')->>'action'), 'noop', 'already cancelled order is a no-op');

set local role authenticated;
select throws_ok($$select cancel_order_tx('60000000-0000-0000-0000-000000000006', null)$$, '42501', null, 'authenticated cannot execute cancel_order_tx');
reset role;
set local role anon;
select throws_ok($$select cancel_order_tx('60000000-0000-0000-0000-000000000006', null)$$, '42501', null, 'anon cannot execute cancel_order_tx');
reset role;

select * from finish();
rollback;
