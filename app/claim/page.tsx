'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function ExploreSubdomainsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');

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
      setLoading(false);
    }
    checkUser();
    return () => { active = false; };
  }, [router]);

  if (loading) {
    return <main className="shell" style={{ paddingTop: 64 }}><div className="panel">Loading…</div></main>;
  }

  return (
    <main className="shell" style={{ maxWidth: 760, paddingTop: 54, paddingBottom: 64 }}>
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Yogender Future Domains</p>
        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, marginBottom: 8 }}>Explore subdomains</h1>
        <p className="muted">Signed in as <strong>{email}</strong>.</p>
        <p>Subdomain registration is not available yet. The domain and DNS configuration must be connected before subdomains can be created and opened.</p>
        <Link className="btn" href="/dashboard">Back to dashboard</Link>
      </div>
    </main>
  );
}
