-- Types, tables, indexes. RLS is enabled on every table (deny-all); policies come in 0002_rls.sql.

create type user_role as enum ('customer','driver');
create type order_status as enum ('pending_payment','paid','payment_failed','cancelled');
create type delivery_status as enum ('assigned','picked_up','delivered','cancelled');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null,
  full_name text not null,
  phone text not null unique,
  address text,
  lat double precision, lng double precision,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null, unit text not null,
  price_cents integer not null check (price_cents > 0),
  active boolean not null default true
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  customer_id uuid not null references profiles(id),
  status order_status not null default 'pending_payment',
  subtotal_cents integer not null check (subtotal_cents > 0),
  delivery_fee_cents integer not null check (delivery_fee_cents >= 0),
  tax_cents integer not null check (tax_cents >= 0),
  total_cents integer not null,
  currency text not null default 'cad',
  stripe_payment_intent_id text unique,
  stripe_refund_id text,
  delivery_address text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz, cancelled_at timestamptz,
  check (total_cents = subtotal_cents + delivery_fee_cents + tax_cents)
);

create table order_items (
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  name text not null,
  unit_price_cents integer not null check (unit_price_cents > 0),
  quantity integer not null check (quantity between 1 and 10),
  primary key (order_id, product_id)
);

create table deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id),
  driver_id uuid not null references profiles(id),
  status delivery_status not null default 'assigned',
  assigned_at timestamptz not null default now(),
  picked_up_at timestamptz, delivered_at timestamptz
);
create index on deliveries (driver_id, status);

create table driver_locations (
  driver_id uuid primary key references profiles(id),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  recorded_at timestamptz not null default now()
);

create table device_tokens (
  token text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  platform text not null check (platform in ('android','ios')),
  updated_at timestamptz not null default now()
);

create table login_steps (user_id uuid primary key references auth.users, password_verified_at timestamptz not null);
create table stripe_events (id text primary key, type text not null, received_at timestamptz not null default now());

alter table profiles enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table deliveries enable row level security;
alter table driver_locations enable row level security;
alter table device_tokens enable row level security;
alter table login_steps enable row level security;
alter table stripe_events enable row level security;
