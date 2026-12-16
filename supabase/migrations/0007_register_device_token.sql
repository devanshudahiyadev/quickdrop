-- Registers the caller's device for push. A direct upsert from the app fails when the same
-- device token is already stored for another user (the policy only lets you touch your own rows),
-- which happens when two drivers use one phone. This function re-points the token to the caller.
-- INSERT ... ON CONFLICT does the "delete any row with this token, then insert" in one atomic
-- statement, so two devices registering the same token at once cannot collide.
create or replace function public.register_device_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_fully_signed_in() or my_role() is distinct from 'driver' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_token is null or btrim(p_token) = '' or length(p_token) > 4096 then
    raise exception 'invalid token' using errcode = '22023';
  end if;
  insert into device_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;
revoke execute on function public.register_device_token(text, text) from public, anon;
grant execute on function public.register_device_token(text, text) to authenticated;
