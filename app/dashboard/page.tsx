'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type SubdomainRequest = {
  id: string;
  label: string;
  status: 'pending' | 'provisioning' | 'live' | 'rejected' | 'failed';
};

export default function DashboardPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const [requests, setRequests] = useState<SubdomainRequest[]>([]);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      const { data, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error || !data.user) {
        router.replace('/login');
        return;
      }
      setEmail(data.user.email ?? '');
      const { data: rows } = await supabase
        .from('subdomain_requests')
        .select('id, label, status')
        .eq('user_id', data.user.id)
        .order('created_at', { ascending: false });
      if (active) {
        setRequests((rows ?? []) as SubdomainRequest[]);
        setLoading(false);
      }
    }

    loadUser();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        router.replace('/login');
      } else if (active) {
        setEmail(session.user.email ?? '');
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  async function cancelRequest(request: SubdomainRequest) {
    if (request.status !== 'pending') return;
    if (!window.confirm('Cancel the request for ' + request.label + '?')) return;
    setDeletingId(request.id);
    setActionMessage('');
    const { data, error } = await supabase.from('subdomain_requests').delete().eq('id', request.id).eq('status', 'pending').select('id');
    if (error || !data?.length) {
      setActionMessage(error?.message ?? 'This request could not be cancelled. Refresh and try again.');
    } else {
      setRequests((current) => current.filter((item) => item.id !== request.id));
      setActionMessage('Request for ' + request.label + ' was cancelled.');
    }
    setDeletingId(null);
  }

  async function signOut() {
    setBusy(true);
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (loading) {
    return <main className="shell" style={{ paddingTop: 64 }}><div className="panel">Loading your dashboard…</div></main>;
  }

  return (
    <main className="shell" style={{ maxWidth: 760, paddingTop: 54, paddingBottom: 64 }}>
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Yogender Future Domains</p>
        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, marginBottom: 8 }}>Your Dashboard</h1>
        <p className="muted">You are signed in as <strong>{email}</strong>.</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 24 }}>
          <Link className="btn" href="/claim">Request a subdomain</Link>
          <button className="btn" type="button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
        <h2 style={{ fontSize: 21, marginTop: 32 }}>Your subdomain requests</h2>
        {actionMessage && <p role="status" className="muted">{actionMessage}</p>}
        {requests.length === 0 ? (
          <p className="muted">No requests yet. Choose “Request a subdomain” to get started.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {requests.map((request) => (
              <div key={request.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', padding: 12, border: '1px solid var(--border, #444)', borderRadius: 10 }}>
                <strong>{request.label}</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ textTransform: 'capitalize' }}>{request.status}</span>
                  {request.status === 'pending' && (
                    <button className="btn" type="button" onClick={() => cancelRequest(request)} disabled={deletingId !== null}>
                      {deletingId === request.id ? 'Cancelling…' : 'Cancel request'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 20, fontSize: 13 }}>Requests are stored in Supabase. A request is not a live subdomain; DNS setup is still required.</p>
      </div>
    </main>
  );
}
