import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

export const runtime = 'nodejs';
export const maxDuration = 60;

const DOMAIN_SUFFIX = 'devs.surf';
const VERCEL_PROJECT_ID = 'prj_yBpbIavK1oXyoCsS2mxAyLzaWaeF';
const VERCEL_TEAM_ID = 'team_OXqoHNguoCaoKYmxO6YoDQHg';
const VERCEL_CNAME_TARGET = 'cname.vercel-dns.com';

type JsonRecord = Record<string, unknown>;

function asObject(value: unknown): JsonRecord {
  return value && typeof value === 'object' ? value as JsonRecord : {};
}

function extractToolData(result: any): any {
  if (result?.isError) {
    const message = (result.content ?? []).map((item: any) => item.text ?? '').join(' ');
    throw new Error(message || 'Devs.Surf tool returned an error.');
  }
  if (result?.structuredContent) return result.structuredContent;
  const text = (result?.content ?? []).filter((item: any) => item.type === 'text').map((item: any) => item.text).join('\n');
  if (!text) return result;
  try { return JSON.parse(text); } catch { return text; }
}

function flatten(value: any): any[] {
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (value && typeof value === 'object') return [value, ...Object.values(value).flatMap(flatten)];
  return [];
}

function hasDomain(value: any, domain: string): boolean {
  return flatten(value).some(item => {
    if (typeof item === 'string') return item.toLowerCase() === domain;
    const obj = asObject(item);
    return [obj.domain, obj.name, obj.subdomain, obj.fqdn].some(v => typeof v === 'string' && v.toLowerCase() === domain);
  });
}

function hasAvailabilityConflict(value: any): boolean {
  const objects = flatten(value);
  for (const item of objects) {
    if (item && typeof item === 'object') {
      const obj = item as JsonRecord;
      if (obj.available === false || obj.is_available === false || obj.claimable === false) return true;
    }
  }
  return typeof value === 'string' && /not available|already taken|unavailable/i.test(value);
}

