-- What a driver may know about the customer of one of their own deliveries.
-- RLS keeps drivers out of profiles, so this function returns only a display name ("Maya R.")
-- and the drop-off position, and the position only while the delivery is still to be done.
-- Read-only, so no row lock is needed.
create or replace function public.driver_delivery_drops(p_delivery uuid default null)
returns table (delivery_id uuid, display_name text, lat double precision, lng double precision)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_fully_signed_in() or my_role() is distinct from 'driver' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  select
    d.id,
    -- first name and the initial of the last word; a single word is kept as it is
    case when btrim(p.full_name) ~ '\s'
      then split_part(btrim(p.full_name), ' ', 1) || ' ' || upper(left((regexp_match(btrim(p.full_name), '(\S+)$'))[1], 1)) || '.'
      else btrim(p.full_name)
    end,
    case when d.status in ('assigned', 'picked_up') then p.lat end,
    case when d.status in ('assigned', 'picked_up') then p.lng end
  from deliveries d
  join orders o on o.id = d.order_id
  join profiles p on p.id = o.customer_id
  where d.driver_id = auth.uid()
    and d.status <> 'cancelled'
    and (p_delivery is null or d.id = p_delivery);
end $$;
revoke execute on function public.driver_delivery_drops(uuid) from public, anon;
grant execute on function public.driver_delivery_drops(uuid) to authenticated;
