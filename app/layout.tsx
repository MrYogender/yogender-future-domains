import './globals.css';
import Link from 'next/link';
import { Globe2 } from 'lucide-react';
import { SpeedInsights } from '@vercel/speed-insights/next';
export const metadata = { title: 'Yogender Future Domains', description: 'Claim your own space on the internet.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body><header className="topbar"><div className="shell nav"><Link href="/" className="brand"><span className="brandmark"><Globe2 size={22}/></span><span>YOGENDER<br/><span style={{fontSize:12,letterSpacing:2,color:'#667085'}}>FUTURE DOMAINS</span></span></Link><nav className="navlinks"><Link href="/claim">Claim a subdomain</Link><a href="/#how">How it works</a><Link href="/dashboard">Dashboard</Link><Link href="/admin">Admin</Link></nav><Link className="btn" href="/login">Get started</Link></div></header>{children}<footer className="footer"><div className="shell" style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><span>© {new Date().getFullYear()} Yogender Future Domains</span><span>Your Future. Your Domain. Your Identity.</span></div></footer><SpeedInsights /></body></html> }
