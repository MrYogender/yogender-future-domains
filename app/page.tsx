import { Globe2, ShieldCheck, Zap, LayoutDashboard, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import DomainSearch from '@/components/DomainSearch';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="shell">
          <div style={{textAlign:'center'}}>
            <span className="eyebrow"><Globe2 size={14}/> YOUR PLACE ON THE INTERNET</span>
            <h1>Find your place on the <span className="gradient">web</span><br/>with a subdomain.</h1>
            <p className="sub">Choose a name for your ideas, portfolio, blog or project.</p>
          </div>
          <DomainSearch />
        </div>
      </section>
      <section className="section" id="how">
        <div className="shell">
          <div className="center">
            <h2>Get started in a few steps</h2>
            <p className="muted">Your Future. Your Domain. Your Identity.</p>
          </div>
          <div className="grid3">
            <div className="card"><div className="iconbox"><Zap/></div><h3>Choose a name</h3><p>Check that your preferred subdomain name follows the naming rules.</p></div>
            <div className="card"><div className="iconbox"><ShieldCheck/></div><h3>Submit a request</h3><p>Create an account and send your subdomain request for administrator review.</p></div>
            <div className="card"><div className="iconbox"><LayoutDashboard/></div><h3>Track your request</h3><p>Use your dashboard to view request status and cancel a pending request.</p></div>
          </div>
          <div className="notice">Important: the name checker is a format preview, not a live availability check. Requests start as Pending and are not live until DNS setup and Vercel verification succeed. Subdomain activation under this domain may be unavailable while wildcard DNS is not configured.</div>
          <div style={{textAlign:'center',marginTop:25}}>
            <Link className="btn secondary" href="/login">Get started <ArrowRight size={16}/></Link>
          </div>
        </div>
      </section>
    </>
  );
}
