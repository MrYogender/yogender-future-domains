# Yogender Future Domains — starter project

A responsive Next.js starter for a free-subdomain platform. It includes:
- Homepage and navigation
- Client-side demo subdomain search
- Login / sign-up UI placeholder
- User dashboard placeholder
- Admin overview placeholder

## Run locally

1. Install Node.js 18.17+.
2. In this folder run `npm install`.
3. Run `npm run dev` and open http://localhost:3000.

## Important: what is not live yet

This is a front-end starter, not a production domain registrar. Search results are a local preview only. Login does not create accounts. Dashboard and admin statistics are sample empty states. No DNS records, SSL certificates or domain claims are provisioned.

Before accepting public registrations:
1. Register and control `yogenderdomains.com` (availability is not confirmed by this project).
2. Configure authoritative DNS and verify the domain in Cloudflare.
3. Create Supabase project, database tables, Row Level Security policies and email authentication.
4. Implement server-side availability checks and atomic unique reservations in the database.
5. Integrate Cloudflare DNS API on the server only; store API credentials in environment variables, never in browser code.
6. Add tenant routing, SSL coverage, abuse reporting, rate limits, backups, audit logs and support processes.
7. Protect `/admin` with a server-verified admin role and MFA.

## Environment variables
Copy `.env.example` to `.env.local` and fill credentials after setting up the services. Never commit `.env.local`.

## Recommended database model
- `profiles`: `id`, `email`, `role`, `created_at`
- `domain_claims`: `id`, `user_id`, `label`, `fqdn`, `status`, `target`, `created_at`
- Add a unique constraint on normalized `label` / `fqdn` and validate labels server-side.

Do not promise a subdomain to a user until the database reservation and DNS provisioning both succeed. Use a pending state and retry/reconciliation job for partial failures.
