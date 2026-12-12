-- advance_delivery, assign_driver, mark_paid_and_assign, cancel_order_tx

-- Driver status change: assigned -> picked_up -> delivered, only on the driver's own delivery.
create or replace function public.advance_delivery(p_delivery uuid, p_to delivery_status)
returns deliveries language plpgsql security definer set search_path = public as $$
declare d deliveries;
begin
  if not is_fully_signed_in() or my_role() is distinct from 'driver' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into d from deliveries where id = p_delivery and driver_id = auth.uid() for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if not ((d.status = 'assigned' and p_to = 'picked_up') or (d.status = 'picked_up' and p_to = 'delivered')) then
    raise exception 'invalid transition % -> %', d.status, p_to using errcode = '22023';
  end if;
  update deliveries set status = p_to,
    picked_up_at = case when p_to = 'picked_up' then now() else picked_up_at end,
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end
  where id = p_delivery returning * into d;
  return d;
end $$;
revoke execute on function public.advance_delivery(uuid, delivery_status) from public, anon;
grant execute on function public.advance_delivery(uuid, delivery_status) to authenticated;

-- Picks the driver with the fewest assigned + picked_up deliveries (ties: random) and creates
-- the delivery. Returns null when there is no driver. Called only by mark_paid_and_assign.
create or replace function public.assign_driver(p_order uuid) returns deliveries
language plpgsql security definer set search_path = public as $$
declare
  v_driver uuid;
  d deliveries;
begin
  -- One assignment at a time, so two simultaneous payments don't read the same counts.
  perform pg_advisory_xact_lock(hashtext('assign'));
  select p.id into v_driver
  from profiles p
  left join deliveries x on x.driver_id = p.id and x.status in ('assigned', 'picked_up')
  where p.role = 'driver'
  group by p.id
  order by count(x.id), random()
  limit 1;
  if v_driver is null then return null; end if;
  insert into deliveries (order_id, driver_id, status) values (p_order, v_driver, 'assigned')
  on conflict (order_id) do nothing
  returning * into d;
  if d.id is null then select * into d from deliveries where order_id = p_order; end if;
  return d;
end $$;
revoke execute on function public.assign_driver(uuid) from public, anon, authenticated;

-- Webhook step for payment_intent.succeeded, in one transaction. Safe to call twice.
create or replace function public.mark_paid_and_assign(p_order uuid, p_pi text, p_amount int, p_currency text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o orders;
  d deliveries;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.status <> 'pending_payment' then
    return jsonb_build_object('action', 'noop', 'status', o.status);
  end if;
  if p_amount <> o.total_cents or lower(p_currency) <> o.currency then
    return jsonb_build_object('action', 'mismatch');
  end if;
  update orders set status = 'paid', paid_at = now(), stripe_payment_intent_id = p_pi where id = p_order;
  d := assign_driver(p_order);
  return jsonb_build_object('action', 'paid', 'delivery_id', d.id);
end $$;
revoke execute on function public.mark_paid_and_assign(uuid, text, int, text) from public, anon, authenticated;

-- Cancel step for the cancel-order function (service role). The refund already happened at Stripe.
-- Refused once the delivery is picked up or delivered.
create or replace function public.cancel_order_tx(p_order uuid, p_refund_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_delivery delivery_status;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.status not in ('pending_payment', 'paid') then
    return jsonb_build_object('action', 'noop', 'status', o.status);
  end if;
  select status into v_delivery from deliveries where order_id = p_order for update;
  if v_delivery in ('picked_up', 'delivered') then
    return jsonb_build_object('action', 'refused', 'status', o.status);
  end if;
  update orders set status = 'cancelled', cancelled_at = now(), stripe_refund_id = p_refund_id where id = p_order;
  update deliveries set status = 'cancelled' where order_id = p_order and status = 'assigned';
  return jsonb_build_object('action', 'cancelled', 'status', 'cancelled');
end $$;
revoke execute on function public.cancel_order_tx(uuid, text) from public, anon, authenticated;
