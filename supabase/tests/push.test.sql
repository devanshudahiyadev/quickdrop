-- Realtime publication and the new-delivery webhook trigger
begin;
select plan(11);

select ok(exists (select 1 from pg_trigger where tgname = 'deliveries_notify_driver' and tgrelid = 'public.deliveries'::regclass), 'deliveries has the notify trigger');
select is((select count(*)::int from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
  and tablename in ('orders', 'deliveries', 'driver_locations')), 3, 'orders, deliveries, driver_locations are in the realtime publication');
select is((select count(*)::int from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
  and tablename in ('stripe_events', 'login_steps', 'device_tokens', 'profiles')), 0, 'no other table is published');

insert into auth.users (id, email) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'c@push.local'),
  ('d1d1d1d1-0000-0000-0000-000000000001', 'd@push.local');
insert into profiles (id, role, full_name, phone) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'customer', 'Customer', '+15552000001'),
  ('d1d1d1d1-0000-0000-0000-000000000001', 'driver', 'Driver', '+15552000002');
insert into orders (id, customer_id, status, subtotal_cents, delivery_fee_cents, tax_cents, total_cents, delivery_address) values
  ('a0000000-0000-0000-0000-00000000000a', 'c1c1c1c1-0000-0000-0000-000000000001', 'paid', 1000, 399, 182, 1581, '1 A St'),
  ('b0000000-0000-0000-0000-00000000000b', 'c1c1c1c1-0000-0000-0000-000000000001', 'paid', 1000, 399, 182, 1581, '2 B St');
delete from private.settings;

-- Not configured: the delivery is still created, nothing is queued.
select lives_ok($$insert into deliveries (order_id, driver_id) values ('a0000000-0000-0000-0000-00000000000a', 'd1d1d1d1-0000-0000-0000-000000000001')$$,
  'a delivery can be created when the webhook is not configured');
select is((select count(*)::int from net.http_request_queue), 0, 'nothing is queued when not configured');

-- Configured: exactly one request, with the secret header and the delivery in the body.
insert into private.settings (key, value) values
  ('notify_driver_url', 'http://example.invalid/functions/v1/notify-driver'),
  ('notify_webhook_secret', 'test-secret');
insert into deliveries (id, order_id, driver_id) values
  ('dd000000-0000-0000-0000-00000000000d', 'b0000000-0000-0000-0000-00000000000b', 'd1d1d1d1-0000-0000-0000-000000000001');
select is((select count(*)::int from net.http_request_queue), 1, 'one request is queued for the new delivery');
select is((select url from net.http_request_queue), 'http://example.invalid/functions/v1/notify-driver', 'it targets the configured url');
select is((select headers->>'x-webhook-secret' from net.http_request_queue), 'test-secret', 'it carries the secret header');
select is((select (convert_from(body, 'utf8')::jsonb)->'record'->>'id' from net.http_request_queue), 'dd000000-0000-0000-0000-00000000000d', 'the body carries the delivery row');

-- Clients cannot read the settings.
set local role authenticated;
select throws_ok($$select * from private.settings$$, '42501', null, 'authenticated cannot read private.settings');
reset role;
set local role anon;
select throws_ok($$select * from private.settings$$, '42501', null, 'anon cannot read private.settings');
reset role;

select * from finish();
rollback;