async function callDevsTool(client: Client, name: string, args: JsonRecord = {}) {
  try {
    return extractToolData(
      await client.callTool({ name, arguments: args })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Devs.Surf tool "${name}" failed: ${message}`);
  }
}

async function vercelRequest(path: string, token: string, init?: RequestInit) {
  const url = new URL(`https://api.vercel.com${path}`);
  url.searchParams.set('teamId', VERCEL_TEAM_ID);
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = asObject(body).error;
    throw new Error(typeof message === 'object' && message && 'message' in message
      ? String((message as JsonRecord).message)
      : `Vercel API error (${response.status}).`);
  }
  return body;
}

async function ensureDnsRecord(client: Client, domain: string, type: string, name: string, content: string) {
  const records = await callDevsTool(client, 'list_dns_records', { domain });
  const exists = flatten(records).some(item => {
    const row = asObject(item);
    return String(row.type ?? '').toUpperCase() === type &&
      String(row.name ?? row.host ?? '').toLowerCase() === name.toLowerCase() &&
      String(row.content ?? row.value ?? row.data ?? '').toLowerCase() === content.toLowerCase();
  });
  if (!exists) {
    await callDevsTool(client, 'add_dns_record', { domain, type, name, content, ttl: 60 });
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization') ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!accessToken) return NextResponse.json({ error: 'Sign in as an administrator first.' }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const devsToken = process.env.DEVS_SURF_API_TOKEN;
  const vercelToken = process.env.VERCEL_TOKEN;
  if (!supabaseUrl || !supabaseKey || !devsToken || !vercelToken) {
    return NextResponse.json({ error: 'Server integration settings are incomplete. Ask the site administrator to check Vercel environment variables.' }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) return NextResponse.json({ error: 'Your session is invalid. Please sign in again.' }, { status: 401 });

  const { data: adminValue, error: adminError } = await supabase.rpc('is_domain_admin');
  if (adminError || adminValue !== true) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const requestId = typeof body.id === 'string' ? body.id : '';
  if (!requestId) return NextResponse.json({ error: 'A request ID is required.' }, { status: 400 });

  const { data: row, error: rowError } = await supabase
    .from('subdomain_requests')
    .select('id, label, status')
    .eq('id', requestId)
    .single();
  if (rowError || !row) return NextResponse.json({ error: 'Subdomain request was not found.' }, { status: 404 });
  if (row.status === 'live') return NextResponse.json({ ok: true, status: 'live', domain: `${row.label}.${DOMAIN_SUFFIX}` });
  if (!['pending', 'provisioning', 'failed'].includes(row.status)) {
    return NextResponse.json({ error: 'This request cannot be provisioned in its current status.' }, { status: 409 });
  }

  const domain = `${String(row.label).toLowerCase()}.${DOMAIN_SUFFIX}`;
  if (!/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])\.devs\.surf$/.test(domain)) {
    return NextResponse.json({ error: 'The requested subdomain name is invalid.' }, { status: 400 });
  }

  await supabase.from('subdomain_requests').update({
    status: 'provisioning',
    domain,
    provisioning_error: null,
    updated_at: new Date().toISOString(),
  }).eq('id', requestId);

  const client = new Client({ name: 'yogender-future-domains', version: '1.0.0' });
  const authenticatedFetch: typeof fetch = async (input, init = {}) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${devsToken}`);
    return fetch(input, { ...init, headers });
  };
  const transport = new SSEClientTransport(new URL('https://devs.surf/mcp/sse'), {
    eventSourceInit: { fetch: authenticatedFetch as any },
    requestInit: { headers: { Authorization: `Bearer ${devsToken}` } },
    fetch: authenticatedFetch,
  });

  try {
    await client.connect(transport);

    const owned = await callDevsTool(client, 'list_domains');
    if (!hasDomain(owned, domain)) {
      const availability = await callDevsTool(client, 'check_domain_availability', { subdomain: row.label });
      if (hasAvailabilityConflict(availability)) throw new Error('That subdomain is no longer available on Devs.Surf.');
      await callDevsTool(client, 'claim_domain', { subdomain: row.label });
    }

    const projectDomainPath = `/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}`;
    let projectDomain: any;
    try {
      projectDomain = await vercelRequest(projectDomainPath, vercelToken);
    } catch (error) {
      if (error instanceof Error && /404|not found/i.test(error.message)) {
        projectDomain = await vercelRequest(`/v10/projects/${VERCEL_PROJECT_ID}/domains`, vercelToken, {
          method: 'POST',
          body: JSON.stringify({ name: domain }),
        });
      } else {
        throw error;
      }
    }

    await ensureDnsRecord(client, domain, 'CNAME', '@', VERCEL_CNAME_TARGET);

    const verification = Array.isArray(projectDomain.verification) ? projectDomain.verification : [];
    for (const challenge of verification) {
      const item = asObject(challenge);
      if (String(item.type ?? '').toUpperCase() !== 'TXT' || typeof item.domain !== 'string' || typeof item.value !== 'string') continue;
      const host = item.domain.toLowerCase() === domain
        ? '_vercel'
        : item.domain.toLowerCase().endsWith(`.${domain}`)
          ? item.domain.slice(0, -domain.length - 1)
          : '';
      if (host) await ensureDnsRecord(client, domain, 'TXT', host, item.value);
    }

    const verified = await vercelRequest(
      `/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}/verify`,
      vercelToken,
      { method: 'POST' },
    );

    const isVerified = asObject(verified).verified === true;
    const nextStatus = isVerified ? 'live' : 'provisioning';
    const note = isVerified ? null : 'Domain and DNS records were submitted. Vercel verification is still pending; retry after DNS has propagated.';
    await supabase.from('subdomain_requests').update({
      status: nextStatus,
      domain,
      provisioning_error: note,
      updated_at: new Date().toISOString(),
    }).eq('id', requestId);

    return NextResponse.json({ ok: true, status: nextStatus, domain, message: note ?? 'Subdomain is live.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provisioning failed.';
    await supabase.from('subdomain_requests').update({
      status: 'failed',
      domain,
      provisioning_error: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    }).eq('id', requestId);
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    await client.close().catch(() => undefined);
  }
}
