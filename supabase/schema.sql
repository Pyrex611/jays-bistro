-- Jay's Bistro — Supabase Postgres schema for accounts, shopping list, notifications and books.
-- Run once in Supabase → SQL Editor (safe to re-run). Menu/orders/invoices stay in the existing S3 storage.
-- Column names are quoted camelCase so PostgREST JSON keys match the app rows exactly.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  phone text not null default '',
  address text not null default '',
  "favoriteIds" jsonb not null default '[]'::jsonb,
  role text not null default 'client' check (role in ('client', 'staff', 'accountant', 'manager', 'jay')),
  active boolean not null default true,
  can_purchase boolean not null default false,
  created_at timestamptz not null default now()
);

-- Existing databases created before client accounts:
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists address text not null default '';
alter table public.profiles add column if not exists "favoriteIds" jsonb not null default '[]'::jsonb;

-- New sign-ins start as clients; Jay promotes team members in the table below.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', new.email),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create table if not exists public.shopping_items (
  id text primary key,
  name text not null,
  quantity numeric not null,
  unit text not null default 'pcs',
  note text not null default '',
  priority text not null default 'normal' check (priority in ('normal', 'urgent')),
  status text not null default 'requested' check (status in ('requested', 'approved', 'ordered', 'purchased', 'cancelled')),
  "requestedBy" text,
  "requestedByName" text,
  "approvedBy" text,
  "approvedByName" text,
  "approvedAt" timestamptz,
  "orderedBy" text,
  "orderedAt" timestamptz,
  "purchasedBy" text,
  "purchasedByName" text,
  "purchasedAt" timestamptz,
  "unitPrice" integer,
  "totalPrice" integer,
  "expenseAccount" text,
  "expenseEntryId" text,
  "cancelledBy" text,
  "cancelledAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists public.notifications (
  id text primary key,
  "userId" uuid not null,
  type text not null,
  title text not null,
  body text not null default '',
  link text not null default '/merchant',
  read boolean not null default false,
  "emailStatus" text not null default 'none',
  "createdAt" timestamptz not null default now()
);
create index if not exists notifications_user_created on public.notifications ("userId", "createdAt" desc);

create table if not exists public.book_entries (
  id text primary key,
  month text not null,
  kind text not null check (kind in ('sale', 'expense', 'transfer', 'funding')),
  date text not null,
  description text not null,
  qty numeric,
  "unitAmount" integer,
  amount integer not null check (amount > 0),
  account text not null,
  "toAccount" text,
  "itemId" bigint,
  "itemName" text,
  "expectedAmount" integer,
  "priceVariance" integer,
  confidence numeric,
  source text not null default 'manual',
  "sourceId" text,
  status text not null default 'draft' check (status in ('draft', 'posted')),
  "createdBy" uuid,
  "createdAt" timestamptz not null default now()
);
create index if not exists book_entries_month on public.book_entries (month, "createdAt" desc);

create table if not exists public.audit_log (
  id bigserial primary key,
  actor uuid,
  action text not null,
  entity text not null,
  "entityId" text,
  before jsonb,
  after jsonb,
  "createdAt" timestamptz not null default now()
);

-- Row Level Security: the browser never queries these tables directly (all access goes through /api with the
-- service-role key, which bypasses RLS). Clients may only read their own profile; everything else is closed.
alter table public.profiles enable row level security;
alter table public.shopping_items enable row level security;
alter table public.notifications enable row level security;
alter table public.book_entries enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select using (id = auth.uid());

-- After your first Google sign-in, make yourself Jay and promote the team:
--   update public.profiles set role = 'jay' where email = 'you@example.com';
--   update public.profiles set role = 'manager' where email = 'manager@example.com';
--   update public.profiles set role = 'staff', can_purchase = true where email = 'storekeeper@example.com';
--   update public.profiles set active = false where email = 'former-staff@example.com';
