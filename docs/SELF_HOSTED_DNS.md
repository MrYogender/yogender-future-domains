# Self-hosted DNS roadmap

## Goal

Move DNS record management for Yogender Future Domains to infrastructure we operate, rather than calling the Devs.Surf or Cloudflare DNS APIs.

## Important prerequisites

A public authoritative DNS service cannot be delivered by a Next.js/Vercel function alone. It needs continuously available DNS nameservers reachable over UDP and TCP port 53, stable public IP addresses, and a registered parent domain whose registrar allows nameserver/glue configuration. The registrar and global DNS root remain external dependencies.

The selected budget is free-only and the main domain will be registered later. Therefore this repository change is a **staged integration foundation**, not a live public DNS service. Do not tell users that claims are live until the authoritative nameservers are delegated and tested from outside the hosting network.

## Planned architecture

- Website: existing Next.js application on Vercel.
- Authentication and application data: existing Supabase project, with admin authorization checked server-side.
- DNS engine: PowerDNS Authoritative, hosted on a suitable always-on server when one is available.
- DNS management: server-side adapter in `lib/dns/powerdns.ts`.
- Public DNS: at least two independently reachable authoritative nameservers is the production target; configure DNSSEC and backups before accepting public claims.
- Provisioning: reserve the requested label atomically in the database, create/update the corresponding RRset through the private PowerDNS API, verify authoritative answers, then mark the request live. On partial failure, retain a retryable state and audit the error.

## PowerDNS API security

- Never expose `POWERDNS_API_KEY` to browser code or commit it to Git.
- Keep the PowerDNS API bound to localhost/private networking; do not expose port 8081 to the public internet.
- Allow the Next.js server to reach the API only through a secured private connection or authenticated tunnel.
- Restrict record operations to the configured zone and validate labels and record types.
- Back up the PowerDNS database and zone data before production use.

## Environment variables (server only)

```env
POWERDNS_API_URL=http://127.0.0.1:8081/api/v1
POWERDNS_API_KEY=replace-with-a-long-random-secret
POWERDNS_SERVER_ID=localhost
POWERDNS_ZONE=example.com
```

These values are placeholders. Do not add them to Vercel until a PowerDNS host and registered domain are actually configured.

## Current status

- [x] Inspect existing provisioning integration.
- [x] Add an isolated PowerDNS API adapter foundation.
- [ ] Register the main domain.
- [ ] Arrange stable DNS hosting and authoritative nameserver delegation.
- [ ] Install and secure PowerDNS Authoritative.
- [ ] Add health checks, DNSSEC, backups, abuse controls and rate limits.
- [ ] Connect the admin provisioning workflow to PowerDNS.
- [ ] Verify public DNS resolution before enabling live claims.

## API reference

The adapter uses the PowerDNS Authoritative HTTP API zone PATCH endpoint and RRset REPLACE/DELETE operations. See the official [PowerDNS zone API documentation](https://docs.powerdns.com/authoritative/http-api/zone.html).
