-- Mirrors the production migration applied on 2026-12-26.
-- Consolidate SELECT policies without changing row access:
-- users see their own rows; admins can see all rows.
drop policy if exists "Admins can view all subdomain requests" on public.subdomain_requests;
drop policy if exists "Users can view their own subdomain requests" on public.subdomain_requests;
create policy "Users and admins can view subdomain requests"
  on public.subdomain_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (select public.is_domain_admin())
  );

drop policy if exists "Admins view all subdomains" on public.subdomains;
drop policy if exists "Users can view own subdomains" on public.subdomains;
create policy "Users and admins can view subdomains"
  on public.subdomains
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (select public.is_domain_admin())
  );

drop policy if exists "Users can cancel their own pending subdomain requests" on public.subdomain_requests;
create policy "Users can cancel their own pending subdomain requests"
  on public.subdomain_requests
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and status = 'pending'
  );

create index if not exists subdomain_requests_user_id_idx
  on public.subdomain_requests (user_id);
