'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Globe2 } from 'lucide-react';
import TurnstileCaptcha from '@/components/turnstile-captcha';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0);

  useEffect(() => {
    let active = true;

    async function redirectIfSignedIn() {
      const { data } = await supabase.auth.getSession();
      if (active && data.session?.user) {
        router.replace('/dashboard');
      }
    }

    redirectIfSignedIn();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session?.user) {
        router.replace('/dashboard');
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (!captchaToken) {
      setMessage('Please complete the security check before continuing.');
      return;
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setMessage('Account services are not configured yet. Please contact the website administrator.');
      return;
    }

    setBusy(true);
    try {
      const result = mode === 'login'
        ? await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
        : await supabase.auth.signUp({ email, password, options: { captchaToken } });

      if (result.error) {
        setMessage(result.error.message);
      } else if (mode === 'signup') {
        setMessage('Account created. Check your email if confirmation is required, then sign in.');
      } else {
        router.replace('/dashboard');
        router.refresh();
      }
    } catch {
      setMessage('Something went wrong. Please try again in a moment.');
    } finally {
      setBusy(false);
      setCaptchaToken('');
      setCaptchaResetSignal(value => value + 1);
    }
  }

  return (
    <main className="shell" style={{ maxWidth: 520, paddingTop: 54, paddingBottom: 64 }}>
      <div className="panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
          <span className="brandmark"><Globe2 size={22} /></span>
          <div>
            <strong style={{ fontFamily: 'Space Grotesk', fontSize: 18 }}>Yogender Future Domains</strong>
            <div className="muted" style={{ fontSize: 13 }}>Your place on the internet</div>
          </div>
        </div>

        <h1 style={{ fontFamily: 'Space Grotesk', fontSize: 30, margin: '0 0 8px' }}>
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="muted" style={{ marginTop: 0, lineHeight: 1.6 }}>
          {mode === 'login' ? 'Sign in to continue to your domain dashboard.' : 'Sign up to get started with Yogender Future Domains.'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="formrow">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="formrow">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" />
          </div>
          <TurnstileCaptcha onToken={setCaptchaToken} resetSignal={captchaResetSignal} />
          {message && <p role="status" className="notice" style={{ margin: '14px 0' }}>{message}</p>}
          <button className="btn" type="submit" disabled={busy} style={{ width: '100%', opacity: busy ? 0.7 : 1 }}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16} />
          </button>
        </form>

        <p className="muted" style={{ textAlign: 'center', fontSize: 14, marginTop: 22 }}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); setCaptchaToken(''); setCaptchaResetSignal(value => value + 1); }} style={{ border: 0, background: 'none', color: '#315cf5', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <Link href="/" className="muted" style={{ fontSize: 13 }}>Back to home</Link>
        </div>
      </div>
    </main>
  );
}
