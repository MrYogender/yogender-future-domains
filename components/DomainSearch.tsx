'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Search,CheckCircle2,AlertCircle} from 'lucide-react';

const DOMAIN_SUFFIX = 'yogender.devs.surf';
const reserved=['admin','www','mail','support','api','ftp','root','dashboard','login','test'];

export default function DomainSearch(){
  const [name,setName]=useState('');
  const [checked,setChecked]=useState('');
  const [valid,setValid]=useState<boolean|null>(null);

  function check(){
    const clean=name.toLowerCase().trim();
    setChecked(clean);
    setValid(/^[a-z0-9](?:[a-z0-9-]{1,22}?[a-z0-9])?$/.test(clean) && clean.length>=3 && clean.length<=24 && !reserved.includes(clean));
  }

  return <>
    <div className="searchbox">
      <input
        aria-label="Choose a subdomain"
        placeholder="Enter your name (e.g. alex)"
        value={name}
        onChange={e=>{setName(e.target.value.replace(/[^a-zA-Z0-9-]/g,'').slice(0,24));setValid(null)}}
        onKeyDown={e=>e.key==='Enter'&&check()}
      />
      <span className="suffix">.{DOMAIN_SUFFIX}</span>
      <button className="btn" onClick={check}><Search size={17}/> Check name</button>
    </div>
    {valid!==null&&<div className="result">
      <div style={{display:'flex',alignItems:'center',gap:10}}>
        {valid?<CheckCircle2 color="#16a34a"/>:<AlertCircle color="#d97706"/>}
        <div>
          <strong>{checked}.{DOMAIN_SUFFIX}</strong>
          <div className="muted" style={{fontSize:12}}>{valid?'Name format looks valid; availability is not confirmed':'Name is invalid or reserved'}</div>
        </div>
      </div>
      {valid?<Link className="btn" href="/login">Continue</Link>:<span className="pill" style={{background:'#fff4e5',color:'#a15c07'}}>Try another</span>}
    </div>}
    <p className="hint">Format preview only · A request is not a live subdomain. DNS and administrator verification are required.</p>
  </>;
}
