-- Realtime publication and the notify-driver webhook on new deliveries

create extension if not exists pg_net;

-- Private settings (not exposed by the API, no client access). The webhook URL and secret live
-- here, set per environment, never in a migration:
--   insert into private.settings (key, value) values
--     ('notify_driver_url', 'https://<project-ref>.supabase.co/functions/v1/notify-driver'),
--     ('notify_webhook_secret', '<same value as the NOTIFY_WEBHOOK_SECRET function secret>')
--   on conflict (key) do update set value = excluded.value;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.settings (
  key text primary key,
  value text not null
);
alter table private.settings enable row level security;
revoke all on private.settings from public, anon, authenticated;

-- Posts the new delivery to notify-driver. pg_net sends it after the transaction commits.
-- This must never block or fail the payment transaction that creates the delivery, so a missing
-- setting or a pg_net error only raises a warning.
create or replace function private.notify_driver_on_delivery() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  select value into v_url from private.settings where key = 'notify_driver_url';
  select value into v_secret from private.settings where key = 'notify_webhook_secret';
  if v_url is null or v_secret is null then
    raise warning 'notify-driver is not configured: set notify_driver_url and notify_webhook_secret in private.settings';
    return new;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('type', 'INSERT', 'table', 'deliveries', 'record', to_jsonb(new))
  );
  return new;
exception when others then
  raise warning 'notify-driver trigger failed: %', sqlerrm;
  return new;
end $$;
revoke execute on function private.notify_driver_on_delivery() from public, anon, authenticated;

create trigger deliveries_notify_driver
after insert on public.deliveries
for each row execute function private.notify_driver_on_delivery();

-- Realtime applies RLS, so each user only receives their own rows.
alter publication supabase_realtime add table public.orders, public.deliveries, public.driver_locations;
