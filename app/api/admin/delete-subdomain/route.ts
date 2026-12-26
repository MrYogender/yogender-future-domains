import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

export const runtime = 'nodejs';
export const maxDuration = 60;

const DOMAIN_SUFFIX = 'devs.surf';
const VERCEL_PROJECT_ID = 'prj_yBpbIavK1oXyoCsS2mxAyLzaWaeF';
const VERCEL_TEAM_ID = 'team_OXqoHNguoCaoKYmxO6YoDQHg';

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
  const message = (result?.content ?? []).filter((item: any) => item.type === 'text').map((item: any) => item.text).join(' ');
  return message || result;
}

async function vercelDeleteDomain(domain: string, token: string) {
  const url = new URL(`https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}`);
  url.searchParams.set('teamId', VERCEL_TEAM_ID);
  const response = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
  if (response.ok) return;
  const body = await response.json().catch(() => ({}));
  const message = asObject(body).error;
  const detail = typeof message === 'object' && message && 'message' in message
    ? String((message as JsonRecord).message)
    : `Vercel API error (${response.status}).`;
  if (response.status !== 404) throw new Error(detail);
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
    return NextResponse.json({ error: 'Server integration settings are incomplete. Check Vercel environment variables.' }, { status: 503 });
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
  if (!requestId) return NextResponse.json({ error: 'A subdomain request ID is required.' }, { status: 400 });

  const { data: row, error: rowError } = await supabase
    .from('subdomain_requests')
    .select('id, label, status')
    .eq('id', requestId)
    .single();
  if (rowError || !row) return NextResponse.json({ error: 'Subdomain request was not found.' }, { status: 404 });
  if (row.status !== 'live') return NextResponse.json({ error: 'Only live subdomains can be deleted here.' }, { status: 409 });

  const domain = `${String(row.label).toLowerCase()}.${DOMAIN_SUFFIX}`;
  if (!/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])\.devs\.surf$/.test(domain)) {
    return NextResponse.json({ error: 'The stored subdomain name is invalid.' }, { status: 400 });
  }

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

    // Release the Devs.Surf claim first. Never detach from Vercel unless
    // Devs.Surf confirms that the claim was actually deleted.
    let claimAlreadyAbsent = false;
    try {
      const result = await client.callTool({ name: 'delete_domain', arguments: { domain } });
      extractToolData(result);
    } catch (deleteError) {
      const deleteMessage = deleteError instanceof Error ? deleteError.message : String(deleteError);
      if (!/not_found|domain not found|not owned by your account/i.test(deleteMessage)) throw deleteError;

      // The provider may already have released this claim. Confirm against
      // the same token's domain inventory before cleaning up Vercel/database.
      const inventoryResult = await client.callTool({ name: 'list_domains', arguments: {} });
      const inventory = extractToolData(inventoryResult);
      const inventoryText = typeof inventory === 'string' ? inventory : JSON.stringify(inventory);
      if (inventoryText.toLowerCase().includes(domain.toLowerCase())) {
        throw new Error('Devs.Surf still lists this domain, but delete_domain says it is not owned by this API token. Check the Devs.Surf account/token permissions.');
      }
      claimAlreadyAbsent = true;
    }

    try {
      await vercelDeleteDomain(domain, vercelToken);
    } catch (vercelError) {
      const detail = vercelError instanceof Error ? vercelError.message : 'Unknown Vercel error.';
      return NextResponse.json({
        ok: true,
        domain,
        warning: 'The Devs.Surf claim is released or already absent, but removing it from Vercel failed. Please check the Vercel project domains. ' + detail,
      });
    }

    const { error: updateError } = await supabase
      .from('subdomain_requests')
      .update({
        status: 'rejected',
        provisioning_error: 'Deleted by administrator; the Devs.Surf claim was released.',
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .eq('status', 'live');

    if (updateError) {
      return NextResponse.json({
        ok: true,
        domain,
        warning: 'The domain was released and detached, but the database status could not be updated. Refresh the Admin Panel.',
      });
    }

    return NextResponse.json({ ok: true, domain, message: claimAlreadyAbsent ? `${domain} was not present in the Devs.Surf account; it was detached from Vercel and the stale Live record was cleared.` : `${domain} was removed from Vercel and released on Devs.Surf.` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Subdomain deletion failed.';
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    await client.close().catch(() => undefined);
  }
}
