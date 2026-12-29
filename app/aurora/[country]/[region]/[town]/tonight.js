'use client';
import {useEffect,useState} from 'react';
import {forecast} from '../../../../../lib/aurora.js';
import {tonight,darkText} from '../../../../../lib/town.js';
import {hm,dm,span} from '../../../../../lib/when.js';

const json=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(17000)});if(!r.ok)throw Error(r.status);return r.json()};

// The part that changes by the hour, so it is worked out in the browser. The rest of the page is ready-made.
export default function Tonight({place:p,need:A}){
  const [now,setNow]=useState(null);
  useEffect(()=>{
    let on=true; const load=async()=>{
      const [a,b]=await Promise.allSettled([json('/api/conditions'),json(`/api/cloud?lat=${p.lat.toFixed(1)}&lon=${p.lon.toFixed(1)}`)]); if(!on)return;
      const kp=a.value?.kp||null,start=Date.now(),n=tonight(p,A,kp&&forecast({kp}).kpAt,b.value?.cloud||null,start);
      setNow({...n,dark:darkText(n.nd,p,start),mine:Intl.DateTimeFormat().resolvedOptions().timeZone});
    };
    load(); const k=setInterval(()=>document.hidden||load(),30*60000); return ()=>{on=false;clearInterval(k)};
  },[p.lat,p.lon]);
  let head='Checking the forecast…',text=''; const n=now;
  if(n){
    if(!n.nd)head='No dark nights soon.';
    else if(!n.soon)head=`Too bright for now. Dark nights return around ${dm(n.nd.from,p.tz)}.`;
    else if(n.k==null)head='The aurora forecast can’t be reached right now.';
    else if(n.k<A.low)head='Don’t expect it this time.';
    else if(n.cloud>=80)head='Active enough, but cloud will probably hide it.';
    else head=n.k<A.high?`Worth a look, low in the ${A.side}.`:'Worth going out for.';
    if(n.soon&&n.k!=null)text=n.k<A.low?`The Kp forecast peaks at ${n.k.toFixed(1)}. ${p.name} needs about ${A.kpLow}.`:`The Kp forecast peaks at ${n.k.toFixed(1)}, and ${A.kpLow?`${p.name} needs about ${A.kpLow}`:'any level can be enough here'}.${n.cloud!=null&&n.cloud<80?` Cloud averages ${n.cloud}%.`:''}`;
  }
  const away=n?.dark.plain&&hm(n.nd.to,p.tz)!==hm(n.nd.to,n.mine);
  return <section className="tonight" aria-live="polite">
    <h2>The next dark hours</h2>
    <div className="two">
      <div className="say"><p className="big">{head}</p>{text&&<p>{text}</p>}</div>
      <dl className="facts">
        <div><dt>Dark</dt><dd>{n?n.dark.v:'…'}<small>{n?n.dark.s+(away?`. Your time: ${span(n.nd.from,n.nd.to,n.mine)}`:''):''}</small></dd></div>
        <div><dt>Cloud</dt><dd>{n?n.cloud!=null?`${n.cloud}%`:'Not known':'…'}<small>{n?.cloud!=null?'Forecast average for those hours':''}</small></dd></div>
      </dl>
    </div>
  </section>;
}
