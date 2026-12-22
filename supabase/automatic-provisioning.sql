-- Run this migration once in Supabase SQL Editor before enabling automatic approvals.
update public.subdomain_requests set status = 'provisioning' where status = 'approved';

alter table public.subdomain_requests
  drop constraint if exists subdomain_requests_status_check;

alter table public.subdomain_requests
  add constraint subdomain_requests_status_check
  check (status in ('pending', 'provisioning', 'live', 'rejected', 'failed'));

alter table public.subdomain_requests
  add column if not exists domain text,
  add column if not exists provisioning_error text,
  add column if not exists updated_at timestamptz not null default now();

drop function if exists public.admin_list_subdomain_requests();

create function public.admin_list_subdomain_requests()
returns table (
  id uuid,
  user_id uuid,
  user_email text,
  label text,
  status text,
  created_at timestamptz,
  domain text,
  provisioning_error text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.user_id, u.email::text, r.label, r.status, r.created_at,
         r.domain, r.provisioning_error
  from public.subdomain_requests r
  join auth.users u on u.id = r.user_id
  where public.is_domain_admin()
  order by r.created_at desc;
$$;

revoke all on function public.admin_list_subdomain_requests() from public;
grant execute on function public.admin_list_subdomain_requests() to authenticated;
