'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function DashboardPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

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
      setLoading(false);
    }

    loadUser();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        router.replace('/login');
      } else if (active) {
        setEmail(session.user.email ?? '');
        setLoading(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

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
          <Link className="btn" href="/claim">Explore subdomains</Link>
          <button className="btn" type="button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </div>
    </main>
  );
}
