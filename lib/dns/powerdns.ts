/**
 * Server-only PowerDNS Authoritative API adapter.
 *
 * This module is intentionally not wired into production provisioning yet.
 * It becomes active only after a domain is registered, authoritative
 * nameservers are delegated to our DNS hosts, and a secured PowerDNS VPS exists.
 */

type DnsRecordType = "A" | "AAAA" | "CNAME" | "TXT" | "MX";

type PowerDnsConfig = {
  apiBaseUrl: string;
  apiKey: string;
  serverId: string;
  zone: string;
};

function getConfig(): PowerDnsConfig {
  const apiBaseUrl = process.env.POWERDNS_API_URL;
  const apiKey = process.env.POWERDNS_API_KEY;
  const zone = process.env.POWERDNS_ZONE?.trim().toLowerCase();

  if (!apiBaseUrl || !apiKey || !zone) {
    throw new Error("PowerDNS is not configured. Set POWERDNS_API_URL, POWERDNS_API_KEY and POWERDNS_ZONE.");
  }

  const normalizedZone = zone.endsWith(".") ? zone : `${zone}.`;
  if (!/^(?=.{1,253}\\.$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+$/.test(normalizedZone)) {
    throw new Error("POWERDNS_ZONE must be a valid DNS zone name.");
  }

  return {
    apiBaseUrl: apiBaseUrl.replace(/\\/$/, ""),
    apiKey,
    serverId: process.env.POWERDNS_SERVER_ID || "localhost",
    zone: normalizedZone,
  };
}

function normalizeLabel(label: string): string {
  const value = label.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)) {
    throw new Error("Invalid DNS label.");
  }
  return value;
}

function assertRecordType(type: string): asserts type is DnsRecordType {
  if (!["A", "AAAA", "CNAME", "TXT", "MX"].includes(type)) {
    throw new Error("Unsupported DNS record type.");
  }
}

function recordName(label: string, zone: string): string {
  return `${normalizeLabel(label)}.${zone}`;
}

async function powerDnsRequest<T>(
  config: PowerDnsConfig,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    ...init,
    headers: {
      "X-API-Key": config.apiKey,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`PowerDNS API returned ${response.status}: ${detail.slice(0, 300)}`);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/** Replace the complete RRset for one label in the configured zone. */
export async function upsertPowerDnsRecord(input: {
  label: string;
  type: DnsRecordType;
  content: string;
  ttl?: number;
}): Promise<void> {
  const config = getConfig();
  assertRecordType(input.type);

  const name = recordName(input.label, config.zone);
  const content = input.content.trim();
  if (!content || content.length > 2048) throw new Error("Invalid DNS record content.");
  if (input.type === "CNAME" && name === config.zone) {
    throw new Error("A CNAME record cannot be created at the zone apex.");
  }

  const zonePath = `/servers/${encodeURIComponent(config.serverId)}/zones/${encodeURIComponent(config.zone)}`;
  await powerDnsRequest<void>(config, zonePath, {
    method: "PATCH",
    body: JSON.stringify({
      rrsets: [{
        name,
        type: input.type,
        ttl: Math.max(60, Math.min(input.ttl ?? 300, 86400)),
        changetype: "REPLACE",
        records: [{ content, disabled: false }],
      }],
    }),
  });
}

/** Delete one RRset for a label and record type. */
export async function deletePowerDnsRecord(input: {
  label: string;
  type: DnsRecordType;
}): Promise<void> {
  const config = getConfig();
  assertRecordType(input.type);

  const name = recordName(input.label, config.zone);
  const zonePath = `/servers/${encodeURIComponent(config.serverId)}/zones/${encodeURIComponent(config.zone)}`;
  await powerDnsRequest<void>(config, zonePath, {
    method: "PATCH",
    body: JSON.stringify({
      rrsets: [{ name, type: input.type, changetype: "DELETE" }],
    }),
  });
}
