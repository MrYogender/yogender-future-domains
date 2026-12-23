# Local PowerDNS test (safe development mode)

This guide runs PowerDNS Authoritative locally for development only. It does **not** publish a public nameserver and must not be treated as production DNS.

## Requirements

- Docker installed on a computer you control.
- A long random API key kept private.
- Do not paste the API key into GitHub, chat, browser code, or screenshots.

## Start a local test instance

Run this in a terminal. Replace `YOUR_LONG_RANDOM_KEY` locally; do not commit the real value.

```bash
docker run -d --name yogender-pdns-test \
  --restart unless-stopped \
  -p 127.0.0.1:1053:53/tcp \
  -p 127.0.0.1:1053:53/udp \
  -p 127.0.0.1:8081:8081/tcp \
  powerdns/pdns-auth-49 \
  --api=yes \
  --api-key=YOUR_LONG_RANDOM_KEY \
  --webserver=yes \
  --webserver-address=0.0.0.0 \
  --webserver-allow-from=0.0.0.0/0 \
  --zone-cache-refresh-interval=0
```

The host-side ports are bound to `127.0.0.1`, so this development API is not published on the computer's public network interface. Do not change those host bindings for a public server.

## Create a throwaway test zone

Use a reserved example domain only; do not use a real domain here.

```bash
curl -sS -X POST \
  -H "X-API-Key: YOUR_LONG_RANDOM_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"example.com.","kind":"Native"}' \
  http://127.0.0.1:8081/api/v1/servers/localhost/zones
```

## Configure the Next.js server-side adapter for local testing

Set these only in the local server environment (never in client-side variables):

```env
POWERDNS_API_URL=http://127.0.0.1:8081/api/v1
POWERDNS_API_KEY=YOUR_LONG_RANDOM_KEY
POWERDNS_SERVER_ID=localhost
POWERDNS_ZONE=example.com
```

Restart the local Next.js development server after changing environment variables.

## Cleanup

```bash
docker rm -f yogender-pdns-test
```

## Production prerequisites

A public authoritative DNS service still needs a registered domain, stable public IP, inbound UDP and TCP port 53, registrar-side nameserver delegation, monitoring, backups, abuse controls, and preferably a second independent nameserver. A local Docker test does not satisfy any of these requirements. Do not point real users' domains at this test instance.
