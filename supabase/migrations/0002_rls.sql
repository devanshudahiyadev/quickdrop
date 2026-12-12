-- Helpers, policies, revokes. RLS is already enabled on every table in 0001_init.sql.

-- A session counts only if it came from the phone OTP step AND a password step
-- happened for this user in the 10 minutes before the OTP step. We use the OTP
-- step's time from the amr claim (it survives token refresh), not iat (it doesn't).
create or replace function public.is_fully_signed_in() returns boolean
language sql stable security definer set search_path = public as $$
  with otp as (
    select to_timestamp((a->>'timestamp')::bigint) as at
    from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a
    where a->>'method' = 'otp'
  )
  select exists (
    select 1 from otp join login_steps s on s.user_id = auth.uid()
    where s.password_verified_at between otp.at - interval '10 minutes' and otp.at
  );
$$;

create or replace function public.my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

-- Called right after signInWithPassword, while the session is still the password one.
-- Returns the phone masked ("+1 •••• •••• 0001") and the full phone for the OTP call,
-- because RLS blocks a normal profile read in a password-only session.
create or replace function public.mark_password_step() returns table (phone text, masked text)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a where a->>'method' = 'password') then
    raise exception 'password session required' using errcode = '42501';
  end if;
  insert into login_steps (user_id, password_verified_at) values (auth.uid(), now())
  on conflict (user_id) do update set password_verified_at = excluded.password_verified_at;
  return query select p.phone, '+' || left(ltrim(p.phone, '+'), 1) || ' •••• •••• ' || right(p.phone, 4)
    from profiles p where p.id = auth.uid();
end $$;
-- is_fully_signed_in() and my_role() stay callable by anon: policies run them as the
-- caller, and for anon they return false / null. mark_password_step() needs a user.
revoke execute on function public.mark_password_step() from public, anon;
grant execute on function public.mark_password_step() to authenticated;

-- Reads deliveries without RLS. The "driver orders" policy cannot query deliveries directly:
-- the "customer deliveries" policy queries orders, and the two would recurse forever.
create or replace function public.driver_has_order(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from deliveries d where d.order_id = p_order and d.driver_id = auth.uid());
$$;

create policy "own profile" on profiles for select using (id = auth.uid() and is_fully_signed_in());
create policy "products" on products for select using (active and is_fully_signed_in());
create policy "customer orders" on orders for select using (customer_id = auth.uid() and is_fully_signed_in());
create policy "driver orders" on orders for select using (is_fully_signed_in() and driver_has_order(id));
create policy "driver deliveries" on deliveries for select using (driver_id = auth.uid() and is_fully_signed_in());
create policy "customer deliveries" on deliveries for select using (is_fully_signed_in() and exists (
  select 1 from orders o where o.id = deliveries.order_id and o.customer_id = auth.uid()));
create policy "driver writes own location" on driver_locations for all
  using (driver_id = auth.uid() and is_fully_signed_in())
  with check (driver_id = auth.uid() and is_fully_signed_in() and my_role() = 'driver' and exists (
    select 1 from deliveries d where d.driver_id = auth.uid() and d.status = 'picked_up'));
create policy "customer sees own driver en route" on driver_locations for select using (is_fully_signed_in() and exists (
  select 1 from deliveries d join orders o on o.id = d.order_id
  where d.driver_id = driver_locations.driver_id and d.status = 'picked_up' and o.customer_id = auth.uid()));
create policy "own device tokens" on device_tokens for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_fully_signed_in());
-- No insert/update/delete policies on orders, order_items, deliveries, products,
-- login_steps or stripe_events: clients can't write them at all.
revoke all on login_steps, stripe_events from anon, authenticated;
