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
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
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
      setMessage('Admin access is not configured. Run the updated Supabase SQL and add your account as an admin.');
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

  async function changeStatus(id: string, status: 'approved' | 'rejected') {
    setBusyId(id);
    setMessage('');
    const { error } = await supabase
      .from('subdomain_requests')
      .update({ status })
      .eq('id', id);
    if (error) {
      setMessage('Could not update this request. Confirm your account has admin access in Supabase.');
    } else {
      await loadRows();
    }
    setBusyId('');
  }

  return (
    <main className="shell" style={{ maxWidth: 1000, paddingTop: 48, paddingBottom: 64 }}>
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Yogender Future Domains</p>
        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, marginBottom: 8 }}>Admin Panel</h1>
        <p className="muted">Review subdomain requests and approve or reject them.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}>
          <Link className="btn" href="/dashboard">User dashboard</Link>
          <button className="btn" type="button" onClick={loadRows}>Refresh</button>
        </div>
        {message && <p role="alert" className="notice">{message}</p>}
        {loading ? <p className="muted">Loading requests…</p> : rows.length === 0 ? (
          <p className="muted">No requests found, or this account does not have admin access.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {rows.map(row => (
              <section key={row.id} style={{ border: '1px solid var(--border, #444)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>{row.label}</h2>
                    <p className="muted" style={{ margin: '4px 0' }}>{row.user_email}</p>
                    <p className="muted" style={{ margin: '4px 0', fontSize: 13 }}>Requested: {new Date(row.created_at).toLocaleString()}</p>
                  </div>
                  <strong style={{ textTransform: 'capitalize' }}>{row.status}</strong>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                  <button className="btn" type="button" disabled={busyId === row.id || row.status === 'approved'} onClick={() => changeStatus(row.id, 'approved')}>{busyId === row.id ? 'Saving…' : 'Approve'}</button>
                  <button className="btn" type="button" disabled={busyId === row.id || row.status === 'rejected'} onClick={() => changeStatus(row.id, 'rejected')}>Reject</button>
                </div>
              </section>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 24, fontSize: 13 }}>Approval updates the request status only. DNS configuration is still needed to make a real subdomain live.</p>
      </div>
    </main>
  );
}
