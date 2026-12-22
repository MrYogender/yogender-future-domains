'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type SubdomainRequest = {
  id: string;
  label: string;
  status: 'pending' | 'provisioning' | 'live' | 'rejected' | 'failed';
  created_at: string;
  domain: string | null;
  provisioning_error: string | null;
};

export default function ExploreSubdomainsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [label, setLabel] = useState('');
  const [requests, setRequests] = useState<SubdomainRequest[]>([]);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const loadRequests = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from('subdomain_requests')
      .select('id, label, status, created_at, domain, provisioning_error')
      .eq('user_id', id)
      .order('created_at', { ascending: false });
    if (error) {
      setMessage('Subdomain database is not set up yet. Please complete the Supabase SQL migration.');
      setIsError(true);
      return;
    }
    setRequests((data ?? []) as SubdomainRequest[]);
  }, []);

  useEffect(() => {
    let active = true;
    async function checkUser() {
      const { data, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error || !data.user) {
        router.replace('/login');
        return;
      }
      setEmail(data.user.email ?? '');
      setUserId(data.user.id);
      await loadRequests(data.user.id);
      if (active) setLoading(false);
    }
    checkUser();
    return () => { active = false; };
  }, [router, loadRequests]);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setIsError(false);
    const cleanLabel = label.trim().toLowerCase();
    if (!/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$/.test(cleanLabel)) {
      setMessage('Use 3–30 characters: lowercase letters, numbers, and hyphens. Do not start or end with a hyphen.');
      setIsError(true);
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('subdomain_requests').insert({
      user_id: userId,
      label: cleanLabel,
    });
    if (error) {
      setMessage(error.code === '23505'
        ? 'This subdomain name has already been requested. Please choose another.'
        : 'Could not submit the request. Check that the Supabase SQL setup is complete and try again.');
      setIsError(true);
    } else {
      setLabel('');
      setMessage('Your subdomain request has been saved. It is pending review; it is not live yet.');
      await loadRequests(userId);
    }
    setSaving(false);
  }

  if (loading) {
    return <main className="shell" style={{ paddingTop: 64 }}><div className="panel">Loading…</div></main>;
  }

  return (
    <main className="shell" style={{ maxWidth: 760, paddingTop: 54, paddingBottom: 64 }}>
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Yogender Future Domains</p>
        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, marginBottom: 8 }}>Request a subdomain</h1>
        <p className="muted">Signed in as <strong>{email}</strong>.</p>
        <p>Choose a name for your subdomain. Requests are saved to your account and start as pending.</p>
        <form onSubmit={submitRequest} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
          <input
            aria-label="Subdomain name"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="your-name"
            minLength={3}
            maxLength={30}
            autoComplete="off"
            required
            style={{ flex: '1 1 220px', minWidth: 0, padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border, #444)', background: 'transparent', color: 'inherit' }}
          />
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Submitting…' : 'Request subdomain'}</button>
        </form>
        <p className="muted" style={{ fontSize: 13 }}>3–30 characters. Lowercase letters, numbers, and hyphens only.</p>
        {message && <p role="status" style={{ color: isError ? '#d97706' : '#16a34a' }}>{message}</p>}

        <h2 style={{ fontSize: 21, marginTop: 32 }}>Your requests</h2>
        {requests.length === 0 ? (
          <p className="muted">You have not requested any subdomains yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {requests.map((request) => (
              <div key={request.id} style={{ padding: 12, border: '1px solid var(--border, #444)', borderRadius: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <strong>{request.domain || `${request.label}.devs.surf`}</strong>
                  <span className="muted" style={{ textTransform: 'capitalize' }}>{request.status}</span>
                </div>
                {request.provisioning_error && <p className="muted" style={{ marginBottom: 0, fontSize: 13 }}>{request.provisioning_error}</p>}
              </div>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 24 }}>Your subdomain becomes Live only after an administrator approves it and Vercel verifies the DNS setup.</p>
        <Link className="btn" href="/dashboard">Back to dashboard</Link>
      </div>
    </main>
  );
}
