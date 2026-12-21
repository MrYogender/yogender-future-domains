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

-- Admin access: add your account by email in Supabase SQL Editor.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.is_domain_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

drop policy if exists "Admins can view all subdomain requests" on public.subdomain_requests;
create policy "Admins can view all subdomain requests"
  on public.subdomain_requests for select
  to authenticated
  using (public.is_domain_admin());

drop policy if exists "Admins can update subdomain requests" on public.subdomain_requests;
create policy "Admins can update subdomain requests"
  on public.subdomain_requests for update
  to authenticated
  using (public.is_domain_admin())
  with check (public.is_domain_admin());

grant select, update on public.subdomain_requests to authenticated;

create or replace function public.admin_list_subdomain_requests()
returns table (
  id uuid,
  user_id uuid,
  user_email text,
  label text,
  status text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.user_id, u.email::text, r.label, r.status, r.created_at
  from public.subdomain_requests r
  join auth.users u on u.id = r.user_id
  where public.is_domain_admin()
  order by r.created_at desc;
$$;

revoke all on function public.admin_list_subdomain_requests() from public;
grant execute on function public.admin_list_subdomain_requests() to authenticated;
