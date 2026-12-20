
import { Globe2, ShieldCheck, Zap, LayoutDashboard, ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import DomainSearch from '@/components/DomainSearch';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="shell">
          <div style={{textAlign:'center'}}>
            <span className="eyebrow"><Globe2 size={14}/> YOUR PLACE ON THE INTERNET</span>
            <h1>Get your own <span className="gradient">web address</span><br/>for free.</h1>
            <p className="sub">A simple home for your ideas, portfolio, blog or project.</p>
          </div>
          <DomainSearch />
        </div>
      </section>
      <section className="section" id="how">
        <div className="shell">
          <div className="center">
            <h2>Everything you need to get started</h2>
            <p className="muted">Your Future. Your Domain. Your Identity.</p>
          </div>
          <div className="grid3">
            <div className="card"><div className="iconbox"><Zap/></div><h3>Choose your name</h3><p>Find a memorable subdomain.</p></div>
            <div className="card"><div className="iconbox"><ShieldCheck/></div><h3>Claim your space</h3><p>Claiming activates after backend setup.</p></div>
            <div className="card"><div className="iconbox"><LayoutDashboard/></div><h3>Manage your domain</h3><p>Dashboard features are coming soon.</p></div>
          </div>
          <div className="notice">Preview version: real reservations, accounts and DNS are not yet activated.</div>
          <div style={{textAlign:'center',marginTop:25}}>
            <Link className="btn secondary" href="/login">Get started <ArrowRight size={16}/></Link>
          </div>
        </div>
      </section>
    </>
  );
}
