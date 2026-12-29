'use strict';
{
const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const framed=(()=>{try{return self!==top}catch{return true}})();
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const MY=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const cityName=MY.split('/').pop().replace(/_/g,' ');
const myCity={Katmandu:'Kathmandu',Calcutta:'Kolkata',Saigon:'Ho Chi Minh City',Rangoon:'Yangon',Kiev:'Kyiv'}[cityName]||cityName; // browsers still report old names

// ---------- dates and times ----------
const fmt=(t,tz,o)=>{try{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:tz}).format(t)}catch{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:'UTC'}).format(t)+' UTC'}};
const hm=(t,tz)=>fmt(t,tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const wd=(t,tz)=>fmt(t,tz,{weekday:'short'});
const dm=(t,tz)=>fmt(t,tz,{day:'numeric',month:'long'});
const span=(a,b,tz)=>`${wd(a,tz)} ${hm(a,tz)} to ${wd(a,tz)===wd(b,tz)?'':wd(b,tz)+' '}${hm(b,tz)}`;
const pct=x=>Math.round(x*100)+'%';
const yday=d=>Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,1))/DAY)+1;

// ---------- live data, with typical values behind it ----------
const live={kp:null,cloud:null,oval:null,done:false};
async function getJSON(url,ms=12000){
  const c=new AbortController(),k=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(k)}
}
async function cached(key,mins,load){
  try{const o=JSON.parse(localStorage.getItem(key));if(o&&Date.now()-o.t<mins*6e4)return o.v}catch{}
  const v=await load(); try{localStorage.setItem(key,JSON.stringify({t:Date.now(),v}))}catch{} return v;
}
const utc=s=>Date.parse(/Z|[+-]\d\d:\d\d$/.test(s)?s:s.replace(' ','T')+'Z');
function readKp(j){ // NOAA has used both a list of objects and a list of rows
  const rows=Array.isArray(j[0])?j.slice(1).map(r=>({t:utc(r[0]),kp:+r[1]})):j.map(r=>({t:utc(r.time_tag),kp:+r.kp}));
  const ok=rows.filter(r=>isFinite(r.t)&&r.kp>=0&&r.kp<=9); if(!ok.length)throw Error('no Kp'); return ok;
}
function readCloud(j){
  const a=(Array.isArray(j)?j:[j]).map(p=>({t0:utc(p.hourly.time[0]),v:p.hourly.cloud_cover}));
  if(a.some(p=>!isFinite(p.t0)||!Array.isArray(p.v)||!p.v.length))throw Error('no cloud'); return a;
}
async function loadLive(){
  const q=k=>PLACES.map(p=>p[k]).join(',');
  const [a,b]=await Promise.allSettled([
    cached('nl-kp',20,async()=>readKp(await getJSON('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'))),
    cached('nl-cloud',40,async()=>{const c=readCloud(await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${q('lat')}&longitude=${q('lon')}&hourly=cloud_cover&past_days=1&forecast_days=7&timezone=GMT`));if(c.length!==PLACES.length)throw Error('cloud count');return c})]);
  live.kp=a.status==='fulfilled'?a.value:null; live.cloud=b.status==='fulfilled'?b.value:null; const firstLoad=!live.done; live.done=true;
  boot(); if(!touched&&S.tour<0)face(true); if(firstLoad&&lastTown&&$('answer').firstChild)check(lastTown);
  if(live.kp)getJSON('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',30000).then(j=>{
    const g=new Map(j.coordinates.map(c=>[c[0]+','+c[1],c[2]]));
    live.oval={t:utc(j['Forecast Time']),at:p=>g.get(Math.round(mod(p.lon,360))%360+','+Math.round(p.lat))};render();
  }).catch(()=>{});
}
const season=(t,lat)=>{const d=(t-Date.UTC(new Date(t).getUTCFullYear(),0,1))/DAY+(lat<0?182.6:0);return mod(d,365.25)}; // as if in the north
const equinox=d=>Math.exp(-(((d-79)/30)**2))+Math.exp(-(((d-265)/30)**2));
function kpAt(t){
  if(live.kp){const k=live.kp; if(t>=k[0].t&&t<k[k.length-1].t+3*HOUR){let v=k[0].kp;for(const r of k)if(r.t<=t)v=r.kp;return {v,live:true}}}
  return {v:2+.5*equinox(season(t,1)),live:false};
}
function cloudAt(p,t){
  const i=PLACES.indexOf(p), s=live.cloud?.[i];
  if(s){const v=s.v[Math.floor((t-s.t0)/HOUR)];if(v!=null)return {v:v/100,live:true}}
  return {v:CLOUD[i][new Date(t).getUTCMonth()]/100,live:false};
}

// ---------- the score ----------
const EDGE=kp=>66-2*kp;                       // NOAA's rule of thumb
const darkness=alt=>clamp((-8-alt)/7);        // 0 while twilight still hides the aurora, 1 with the sun 15 degrees down
function rate(p,t){
  const sun=sunAt(t,p).alt, dark=darkness(sun); 
  const kp=kpAt(t), cloud=cloudAt(p,t);
  if(!dark)return {p,t,s:0,lv:0,sun,dark,kp,cloud};
  const ml=p.ml??=Math.abs(magLat(p.lat,p.lon)), d=ml-EDGE(kp.v), wide=5+.6*kp.v;
  let pos=d<0?Math.exp(-((d/4)**2)):d>wide?Math.exp(-(((d-wide)/5)**2)):1; pos=Math.max(.03,pos);
  if(live.oval&&Math.abs(t-live.oval.t)<HOUR){const o=live.oval.at(p);if(o!=null)pos=pos*.5+.5*clamp(o/30)}
  const mid=.3+.7*Math.exp(-((fromMagMidnight(t,p)/4)**2)), m=moonAt(t,p), ph=moonPhase(t), glow=m.alt>0?ph.lit*Math.min(1,.4+m.alt/40):0;
  const s=pos*(1-.85*cloud.v)*dark*mid*(1-.3*glow);
  let lv=s<LEVELS[0]?1:s<LEVELS[1]?2:s<LEVELS[2]?3:4;
  if(cloud.live)lv=Math.min(lv,cloud.v>=.9?1:cloud.v>=.7?2:4); // a forecast of thick cloud rules out a good night
  if(dark<.5)lv=Math.min(lv,2);
  return {p,t,s,lv,pos,sun,dark,kp,cloud,glow,moon:m,ph};
}
const LEVELS=[.03,.12,.25];                   // poor | fair | good | very good
const CHANCE=['Too bright','Poor','Fair','Good','Very good'];
const rank=t=>PLACES.map(p=>rate(p,t)).sort((a,b)=>b.lv-a.lv||b.s-a.s);
// The rating in plain words. It only names the weather when there is a real forecast for it.
function verdict(r){
  if(!r.dark)return 'Not at this hour. The sky is too bright.';
  const c=r.cloud.v,k=r.kp.v,name=CHANCE[r.lv];
  if(!r.cloud.live&&!r.kp.live)return `Usually a ${name.toLowerCase()} chance, going by typical cloud and activity.`;
  const why=[r.dark>.5?'dark':'not fully dark'];
  if(r.cloud.live)why.push(c<.25?'clear':c<.6?'some cloud':c<.9?'mostly cloudy':'overcast');
  if(r.glow>.5)why.push('moonlit');
  if(r.pos<.35)why.push('but the aurora is probably too far away'); else if(r.kp.live)why.push(k<2.5?'quiet activity':k<4?'moderate activity':k<5?'high activity':'a geomagnetic storm');
  return `${name} chance: ${why.join(', ')}.${!r.cloud.live?' Cloud is not forecast yet.':!r.kp.live?' Aurora activity is not forecast yet.':''}`;
}
function bestHours(p,from,to){
  const a=[];for(let t=from;t<=to;t+=HOUR/2)a.push(rate(p,t));
  let k=0;a.forEach((r,i)=>{if(r.s>a[k].s)k=i}); if(a[k].s<=0)return null;
  let i=k,j=k;const ok=r=>r.dark>.4*a[k].dark&&r.s>=.55*a[k].s;
  while(i>0&&ok(a[i-1]))i--; while(j<a.length-1&&ok(a[j+1]))j++;
  return {from:a[i].t,to:a[j].t+(i===j?HOUR/2:0),peak:a[k]};
}

// ---------- state ----------
const sky=new Sky($('sky'));
const S={t:Date.now(),now:true,place:null,auto:true,jump:false,tour:-1};
const from=()=>S.now?Math.floor(Date.now()/(HOUR/2))*(HOUR/2):Math.round(S.t/(HOUR/2))*(HOUR/2)-12*HOUR;
let started=false,touched=false; // touched: the visitor has moved the view
function boot(){ if(!started){started=true;readHash()} if(S.auto)pick(); render(); }
// In automatic mode the best place leads. If all 12 are too bright right now, show the next good moment.
function pick(){
  if(S.now)S.t=Date.now(); S.jump=false;
  const r=rank(S.t); S.place=r[0].p;
  if(r[0].dark<.12){
    let b=null;const a=S.now?Math.ceil(S.t/(HOUR/2))*(HOUR/2):S.t;
    for(let h=0;h<=48;h++)for(const p of PLACES){const q=rate(p,a+h*HOUR/2);if(!b||q.s>b.s)b=q}
    S.place=b.p;S.jump=true;if(S.now)S.t=b.t;
  }
}
function choose(p,t){stopTour();S.auto=false;S.place=p;S.jump=false;if(t){S.t=t;S.now=false}render();face()}
function setTime(){
  stopTour(); const d=new Date(),y=d.getFullYear(),n=+$('day').value; let min=+$('hour').value;
  S.t=+new Date(n>=yday(d)?y:y+1,0,n,0,min); S.now=false; if(S.auto)pick(); later();
}
let queued=0;const later=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;render()})};

// ---------- what the sky looks like ----------
const vec=o=>[cos(o.alt)*sin(o.az),sin(o.alt),cos(o.alt)*cos(o.az)];
function rng(seed){let x=seed>>>0;return()=>{x=(x+0x6D2B79F5)>>>0;let r=Math.imul(x^x>>>15,1|x);r=r+Math.imul(r^r>>>7,61|r)^r;return((r^r>>>14)>>>0)/4294967296}}
function look(p,t){
  const d=season(t,p.lat), w=Math.max(0,Math.cos((d+10)/365.25*2*Math.PI))**1.3, su=Math.max(0,-Math.cos((d+10)/365.25*2*Math.PI))**1.3, eq=equinox(d)*1.5;
  const mix=[[.22,[.14,.95,.48],[.12,.72,.62],[.28,.25,.75]],[w,[.07,.92,.62],[.10,.52,.90],[.55,.20,.98]],[eq,[.20,1,.36],[.40,.86,.28],[1.15,.12,.20]],[su,[.42,.74,.98],[.50,.68,1],[.62,.64,1]]];
  const sum=mix.reduce((a,m)=>a+m[0],0),col=k=>[0,1,2].map(i=>mix.reduce((a,m)=>a+m[0]*m[k][i],0)/sum);
  const loc=fmt(t,p.tz,{year:'numeric',month:'numeric',day:'numeric'}).split('/').map(Number), r=rng(loc[2]*372+loc[1]*31+loc[0]); r();
  const fold=.4+1.7*r(),ray=.35+.65*r(),bands=1.3+1.7*r(),curl=.12+.75*r();
  const az=polewardAz(p),ml=Math.abs(magLat(p.lat,p.lon)),kp=kpAt(t).v, x=(EDGE(kp)+2.5-ml)*1.11, off=4.2*Math.tanh(x/5);
  const sun=sunAt(t,p),moon=moonAt(t,p),ph=moonPhase(t);
  return {fold,ray,bands,curl,w,su,eq,az,off,sun,moon,ph,scene:{
    off,mag:[cos(az),sin(az)],pow:2.1*(.8+.08*kp)*clamp((-3-sun.alt)/9),snow:clamp(.45+.9*Math.cos((d-15)/365.25*2*Math.PI))*(p.lat>0?1:.12),
    moonLit:ph.lit*clamp((moon.alt+3)/8),sun:vec(sun),moon:vec(moon),low:col(1),mid:col(2),top:col(3),
    phase:[r()*5,r()*5,r()*5,r()*5],shape:[fold,ray,bands,curl],lat:p.lat,sky:season(t,1)+mod(t/DAY,1)*360}};
}
function describe(p,L){
  const alt=L.sun.alt, side=wind(L.az);
  if(alt>0)return `The sun is up over ${p.name}, so the sky is too bright for any aurora.`;
  if(alt>-8)return `Bright twilight over ${p.name}. Any aurora is washed out for now.`;
  const colour=L.su>.6?'Pale blue':L.eq>.55?'Green, red-topped':L.w>.5?'Teal and violet':'Green';
  const form=L.curl>.58?'swirls':L.ray>.75?'tall rays':L.fold>1.3?'folded curtains':L.bands<1.9?'arcs':'long bands';
  const where=L.off>2.4?`low in the ${side}`:L.off>1?`leaning to the ${side}`:L.off<-2?`mostly to the ${wind(L.az+180)}`:'passing overhead';
  const m=L.moon.alt>0?`A ${L.ph.name} is ${L.moon.alt<15?'low ':L.moon.alt>45?'high ':''}in the ${wind(L.moon.az)}.`:'The moon is down, so the stars are bright.';
  return `${colour} ${form}, ${where}, over a dark lake.${alt>-12?' The last twilight still glows.':''} ${m}`;
}
// Turn to where the aurora is best, leaving room for the text on wide screens.
function face(jump){
  const L=look(S.place,S.t),p=Math.abs(L.off)>2.4?.24:.31,keep=sky.now; sky.now=L.scene;
  const y=sky.frameBest(L.az*D2R,p,innerWidth>900?.42:0); sky.now=keep;
  if(jump){sky.yaw=y;sky.pitch=p;moved()}else aim(y,p);
}
let aimTo=null;
function aim(y,p){ if(!sky.want||calm.matches||sky.paused){sky.yaw=y;sky.pitch=p;aimTo=null;moved();return}
  aimTo={y:sky.yaw+(mod(y-sky.yaw+Math.PI,2*Math.PI)-Math.PI),p}; requestAnimationFrame(turn) }
function turn(){ if(!aimTo)return; sky.yaw+=(aimTo.y-sky.yaw)*.05; sky.pitch+=(aimTo.p-sky.pitch)*.05; moved();
  if(Math.abs(aimTo.y-sky.yaw)+Math.abs(aimTo.p-sky.pitch)>.003)requestAnimationFrame(turn); else aimTo=null }

// ---------- draw the page ----------
let first=true,drawnChart='';
function render(){
  if(!S.place)return;
  const p=S.place,t=S.t,r=rate(p,t),L=look(p,t),all=rank(t),top=all[0];
  sky.set(L.scene,first); if(first){first=false;face(true)}
  $('place').textContent=p.name; $('call').textContent=verdict(r);
  const northBright=PLACES.filter(q=>q.lat>0).every(q=>sunAt(t,q).alt>-8);
  const there=`${wd(t,p.tz)} ${hm(t,p.tz)} there`;
  $('lead').textContent=S.tour>=0?`Tour, ${S.tour+1} of 12. ${p.land}, ${there}`:!S.auto?`${p.land}, ${there}`:S.jump?(S.now?'All 12 places are too bright right now. Next best':'All 12 places are too bright at this time. Next best'):S.now?'The best place to watch right now':`Best place on ${fmt(t,MY,{day:'numeric',month:'short'})}, ${hm(t,MY)} your time`;
  const a=from(),h=bestHours(p,a,a+DAY);
  const f=[];
  if(p.lat<0&&northBright&&S.auto)f.push('The far north is too bright, so look to the southern lights.');
  if(S.jump&&S.now)f.push(`Showing the sky there at ${hm(t,p.tz)}.`);
  if(r.dark)f.push(`Cloud ${pct(r.cloud.v)} (${r.cloud.live?'forecast':'typical'}), Kp ${r.kp.v.toFixed(1)} (${r.kp.live?'forecast':'typical'}).`);
  if(r.dark&&S.now&&!S.jump&&live.oval){const o=live.oval.at(p);if(o!=null)f.push(`NOAA puts the chance of aurora overhead at ${o}%.`)}
  if(r.dark&&r.pos<.35)f.push('It needs a stronger night than usual.');
  $('facts').textContent=f.join(' ');
  $('hours').replaceChildren(); 
  const add=(k,v)=>$('hours').append(el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v})));
  if(h){add(`Best hours in ${p.name}`,span(h.from,h.to,p.tz)); if(hm(t,p.tz)+wd(t,p.tz)!==hm(t,MY)+wd(t,MY))add(`Your time (${myCity})`,span(h.from,h.to,MY))}
  else add('Best hours','None. It doesn’t get dark on this date.');
  $('tip').textContent=p.tip;
  const other=!S.auto&&S.tour<0; $('tobest').hidden=!other;
  if(other)$('tobest').textContent=top.p===p?'This is the best of the 12 at this time. Follow the best place':top.dark<.12?'Too bright everywhere at this time. Find the next best place':`Best at this time: ${top.p.name}. Go there`;
  $('desc').textContent=describe(p,L);
  const d=new Date(t); $('day').value=yday(d); $('hour').value=d.getHours()*60+d.getMinutes();
  $('dayOut').textContent=fmt(t,MY,{weekday:'short',day:'numeric',month:'short',year:'numeric'}); $('hourOut').textContent=`${hm(t,MY)} (${hm(t,p.tz)} there)`;
  $('day').setAttribute('aria-valuetext',$('dayOut').textContent); $('hour').setAttribute('aria-valuetext',$('hourOut').textContent);
  $('now').style.visibility=S.now&&S.auto?'hidden':''; $('now').classList.toggle('off',S.now&&S.auto);
  $('status').textContent=statusText(r);
  chart(t); cams();
}
function statusText(r){
  if(!live.done)return 'Loading live aurora and cloud data…';
  if(!live.kp&&!live.cloud)return 'Live data can’t be reached here, so this page is using typical conditions, not a forecast.';
  if(!live.cloud)return 'Using live aurora data. Cloud can’t be reached, so cloud is typical for the month.';
  if(!live.kp)return 'Using live cloud data. Aurora data can’t be reached, so activity is a typical value.';
  if(r.kp.live&&r.cloud.live)return 'Using live aurora and cloud data.';
  if(r.cloud.live)return 'Using forecast cloud. The aurora forecast only covers 3 days, so activity here is a typical value.';
  return 'This date is beyond the forecast, so cloud and activity are typical values.';
}

function chart(t){
  const d=new Date(t),a=+new Date(d.getFullYear(),d.getMonth(),d.getDate()),key=[a,!!live.kp,!!live.cloud,S.place.id].join();
  const x=(d.getHours()*60+d.getMinutes())/14.4;
  if(key!==drawnChart){ drawnChart=key;
    $('chartsub').textContent=`${fmt(t,MY,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, in your time (${myCity}). Pick a place or a moment to see its sky above.`;
    const box=el('div'); box.append(el('div',{className:'place axis'},el('span'),el('div',{},...['00:00','06:00','12:00','18:00','24:00'].map(s=>el('b',{textContent:s,style:'font-weight:400'}))),el('span')));
    for(const p of PLACES){
      const bar=el('div',{className:'bar'}); let hi=null;
      for(let i=0;i<48;i++){const r=rate(p,a+(i+.5)*HOUR/2),lv=r.lv;bar.append(el('i',{className:'k'+lv}));if(!hi||r.s>hi.s)hi=r}
      bar.onclick=e=>choose(p,slot(bar,e).t);
      bar.onpointermove=e=>{const s=slot(bar,e),r=rate(p,s.t);tip(e,`${p.name}, ${hm(s.t,p.tz)} there`,`${hm(s.t,MY)} your time. ${r.dark?`${CHANCE[r.lv]} chance, cloud ${pct(r.cloud.v)}${r.cloud.live?'':' (typical)'}`:'Too bright'}`)};
      bar.onpointerleave=()=>$('tipbox').hidden=true;
      const h=bestHours(p,a,a+DAY-HOUR/2), txt=h&&h.peak.lv<2?'Poor chance':h?`${hm(h.from,MY)} to ${hm(h.to,MY)}`:'No dark hours';
      const b=el('button',{textContent:p.name,onclick:()=>choose(p,h?h.peak.t:a+12*HOUR)}); b.setAttribute('aria-label',`${p.name}. In your time: ${txt}. Show this sky`);
      box.append(el('div',{className:'place'+(p===S.place?' on':'')},b,bar,el('span',{className:'best',textContent:txt})));
    }
    const refocus=document.activeElement?.closest?.('#chart')&&[...$('chart').querySelectorAll('button')].indexOf(document.activeElement);
    $('chart').replaceChildren(box);
    if(refocus>=0&&refocus!==false&&refocus!=null)$('chart').querySelectorAll('button')[refocus].focus({preventScroll:true});
    const c=cloudAt(PLACES[0],a+12*HOUR).live,k=kpAt(a+12*HOUR).live;
    $('chartnote').textContent=c&&k?'Built from today’s cloud and Kp forecasts.':c?'Built from forecast cloud and a typical level of aurora activity.':'Built from typical cloud for the month and typical aurora activity. It is not a forecast.';
  }
  $('chart').style.setProperty('--x',x+'%');
  function slot(bar,e){const b=bar.getBoundingClientRect(),i=Math.min(47,Math.max(0,Math.floor((e.clientX-b.left)/b.width*48)));return {i,t:a+(i+.5)*HOUR/2}}
}
function tip(e,head,text){const b=$('tipbox');b.replaceChildren(el('b',{textContent:head}),text);b.hidden=false;const w=b.offsetWidth;b.style.left=clamp(e.clientX-w/2,8,innerWidth-w-8)+'px';b.style.top=Math.max(8,e.clientY-b.offsetHeight-16)+'px'}

let camKey='';
function cams(){
  const a=Math.floor(Date.now()/(HOUR/2))*(HOUR/2),key=a+','+!!live.kp+!!live.cloud; if(key===camKey)return; camKey=key;
  $('cams').replaceChildren(...CAMS.map(c=>{
    const p=PLACES.find(q=>q.id===c.place),h=bestHours(p,a,a+DAY),on=h&&h.from<=Date.now()&&h.to>Date.now();
    return el('li',{},el('a',{href:c.url,target:'_blank',rel:'noopener',textContent:c.title}),el('span',{className:'t',textContent:!h?'Too bright for the next 24 hours':on?`Good now, until ${hm(h.to,MY)} your time`:`${span(h.from,h.to,MY)}, your time`}),el('small',{textContent:`${c.note} By ${c.by}.`}));
  }));
}

// ---------- looking around ----------
const marks=WINDS.map((w,i)=>{const s=el('span',{textContent:w[0].toUpperCase()+w.slice(1),className:i%2?'':'main'});$('compass').firstElementChild.append(s);return s});
function moved(){
  sky.pitch=clamp(sky.pitch,-.3,1.5); sky.dirty=Math.max(sky.dirty,2);
  const W=$('compass').clientWidth,half=Math.atan(Math.tan(sky.fov*D2R/2)*$('sky').clientWidth/Math.max(1,$('sky').clientHeight));
  marks.forEach((s,i)=>{const d=mod(i*Math.PI/4-sky.yaw+Math.PI,2*Math.PI)-Math.PI,x=Math.tan(clamp(d,-1.5,1.5))/Math.tan(half)*W/2;s.style.visibility=Math.abs(d)<1.4&&Math.abs(x)<W/2+40?'visible':'hidden';s.style.transform=`translateX(calc(${x.toFixed(1)}px - 50%))`});
}
sky.onview=moved; addEventListener('resize',moved);
function nudge(k){ aimTo=null; touched=true; const s=sky.fov/66;
  if(k==='left'||k==='right'){const d=k==='left'?-1:1;if(calm.matches||sky.paused)sky.yaw+=d*.3*s;else sky.vYaw=d*1.1*s}
  if(k==='up')sky.pitch+=.16*s; if(k==='down')sky.pitch-=.16*s;
  if(k==='in')sky.fov=Math.max(24,sky.fov/1.2); if(k==='out')sky.fov=Math.min(96,sky.fov*1.2); moved(); }
document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>nudge(b.dataset.look));
$('sky').addEventListener('keydown',e=>{const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'in','=':'in','-':'out'}[e.key];if(k&&!e.ctrlKey&&!e.metaKey){e.preventDefault();nudge(k)}});
let grab=null;
$('sky').addEventListener('pointerdown',e=>{if(e.button||grab)return;grab={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};sky.vYaw=0;aimTo=null;touched=true;$('sky').setPointerCapture(e.pointerId)});
$('sky').addEventListener('pointermove',e=>{if(grab?.id!==e.pointerId)return;const k=2*Math.tan(sky.fov*D2R/2)/$('sky').clientHeight,dx=e.clientX-grab.x,dy=e.clientY-grab.y,n=performance.now(),dt=Math.max(8,n-grab.t)/1000;
  sky.yaw-=dx*k; if(e.pointerType!=='touch')sky.pitch+=dy*k; grab.v=-dx*k/dt; Object.assign(grab,{x:e.clientX,y:e.clientY,t:n}); moved()});
for(const n of ['pointerup','pointercancel'])$('sky').addEventListener(n,e=>{if(grab?.id!==e.pointerId)return;if(n==='pointerup'&&!calm.matches&&!sky.paused&&performance.now()-grab.t<60)sky.vYaw=clamp(grab.v||0,-2.5,2.5);grab=null});

// ---------- buttons ----------
function setPause(v){sky.paused=v;sky.dirty=2;$('pause').textContent=v?'Play':'Pause';$('pause').setAttribute('aria-label',v?'Play the moving sky':'Pause the moving sky');$('pause').removeAttribute('aria-pressed')}
$('pause').onclick=()=>setPause(!sky.paused); setPause(calm.matches); calm.addEventListener?.('change',()=>setPause(calm.matches));
$('more').onclick=()=>{const v=$('dock').classList.toggle('open');$('more').setAttribute('aria-expanded',v);$('more').textContent=v?'Hide controls':'Controls'};
$('only').onclick=()=>{const v=$('hero').classList.toggle('bare');$('only').setAttribute('aria-pressed',v)};
$('day').max=yday(new Date(new Date().getFullYear(),11,31));
$('day').oninput=$('hour').oninput=setTime;
$('day').onchange=$('hour').onchange=()=>{if(!touched)face()}; // bring the new aurora into view, unless the visitor chose where to look
$('now').onclick=()=>{stopTour();S.now=S.auto=true;pick();render();face()};
$('tobest').onclick=()=>{S.auto=true;pick();if(S.jump&&!S.now){S.jump=false;let b=null;for(let h=0;h<=48;h++){const r=rank(S.t+h*HOUR/2)[0];if(!b||r.s>b.s)b=r}S.t=b.t;S.place=b.p}render();face()};

let audio=null;
$('sound').onclick=()=>{
  if(!audio){ const C=self.AudioContext||self.webkitAudioContext; if(!C)return; const c=new C(),b=c.createBuffer(1,c.sampleRate*6,c.sampleRate),d=b.getChannelData(0); let l=0;
    for(let i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.2} const fade=c.sampleRate/2|0; for(let i=0;i<fade;i++){const k=i/fade;d[i]=d[i]*k+d[d.length-fade+i]*(1-k)}
    const out=c.createGain(); out.gain.value=0; out.connect(c.destination);
    for(const [freq,q,g,rate] of [[320,.6,.55,.07],[780,1.8,.16,.11]]){const s=c.createBufferSource(),f=c.createBiquadFilter(),v=c.createGain(),o=c.createOscillator(),m=c.createGain(),m2=c.createGain();
      s.buffer=b;s.loop=true;s.loopEnd=5.5;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;v.gain.value=g;o.frequency.value=rate;m.gain.value=freq*.4;m2.gain.value=g*.55;
      o.connect(m).connect(f.frequency);o.connect(m2).connect(v.gain);s.connect(f).connect(v).connect(out);s.start();o.start()}
    audio={c,out,on:false}; }
  audio.on=!audio.on; audio.c.resume?.().catch?.(()=>{}); audio.out.gain.setTargetAtTime(audio.on?.9:0,audio.c.currentTime,.6); $('sound').setAttribute('aria-pressed',audio.on);
};

let tourTimer=0,before=null;
function tourStep(){
  S.tour++; if(S.tour>=PLACES.length){stopTour(true);return}
  const p=PLACES[S.tour],a=Math.ceil(Date.now()/(HOUR/2))*(HOUR/2),h=bestHours(p,a,a+DAY); let t=h?.peak.t;
  if(!t){let lo=99;for(let i=0;i<48;i++){const s=sunAt(a+i*HOUR/2,p).alt;if(s<lo){lo=s;t=a+i*HOUR/2}}}
  Object.assign(S,{place:p,t,now:false,auto:false,jump:false}); render(); face(); say(`${p.name}. ${$('desc').textContent}`);
  if(!calm.matches)setTimeout(()=>{if(S.tour>=0&&!sky.paused&&!aimTo)sky.vYaw=.25},3500);
  tourTimer=setTimeout(tourStep,11000);
}
function stopTour(back){ if(S.tour<0)return; clearTimeout(tourTimer);S.tour=-1;$('tour').textContent='Tour all 12';$('tour').setAttribute('aria-pressed',false);
  if(back){S.now=S.auto=true;pick();render();face()} }
$('tour').onclick=()=>{if(S.tour>=0){stopTour(true);return}$('tour').textContent='Stop tour';$('tour').setAttribute('aria-pressed',true);S.tour=-1;tourStep()};
const voice=el('div',{className:'voice',role:'status',style:'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'});document.body.append(voice);
const say=s=>voice.textContent=s;

// A link to this sky: #tromso-2026-12-29-2115 (UTC)
if(!framed){
  const b=el('button',{className:'link',textContent:'Copy a link to this sky',style:'min-height:32px;font-size:14px'});
  b.onclick=async()=>{const i=new Date(S.t).toISOString(),u=location.href.split('#')[0]+`#${S.place.id}-${i.slice(0,10)}-${i.slice(11,13)}${i.slice(14,16)}`;
    try{await navigator.clipboard.writeText(u);b.textContent='Link copied'}catch{history.replaceState(null,'',u);b.textContent='The address bar now links to this sky'}setTimeout(()=>b.textContent='Copy a link to this sky',2500)};
  $('status').after(b);
}
// A link to a town's answer: #town-wollert-37583s-145033e. Coordinates are in thousandths of a degree.
const townHash=p=>{const n=(v,a,b)=>Math.round(Math.abs(v)*1000)+(v<0?b:a),k=p.rough||p.point?2:3,r=v=>+v.toFixed(k);return `#town-${p.point?'place':norm(p.name).replace(/ /g,'-')||'place'}-${n(r(p.lat),'n','s')}-${n(r(p.lon),'e','w')}`};
async function readTown(){
  const m=/^#town-([a-z0-9-]+)-(\d{1,5})([ns])-(\d{1,6})([ew])$/.exec(location.hash); if(!m)return;
  const lat=m[2]/1000*(m[3]==='s'?-1:1),lon=m[4]/1000*(m[5]==='w'?-1:1); if(Math.abs(lat)>90||Math.abs(lon)>180)return;
  $('town').scrollIntoView({behavior:'instant'}); const n=++seq; msg('Loading this town…'); let hit;
  if(m[1]!=='place')try{hit=(await lookup(m[1].replace(/-/g,' '),true)).find(p=>Math.abs(p.lat-lat)<.02&&Math.abs(p.lon-lon)<.02)}catch{}
  if(n!==seq)return; if(hit)take(hit);else point({lat,lon});
}
function readHash(){
  const m=/^#([a-z-]+?)-(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)$/.exec(location.hash),p=m&&PLACES.find(q=>q.id===m[1]); if(!p)return;
  const t=Date.UTC(+m[2],m[3]-1,+m[4],+m[5],+m[6]); if(isFinite(t))Object.assign(S,{place:p,t,now:false,auto:false});
}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#town-')){readTown();return}readHash();render()});

// ---------- town search ----------
const SPECIAL={ø:'o',ł:'l',đ:'d',ð:'d',þ:'th',ß:'ss',æ:'ae',œ:'oe',ı:'i'};
const norm=s=>s.toLowerCase().replace(/[øłđðþßæœı]/g,c=>SPECIAL[c]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const files=new Map(),file=n=>{if(!files.has(n))files.set(n,getJSON('places/'+n,20000).catch(e=>{files.delete(n);throw e}));return files.get(n)};
const land=(()=>{let d;try{d=new Intl.DisplayNames(['en'],{type:'region'})}catch{}return cc=>{try{return d.of(cc)}catch{return cc}}})();
const area=p=>[p.admin,land(p.cc)].filter((x,i,a)=>x&&a.indexOf(x)===i&&x!==p.name).join(', ');
async function lookup(text,wide){
  const [head,...rest]=text.split(','),q=norm(head),more=norm(rest.join(' ')); if(q.length<2)return [];
  let out=[],broke=false;
  try{
    const idx=await file('index.json'),k=q.slice(0,3),names=[];
    idx.forEach((s,i)=>{if(s<=k+'~'&&(i===idx.length-1||idx[i+1]>k))names.push(String(i).padStart(2,'0')+'.json')});
    for(const f of await Promise.all(names.map(file)))for(const [name,a,cc,lat,lon,z,pop,alias] of f.rows){
      const n=norm(name),l=alias?norm(alias):'';
      if(n.startsWith(q)||l.startsWith(q))out.push({name,alias:n.startsWith(q)?'':alias,admin:f.admin[a],cc,lat,lon,tz:f.tz[z],pop,exact:n===q||l===q});
    }
  }catch{broke=true}
  const tidy=()=>{out.sort((a,b)=>b.exact-a.exact||b.pop-a.pop);const seen=[];out=out.filter(p=>!seen.some(s=>s.name===p.name&&Math.abs(s.lat-p.lat)<.06&&Math.abs(s.lon-p.lon)<.08)&&seen.push(p));
    if(more){const f=out.filter(p=>{const h=' '+norm(area(p));return more.split(' ').every(w=>h.includes(' '+w))});if(f.length)out=f}};
  tidy();
  if(wide&&!out.some(p=>p.exact)&&q.length>2){ // backup: Open-Meteo's search knows smaller places
    try{const j=await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name='+encodeURIComponent(head.trim()),7000);
      for(const r of j.results||[])if(/^PPL/.test(r.feature_code||''))out.push({name:r.name,admin:r.admin1||'',cc:r.country_code,lat:r.latitude,lon:r.longitude,tz:r.timezone,pop:r.population||0,exact:norm(r.name)===q});tidy()}catch{if(broke)throw Error('offline')}
  } else if(broke)throw Error('offline');
  return out;
}
function coords(s){
  const m=/^\s*([+-−]?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+([+-−]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i.exec(s); if(!m)return null;
  const n=(v,d,neg)=>{const x=parseFloat(v.replace('−','-'));return d&&d.toUpperCase()===neg?-Math.abs(x):x},lat=n(m[1],m[2],'S'),lon=n(m[3],m[4],'W');
  return Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
let shown=[],sel=-1,seq=0,wait=0;
const msg=s=>$('findmsg').textContent=s;
function openList(items,q){
  shown=items.slice(0,8);sel=-1;
  $('list').replaceChildren(...shown.map((p,i)=>{const li=el('li',{id:'opt'+i,role:'option'},p.name+(p.alias?` (${p.alias})`:''),el('small',{textContent:area(p)}));li.setAttribute('aria-selected',false);li.onpointerdown=e=>e.preventDefault();li.onclick=()=>take(p);return li}));
  const o=shown.length>0;$('list').hidden=!o;$('q').setAttribute('aria-expanded',o);$('q').removeAttribute('aria-activedescendant');
}
const closeList=()=>openList([]);
$('q').oninput=()=>{const n=++seq,v=$('q').value;clearTimeout(wait);msg('');if(coords(v)||norm(v).length<2){closeList();return}
  wait=setTimeout(async()=>{try{let r=await lookup(v);if(n!==seq)return;openList(r);if(!r.length){await new Promise(k=>setTimeout(k,350));if(n!==seq)return;r=await lookup(v,true);if(n===seq){openList(r);if(!r.length)msg('No match yet. Check the spelling, try the nearest larger town, or type coordinates.')}}}catch{if(n===seq)msg('The town list didn’t load. Coordinates still work.')}},120)};
$('q').onkeydown=e=>{
  if(e.key==='Escape'){closeList();return}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&shown.length){e.preventDefault();sel=mod(sel+(e.key==='ArrowDown'?1:sel<0?0:-1),shown.length);[...$('list').children].forEach((li,i)=>{li.setAttribute('aria-selected',i===sel);if(i===sel)li.scrollIntoView({block:'nearest'})});$('q').setAttribute('aria-activedescendant','opt'+sel)}
  if(e.key==='Enter'&&sel>=0&&shown[sel]){e.preventDefault();take(shown[sel])}
};
$('q').onblur=()=>setTimeout(()=>{if(document.activeElement!==$('q'))closeList()},150);
$('find').onsubmit=async e=>{
  e.preventDefault();clearTimeout(wait);const n=++seq,v=$('q').value.trim(),c=coords(v); if(!v){msg('Type a town, suburb or coordinates first.');return}
  if(c){point(c);return} if(/^[\d\s.,;+°-]+$/.test(v)){msg('Those coordinates don’t look right. Latitude goes from -90 to 90, longitude from -180 to 180.');return}
  msg('Searching…');
  try{const r=await lookup(v,true); if(n!==seq)return; const x=r.filter(p=>p.exact);
    if(x.length===1||r.length===1)take(x[0]||r[0]);
    else if(r.length){checkSeq++;$('answer').replaceChildren();openList(x.length?x:r);$('q').focus();msg(x.length>shown.length?`Several places have that name. Pick one, or add a region, such as “${x[0].name}, ${x[0].admin||land(x[0].cc)}”.`:'Which one do you mean?')}
    else{closeList();checkSeq++;$('answer').replaceChildren();msg('No match. Check the spelling, try the nearest larger town, or type coordinates.')}
  }catch{msg('The town list didn’t load. Coordinates still work.')}
};
function take(p){seq++;clearTimeout(wait);$('q').value=[p.name,area(p)].filter(Boolean).join(', ');closeList();msg('');check(p)}
async function point(c,name){
  closeList();msg('');const o=Math.round(c.lon/15),near=(await file('cities.json').catch(()=>[])).map(x=>({n:x[0],d:distKm(c,{lat:x[1],lon:x[2]})})).sort((a,b)=>a.d-b.d)[0];
  check({...c,name:name||`${Math.abs(c.lat).toFixed(2)}°${c.lat<0?'S':'N'}, ${Math.abs(c.lon).toFixed(2)}°${c.lon<0?'W':'E'}`,near:near&&near.d<80?near.n:'',tz:o?`Etc/GMT${o>0?'-':'+'}${Math.abs(o)}`:'Etc/GMT',rough:true,point:true});
}
if(framed||!navigator.geolocation)$('locate').hidden=true;
$('locate').onclick=()=>{msg('Finding your location…');navigator.geolocation.getCurrentPosition(g=>point({lat:g.coords.latitude,lon:g.coords.longitude},'Your location'),()=>msg('Your browser didn’t share your location. Search for your town instead.'),{timeout:12000,maximumAge:6e5})};

// ---------- the answer for a town ----------
function nextDark(p,start){
  const dark=t=>sunAt(t,p).alt<-12,st=HOUR/6; let t=start; const lim=start+200*DAY;
  while(t<lim&&!dark(t))t+=t<start+2*DAY?st:HOUR/2; if(t>=lim)return null;
  while(t>start&&dark(t-6e4*2))t-=6e4*2; let e=t; while(e<t+3*DAY&&dark(e))e+=st; return {from:t,to:e,now:t<=start+6e4,allday:e-t>=3*DAY-st};
}
function monthScores(p){
  const y=new Date().getFullYear(); return Array.from({length:12},(_,m)=>{const a=Date.UTC(y,m,15);let h=0;for(let i=0;i<48;i++){const t=a+i*HOUR/2;if(sunAt(t,p).alt<-12)h+=.5*Math.exp(-((fromMagMidnight(t,p)/5)**2))}return h*(1+.3*equinox(season(a,1)))});
}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
// NOAA space weather scales: days per 11-year solar cycle at or above each level
const STORM={5:'about 900 days',6:'about 360 days',7:'about 130 days',8:'about 60 days',9:'about 4 days'};
let checkSeq=0,lastTown=null;
async function check(p){
  const id=++checkSeq,start=Date.now(); lastTown=p; answer(p,null,null,start);
  const [c,w]=await Promise.allSettled([file('cities.json'),getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&hourly=cloud_cover&past_days=1&forecast_days=7&timezone=auto`,9000)]);
  if(id!==checkSeq)return; let cloud=null;
  if(w.status==='fulfilled')try{const j=w.value;cloud=readCloud(j)[0];cloud.t0-=(j.utc_offset_seconds||0)*1000;if(p.rough&&j.timezone){p.tz=j.timezone;p.rough=false}}catch{}
  answer(p,c.status==='fulfilled'?c.value:null,cloud,start);
}
function answer(p,cities,cloud,start){
  const ml=Math.abs(magLat(p.lat,p.lon)),south=magLat(p.lat,p.lon)<0,lights=south?'southern lights':'northern lights',az=polewardAz(p),side=wind(az);
  const high=(66-ml)/2,low=(66-ml-5)/2,kpLow=Math.max(0,Math.ceil(low)),kpHigh=Math.max(0,Math.ceil(high)),never=low>11,rare=low>9;
  const hop=PLACES.map(q=>({q,d:distKm(p,q)})).sort((a,b)=>a.d-b.d)[0],here=p.name==='Your location'?'your location':p.name;
  const head=never?`No. ${here==='your location'?'You are':here+' is'} too far from the ${lights}.`:rare?`Almost never. Only the greatest storms reach ${here}.`:low>7?`Very rarely, in the strongest storms.`:low>5?`Yes, but rarely, and it takes a strong storm.`:low>2.5?`Yes, on some active nights.`:high>1.5?`Yes, on many dark, clear nights.`:`Yes. The aurora is a regular sight here.`;
  const say=[];
  if(never)say.push(`The aurora stays below the horizon from here.${ml>20?' In once-in-decades storms, cameras have caught a faint red glow this far from the poles, but you can’t plan for it.':''} The nearest good place on this page is ${hop.q.name}, about ${round(hop.d)} km away.`);
  else{
    if(rare)say.push(`It would take more than the usual top of the scale, Kp 9. On rare nights, such as 10 May 2024, a faint red glow reached places this far away. The nearest good place on this page is ${hop.q.name}, about ${round(hop.d)} km away.`);
    else if(low>2.5)say.push(`You need about Kp ${kpLow} to catch it low in the ${side}${kpHigh<=9?`, and about Kp ${kpHigh} for it to be overhead`:''}.${STORM[kpLow]?` Kp ${kpLow} or more happens on ${STORM[kpLow]} in an 11-year solar cycle.`:''} A camera often picks it up before your eyes do.`);
    else say.push(ml>73?`${here==='your location'?'You are':here+' is'} inside the ring of the aurora, so quiet nights often suit it best. Look to the ${wind(az+180)} as well as overhead.`:high<=2?`When it is dark and clear, even Kp ${kpHigh} can bring it overhead. Start by looking ${side}.`:`When it is dark and clear, about Kp ${kpLow} shows it low in the ${side}, and about Kp ${kpHigh} brings it overhead.`);
    if(!rare&&low>2.5&&hop.d>30)say.push(`For a much better chance, the nearest place on this page is ${hop.q.name}, about ${round(hop.d)} km away.`);
  }
  const nd=nextDark(p,start), months=monthScores(p), mx=Math.max(...months), good=mx>0?months.map((v,i)=>v>=.9*mx?i:-1).filter(i=>i>=0):[];
  if(!never&&nd){
    const soon=nd.from<start+DAY; if(soon&&live.kp){let k=0,any=false;for(let t=nd.from;t<Math.min(nd.to,nd.from+DAY);t+=HOUR){const v=kpAt(t);if(v.live){any=true;k=Math.max(k,v.v)}}
      if(any)say.push(k>=low?`In the next dark hours the Kp forecast peaks at ${k.toFixed(1)}, which is enough for a chance${k<high?' low on the horizon':''}.`:`In the next dark hours the Kp forecast peaks at only ${k.toFixed(1)}, so don’t expect it this time.`)}
    if(soon&&cloud){let s=0,n=0;for(let t=nd.from;t<Math.min(nd.to,nd.from+DAY);t+=HOUR){const v=cloud.v[Math.floor((t-cloud.t0)/HOUR)];if(v!=null){s+=v;n++}}if(n)say.push(`Forecast cloud for those hours averages ${Math.round(s/n)}%.`)}
  }
  if(!never&&cities){
    const near=cities.map(([name,lat,lon,k])=>{const c={lat,lon},d=distKm(p,c);return {name,d,pop:k*1000,b:bearing(p,c),c}}).filter(x=>x.d<150).map(x=>({...x,glow:.01*x.pop*Math.max(3,x.d)**-2.5,r:Math.sqrt(x.pop/6300)})).sort((a,b)=>b.glow-a.glow);
    const inside=near.find(x=>x.d<x.r*.55), ahead=near.find(x=>x!==inside&&x.d>=x.r*.55&&angleGap(x.b,az)<45&&x.glow>.12);
    if(ahead)say.push(`City lights are a problem: ${ahead.name} is ${round(ahead.d)} km to the ${wind(ahead.b)}, the same way as the aurora. Go to the ${wind(az)} side of it, so its lights are behind you.`);
    else if(inside&&inside.pop>=100000)say.push(`You are inside the lights of ${inside.name}. Leave towards the ${side}, so the city is behind you.`);
    else if(ml<=73)say.push(`No big city sits in the ${side}, so your view that way should be fairly dark.`);
  }
  const box=$('answer'),fact=(k,v,s)=>el('div',{},el('dt',{textContent:k}),el('dd',{},v,...(s?[el('small',{textContent:s})]:[])));
  const facts=el('dl',{className:'facts'});
  if(!never){
    facts.append(fact('Kp needed',rare?'Above 9':!kpLow?'Any, even Kp 0':`Kp ${kpLow}${kpLow<9?' or more':''}`,rare?'Estimate, beyond the scale':!kpLow?'Estimate':'Estimate, low on the horizon'));
    facts.append(fact('Look',ml>73?`Overhead and ${wind(az+180)}`:high<2?`Overhead and ${side}`:side[0].toUpperCase()+side.slice(1),low>2.5?'Find a flat, open horizon':'Keep an eye on the whole sky'));
  }
  const zone=p.rough?'sun time':'local time',far=nd&&nd.from>start+2*DAY;
  facts.append(fact('Next dark hours',!nd?'None soon':nd.allday?'Dark all day':nd.now?`Now, until ${hm(nd.to,p.tz)}`:far?`From ${dm(nd.from,p.tz)}`:span(nd.from,nd.to,p.tz),!nd?'':(far&&!nd.allday?`${hm(nd.from,p.tz)} to ${hm(nd.to,p.tz)}, `:'')+zone+(nd&&!nd.allday&&!far&&hm(nd.to,p.tz)!==hm(nd.to,MY)?`. Your time: ${span(nd.from,nd.to,MY)}`:'')));
  if(!never)facts.append(fact('Best months',good.length>7?'Most of the year':list(good.map(i=>MONTHS[i].slice(0,3))),'Long, dark nights, with a lift near the equinoxes'));
  facts.append(fact('Magnetic latitude',`${ml.toFixed(0)}° ${south?'south':'north'}`,'The aurora usually sits near 66°'));
  const m=never?'':el('div',{className:'months'},el('h4',{textContent:'How good each month is'}),el('ol',{},...months.map((v,i)=>{const bar=el('i',{style:`height:${mx?Math.round(v/mx*100):0}%`});const li=el('li',{className:good.includes(i)?'top':'',title:`${MONTHS[i]}: ${mx?Math.round(v/mx*100):0}% of the best month`},el('div',{},bar),MONTHS[i].slice(0,innerWidth<600?1:3));li.setAttribute('aria-label',li.title);return li})));
  const go=el('button',{textContent:`See the sky over ${hop.q.name}`,onclick:()=>{const a=Math.ceil(Date.now()/(HOUR/2))*(HOUR/2),h=bestHours(hop.q,a,a+DAY);choose(hop.q,h?.peak.t);$('hero').scrollIntoView()}});
  const share=el('button',{textContent:p.name==='Your location'?'Copy a link to this answer (shares your area)':'Copy a link to this answer'}),label=share.textContent;
  share.onclick=async()=>{const u=location.href.split('#')[0]+townHash(p);try{await navigator.clipboard.writeText(u);share.textContent='Link copied'}catch{history.replaceState(null,'',u);share.textContent='The address bar now links to this answer'}setTimeout(()=>share.textContent=label,2500)};
  box.replaceChildren(el('p',{className:'sub',style:'margin:0 0 6px',textContent:[p.name,p.near?`near ${p.near}`:p.cc?area(p):''].filter(Boolean).join(', ')}),el('h3',{textContent:head}),el('div',{className:'two'},el('div',{className:'say'},...say.map(s=>el('p',{textContent:s})),el('div',{className:'acts'},go,...(framed?[]:[share]))),facts,m));
}
const round=d=>d<20?Math.max(1,Math.round(d)):d<200?Math.round(d/5)*5:(Math.round(d/50)*50).toLocaleString('en-GB');

// ---------- start ----------
boot(); readTown(); if(!sky.ok)$('desc').after(el('p',{className:'fine',textContent:'This browser can’t draw the moving sky, but everything else works.'}));
loadLive();
setInterval(()=>{if(document.hidden)return;if(S.now&&S.auto){pick();render()}else cams()},60000);
setInterval(()=>{if(!document.hidden)loadLive()},30*60000);
}
