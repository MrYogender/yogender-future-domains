-- Run this once in Supabase SQL Editor.
create table if not exists public.subdomain_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  constraint subdomain_label_format check (label = lower(label) and label ~ '^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$')
);

create unique index if not exists subdomain_requests_label_unique
  on public.subdomain_requests (lower(label));

alter table public.subdomain_requests enable row level security;

drop policy if exists "Users can view their own subdomain requests" on public.subdomain_requests;
create policy "Users can view their own subdomain requests"
  on public.subdomain_requests for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own subdomain requests" on public.subdomain_requests;
create policy "Users can create their own subdomain requests"
  on public.subdomain_requests for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending');

grant select, insert on public.subdomain_requests to authenticated;
