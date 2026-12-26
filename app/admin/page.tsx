'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type RequestRow = {
  id: string;
  user_id: string;
  user_email: string;
  label: string;
  status: 'pending' | 'provisioning' | 'live' | 'rejected' | 'failed';
  created_at: string;
  domain: string | null;
  provisioning_error: string | null;
};

export default function AdminPage() {
  const router = useRouter();
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  const loadRows = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_subdomain_requests');
    if (error) {
      setMessage('Could not load requests. Check that this signed-in account has the admin role and that the latest database migrations are applied.');
    } else {
      setRows((data ?? []) as RequestRow[]);
      setMessage('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    async function check() {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data.user) {
        router.replace('/login');
        return;
      }
      await loadRows();
    }
    check();
    return () => { active = false; };
  }, [router, loadRows]);

  async function provision(id: string) {
    setBusyId(id);
    setMessage('');
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setMessage('Your session expired. Please sign in again.');
      setBusyId('');
      return;
    }
    try {
      const response = await fetch('/api/admin/provision', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not provision this subdomain.');
      setMessage(result.message || `Status: ${result.status}`);
      await loadRows();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Provisioning failed.');
      await loadRows();
    }
    setBusyId('');
  }

  async function deleteLiveSubdomain(row: RequestRow) {
    if (row.status !== 'live') return;
    const domain = row.domain || `${row.label}.devs.surf`;
    const confirmed = window.confirm(
      `Permanently delete ${domain}? This releases the name on Devs.Surf and cannot be undone.`
    );
    if (!confirmed) return;

    setBusyId(row.id);
    setMessage('');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Your session expired. Please sign in again.');

      const response = await fetch('/api/admin/delete-subdomain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: row.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete this subdomain.');

      await loadRows();
      setMessage(result.warning || result.message || `${domain} was deleted.`);
    } catch (error) {
      await loadRows();
      setMessage(error instanceof Error ? error.message : 'Subdomain deletion failed.');
    }
    setBusyId('');
  }

  async function reject(id: string) {
    setBusyId(id);
    setMessage('');
    const { error } = await supabase
      .from('subdomain_requests')
      .update({ status: 'rejected' })
      .eq('id', id);
    if (error) setMessage('Could not reject this request. Confirm your account has admin access.');
    await loadRows();
    setBusyId('');
  }

  return (
    <main className="shell" style={{ maxWidth: 1000, paddingTop: 48, paddingBottom: 64 }}>
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Yogender Future Domains</p>
        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, marginBottom: 8 }}>Admin Panel</h1>
        <p className="muted">Approve a request to claim its Devs.Surf subdomain, configure DNS, and attach it to this Vercel project.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}>
          <Link className="btn" href="/dashboard">User dashboard</Link>
          <button className="btn" type="button" onClick={loadRows}>Refresh</button>
        </div>
        {message && <p role="status" className="notice">{message}</p>}
        {loading ? <p className="muted">Loading requests…</p> : rows.length === 0 ? (
          <p className="muted">No requests found, or this account does not have admin access.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {rows.map(row => (
              <section key={row.id} style={{ border: '1px solid var(--border, #444)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>{row.label}.devs.surf</h2>
                    <p className="muted" style={{ margin: '4px 0' }}>{row.user_email}</p>
                    <p className="muted" style={{ margin: '4px 0', fontSize: 13 }}>Requested: {new Date(row.created_at).toLocaleString()}</p>
                    {row.provisioning_error && <p role="alert" className="muted" style={{ margin: '8px 0' }}>{row.provisioning_error}</p>}
                  </div>
                  <strong style={{ textTransform: 'capitalize' }}>{row.status}</strong>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                  {(row.status === 'pending' || row.status === 'failed' || row.status === 'provisioning') && (
                    <button className="btn" type="button" disabled={busyId === row.id} onClick={() => provision(row.id)}>
                      {busyId === row.id ? 'Working…' : row.status === 'pending' ? 'Approve & Provision' : 'Retry Provisioning'}
                    </button>
                  )}
                  {(row.status === 'pending' || row.status === 'failed') && (
                    <button className="btn" type="button" disabled={busyId === row.id} onClick={() => reject(row.id)}>Reject</button>
                  )}
                  {row.status === 'live' && (
                    <button
                      className="btn"
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => deleteLiveSubdomain(row)}
                      style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                    >
                      {busyId === row.id ? 'Deleting…' : 'Delete live subdomain'}
                    </button>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 24, fontSize: 13 }}>A request becomes Live only after Vercel confirms domain verification. DNS propagation can take time; use Retry Provisioning if verification is still pending.</p>
      </div>
    </main>
  );
}
