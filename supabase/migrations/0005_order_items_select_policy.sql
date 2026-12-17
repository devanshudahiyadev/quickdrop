-- order_items had row level security on but no policy, so no client could read any item.
-- Orders and Order Detail (customer) and Delivery Detail (driver) all need them.
-- Reads follow the parent order: the existing orders policies already limit a customer to their
-- own orders and a driver to the orders they deliver, so items need no rule of their own.
-- Still no insert/update/delete policy: only Edge Functions (service role) write items.
create policy "order items follow their order" on order_items for select using (
  is_fully_signed_in() and exists (select 1 from orders o where o.id = order_items.order_id));
