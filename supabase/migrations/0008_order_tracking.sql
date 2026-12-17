-- Live tracking support: the driver's name for the customer, and a server-set location time.

-- "Maya Rivera" -> "Maya R."; a single word is kept as it is. Pure, so any role may use it.
create or replace function public.display_name(p_full text) returns text
language sql immutable set search_path = public as $$
  select case when btrim(p_full) ~ '\s'
    then split_part(btrim(p_full), ' ', 1) || ' ' || upper(left((regexp_match(btrim(p_full), '(\S+)$'))[1], 1)) || '.'
    else btrim(p_full)
  end;
$$;
revoke execute on function public.display_name(text) from public, anon;
grant execute on function public.display_name(text) to authenticated;

-- RLS keeps customers out of profiles, so the driver's name comes from here: only for the caller's
-- own order, and only once a driver is assigned (null otherwise). Read-only, so no row lock.
create or replace function public.order_driver_name(p_order uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_name text;
begin
  if not is_fully_signed_in() or my_role() is distinct from 'customer' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select display_name(p.full_name) into v_name
  from orders o
  join deliveries d on d.order_id = o.id
  join profiles p on p.id = d.driver_id
  where o.id = p_order and o.customer_id = auth.uid();
  return v_name;
end $$;
revoke execute on function public.order_driver_name(uuid) from public, anon;
grant execute on function public.order_driver_name(uuid) to authenticated;

-- The phone sends recorded_at, but the customer's phone compares it with its own clock, and two phone
-- clocks drift apart. The server stamps every write instead, so "Updated n s ago" and the stale check
-- rest on one clock.
create or replace function public.driver_locations_set_time() returns trigger
language plpgsql as $$
begin
  new.recorded_at := now();
  return new;
end $$;
revoke execute on function public.driver_locations_set_time() from public, anon, authenticated;

create trigger driver_locations_set_time
before insert or update on driver_locations
for each row execute function public.driver_locations_set_time();
