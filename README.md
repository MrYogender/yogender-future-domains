# Yogender Future Domains

Yogender Future Domains is a Next.js application for requesting and managing subdomain reservations.

## Current application features

- Homepage with a **format-only** subdomain name preview.
- Supabase email/password sign-in and sign-up protected by Cloudflare Turnstile.
- User dashboard for viewing requests and cancelling pending requests.
- Admin panel for reviewing requests, provisioning attempts, retries, rejections and deleting live entries.
- Supabase Row Level Security for user-owned requests and administrator access.

## Important current limitations

- The public name checker does **not** query a live availability service. A valid-looking name is not guaranteed to be available.
- A submitted request starts as `pending`. It is not a live subdomain.
- Provisioning currently targets the legacy `devs.surf` integration. The `*.yogender.devs.surf` wildcard was removed from the Vercel project, so new child subdomains must not be advertised as working until wildcard DNS and provider-side configuration are restored or the application is migrated to a domain controlled by the project owner.
- The current verified hostnames are `yogender.devs.surf` and the Vercel `.vercel.app` hostname. The preferred `yogenderdomains.com` name has not been purchased or connected.
- The app does not currently provide a public DNS registrar, automatic SSL guarantee, customer-owned custom-domain service, or production-grade abuse operations.

## Local development

1. Use a supported Node.js LTS release.
2. Install dependencies with `npm install`.
3. Configure the environment variables in Vercel or a local `.env.local` file.
4. Run `npm run dev` and open `http://localhost:3000`.
5. Run `npm run build` before deploying.

Never commit `.env.local`, API tokens, service-role keys, or other secrets. Only public Supabase publishable/anon credentials may use the `NEXT_PUBLIC_` prefix.

## Supabase setup and schema notes

- The live project uses `profiles.role = 'admin'` for administrator authorization.
- The live `subdomain_requests` table includes the provisioning fields and statuses `pending`, `provisioning`, `live`, `rejected`, and `failed`.
- `supabase/automatic-provisioning.sql` is a migration for a database that already has the baseline request table and `public.is_domain_admin()` function. It is not a complete fresh-project bootstrap.
- `supabase/schema.sql` is an older starter schema and is retained only for historical reference. **Do not run it against the current production database.** It uses an obsolete `admin_users` model and an outdated status list.
- Review the current production schema and RLS policies before creating any new migration. Do not expose service-role credentials in browser code.

## Before enabling real subdomain claims

1. Use a domain and DNS zone that the project owner is authorized to manage.
2. Configure the required wildcard DNS record and verify it with the DNS provider and Vercel.
3. Update the application domain suffix and provisioning integration together; do not change only the homepage label.
4. Implement a server-side availability check and a database reservation that prevents race conditions.
5. Add rate limits, abuse reporting, an administrator audit log, monitoring, backups and a tested recovery process.
6. Test signup, email confirmation, login, user ownership, admin authorization, request cancellation, provisioning, retry and deletion in a staging environment.

A request must never be described as active until the authoritative DNS path and Vercel verification have both succeeded.
