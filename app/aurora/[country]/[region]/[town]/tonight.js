'use client';
import {useEffect,useState} from 'react';
import {forecast,nextDark} from '../../../../../lib/aurora.js';
import {nights,pickNight,darkText} from '../../../../../lib/town.js';
import {hm,dm,span} from '../../../../../lib/when.js';

const json=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(17000)});if(!r.ok)throw Error(r.status);return r.json()};
const WAIT=[1,2,3].map(i=>({label:'…',head:'…',more:'…',key:i})); // holds the space while the forecast loads

// The part that changes by the hour, so it is worked out in the browser. The rest of the page is ready-made.
export default function Tonight({place:p,need:A}){
  const [now,setNow]=useState(null);
  useEffect(()=>{
    let on=true; const load=async()=>{
      const [a,b]=await Promise.allSettled([json('/api/conditions'),json(`/api/cloud?lat=${p.lat.toFixed(1)}&lon=${p.lon.toFixed(1)}`)]); if(!on)return;
      const kp=a.value?.kp||null,start=Date.now(),nd=nextDark(p,start),mine=Intl.DateTimeFormat().resolvedOptions().timeZone,dark=darkText(nd,p,start);
      setNow({nd,dark,list:nights(p,A,kp&&forecast({kp}).kpAt,b.value?.cloud||null,start),mine:dark.plain&&hm(nd.to,p.tz)!==hm(nd.to,mine)?`. Your time: ${span(nd.from,nd.to,mine)}`:''});
    };
    load(); const k=setInterval(()=>document.hidden||load(),30*60000); return ()=>{on=false;clearInterval(k)};
  },[p.lat,p.lon]);
  const n=now,any=n?.list.some(x=>x.dark);
  const head=!n?'Checking the forecast…':any?pickNight(n.list):n.nd?`Too bright for now. Dark nights return around ${dm(n.nd.from,p.tz)}.`:'No dark nights soon.';
  return <section className="tonight" aria-live="polite" aria-busy={!n}>
    <h2>The next three nights</h2>
    <div className="two">
      <div>
        <p className="big">{head}</p>
        {(!n||any)&&<ul className="week" aria-hidden={!n}>{(n?n.list:WAIT).map(x=><li key={x.key||x.label}><span>{x.label}</span><b>{x.head}</b>{x.more&&<small>{x.more}</small>}</li>)}</ul>}
      </div>
      <dl className="facts"><div><dt>Next dark hours</dt><dd>{n?n.dark.v:'…'}<small>{n?n.dark.s+n.mine:''}</small></dd></div></dl>
    </div>
  </section>;
}
