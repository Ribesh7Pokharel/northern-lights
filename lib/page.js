import {PLACES,CAMS} from './data.js';
import {D2R,HOUR,DAY,mod,clamp,sunAt,distKm,WINDS,wind} from './astro.js';
import {kpWord,pct,CHANCE,verdict,forecast,conditions,nextDark} from './aurora.js';
import {look} from './scene.js';
import {MONTHS,assess,nights,darkText} from './town.js';
import {norm,land,area} from './text.js';
import {fmt,hm,wd,span} from './when.js';
import {Sky} from './sky.js';

// Runs the page in the browser: fills in the elements that app/page.js draws. Returns a function that stops it.
export function start(){
const off=new AbortController(),on={signal:off.signal},added=[]; // for cleaning up
const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const framed=(()=>{try{return self!==top}catch{return true}})();
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const MY=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const cityName=MY.split('/').pop().replace(/_/g,' ');
const myCity={Katmandu:'Kathmandu',Calcutta:'Kolkata',Saigon:'Ho Chi Minh City',Rangoon:'Yangon',Kiev:'Kyiv'}[cityName]||cityName; // browsers still report old names

// ---------- dates and times ----------
const yday=d=>Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,1))/DAY)+1;

// ---------- live data, with typical values behind it ----------
const live={kp:null,cloud:null,oval:null,at:0,done:false};
const {kpAt,cloudAt,rate,outlook,rank,night,bestNights,after}=forecast(live);
async function getJSON(url,ms=12000){
  const c=new AbortController(),k=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(k)}
}
let loading=false;
async function loadLive(){
  if(loading)return; loading=true; status();
  const j=await getJSON('/api/conditions',12000).catch(()=>({})); loading=false; if(off.signal.aborted)return;
  // If a refresh fails, keep what we have for a few hours. The page says how old it is.
  const old=Date.now()-live.at>3*HOUR; for(const k of ['kp','cloud','oval'])if(j[k]||old)live[k]=j[k]||null;
  if(j.at)live.at=j.kp&&j.cloud?j.at:Math.min(j.at,live.at||j.at); const firstLoad=!live.done; live.done=true;
  if(firstLoad){if(S.auto)pick();const c=conditions(rate(S.place,S.t));if(c&&c.strength>=.85&&c.cloud<.25)S.good=false} // a strong, clear display needs no stand-in
  boot(); if(!touched&&S.tour<0&&firstLoad)face(true); if(firstLoad&&lastTown&&$('answer').firstChild)check(lastTown,lastQuiet); loadMine();
}
// How the live data is doing, in the corner of the sky.
function status(){
  if(!S.place)return; const bad=live.done&&(!live.kp||!live.cloud);
  $('status').textContent=!live.done?'Loading live aurora and cloud data…':statusText(rate(S.place,S.t)); $('retry').hidden=!bad; $('retry').textContent=loading?'Trying again…':'Try again'; $('retry').disabled=loading;
}

// ---------- state ----------
const sky=new Sky($('sky'));
const S={t:Date.now(),now:true,place:null,auto:true,jump:false,tour:-1,good:true}; // good: draw a good, clear night instead of the real conditions. The page says which.
// The 24 hours the page is about: from now, or the whole day when the visitor picks another date.
function period(at=S.t){const h0=new Date();h0.setMinutes(0,0,0);const d=new Date(at),soon=at>=+h0&&at<+h0+DAY,a=soon?+h0:+new Date(d.getFullYear(),d.getMonth(),d.getDate());return {soon,a,t:soon?Date.now():a}}
const hoursAt=(p,at)=>{const {t,a}=period(at);return night(p,t,a+DAY,period(at).soon)}; // the best hours at p, the same wherever the page shows them
const hours=n=>n.on?`Now until ${hm(n.to,MY)}`:`${hm(n.from,MY)} to ${hm(n.to,MY)}`; // in the visitor's time
// "tonight, 02:15 to 05:45" for a spell in the next 24 hours. The small hours belong to the night before.
function soonText(n){const d=x=>fmt(x,MY,{day:'numeric'}),h=+hm(n.from,MY).slice(0,2),today=d(n.from)===d(Date.now());return `${h<6||today&&h>=18?'tonight':today?'today':'tomorrow'}, ${hm(n.from,MY)} to ${hm(n.to,MY)}`}
// The best place right now. Don't swap it while someone is reading, unless another place is clearly better.
function leader(){const r=rank(Date.now()),held=S.held&&r.find(x=>x.p===S.lead);S.lead=(held&&held.lv>1&&held.lv>=r[0].lv?held:r[0]).p;S.held=live.done;return S.lead}
const bestTime=p=>hoursAt(p,Date.now())?.best.t??null; // when to show the sky at p
let started=false,touched=false; // touched: the visitor has moved the view
function boot(){ if(!started){started=true;readHash()} if(S.auto)pick(); render(); }
// In automatic mode the best place leads. If all 12 are too bright right now, show the next good moment.
function pick(){
  if(S.now)S.t=Date.now(); S.jump=false;
  const r=rank(S.t); S.place=S.now?leader():r[0].p;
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
// What to draw: null means a good, clear night. The tour always shows those.
function realSky(r){
  if(S.tour>=0||S.good)return null;
  return conditions(r);
}
function describe(p,L){
  const alt=L.sun.alt, side=wind(L.az), R=L.real;
  if(alt>0)return `The sun is up over ${p.name}, so the sky is too bright for any aurora.`;
  if(alt>-8)return `Bright twilight over ${p.name}. Any aurora is washed out for now.`;
  if(R?.cloud>=.9)return `Thick cloud over ${p.name}, hiding the stars and any aurora.`;
  const colour=L.su>.6?'Pale blue':L.eq>.55?'Green, red-topped':L.w>.5?'Teal and violet':'Green';
  const form=L.curl>.58?'swirls':L.ray>.75?'tall rays':L.fold>1.3?'folded curtains':L.bands<1.9?'arcs':'long bands';
  const where=L.off>2.4?`low in the ${side}`:L.off>1?`leaning to the ${side}`:L.off<-2?`mostly to the ${wind(L.az+180)}`:'passing overhead';
  const m=L.moon.alt>0?`A ${L.ph.name} is ${L.moon.alt<15?'low ':L.moon.alt>45?'high ':''}in the ${wind(L.moon.az)}.`:R?.cloud>.5?'':'The moon is down, so the stars are bright.';
  const cover=R?.cloud>=.15?` Cloud covers about ${pct(Math.round(R.cloud*10)/10)} of the sky.`:'';
  if(R&&R.strength<5/45)return `Almost no aurora, just ${R.cloud>.5?'cloud':'stars'} over a dark lake.${cover} ${m}`.trim();
  const seen=R&&R.strength<15/45?'Faint '+colour.toLowerCase():colour;
  return `${seen} ${form}, ${where}, over a dark lake.${alt>-12?' The last twilight still glows.':''}${cover} ${m}`.trim();
}
// Turn to where the aurora is best, leaving room for the text on wide screens.
function face(jump){
  const L=look(S.place,S.t,kpAt(S.t).v),p=Math.abs(L.off)>2.4?.24:.31,keep=sky.now; sky.now=L.scene;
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
  const p=S.place,t=S.t,r=rate(p,t),real=realSky(r),L=look(p,t,kpAt(t).v,real),all=rank(t),top=all[0];
  sky.set(L.scene,first); if(first){first=false;face(true)}
  status(); sliders(); if(!live.done)return; // no answer until it won't change under the reader
  $('place').className=''; $('place').textContent=p.name; $('land').textContent=p.land; $('call').textContent=verdict(r);
  const northBright=PLACES.filter(q=>q.lat>0).every(q=>sunAt(t,q).alt>-8);
  const there=`${wd(t,p.tz)} ${hm(t,p.tz)} there`;
  $('lead').textContent=S.tour>=0?`Tour, ${S.tour+1} of 12. ${there}`:!S.auto?there:S.jump?(S.now?'All 12 places are too bright right now. Next best':'All 12 places are too bright at this time. Next best'):S.now?'The best place to watch right now':`Best place on ${fmt(t,MY,{day:'numeric',month:'short'})}, ${hm(t,MY)} your time`;
  const h=hoursAt(p);
  const f=[];
  if(p.lat<0&&northBright&&S.auto)f.push('The far north is too bright, so look to the southern lights.');
  if(S.jump&&S.now)f.push(`Showing the sky there at ${hm(t,p.tz)}.`);
  if(r.dark)f.push(`Cloud ${pct(r.cloud.v)} (${r.cloud.live?'forecast':'typical'}) and ${kpWord(r.kp.v)}: Kp ${r.kp.v.toFixed(1)} on a scale of 0 to 9 (${r.kp.live?'forecast':'typical'}).`);
  if(r.dark&&S.now&&!S.jump&&live.oval){const i=PLACES.indexOf(p),o=live.oval.v[i];if(o!=null)f.push(`NOAA puts the chance of aurora overhead at ${o}%${live.oval.near[i]>=o+2?`, and higher further ${p.lat<0?'south':'north'}`:''}.`)}
  if(r.dark&&r.far)f.push('It needs a stronger night than usual.');
  $('hours').replaceChildren(); 
  const add=(k,v)=>$('hours').append(el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v})));
  if(h){const away=hm(t,p.tz)+wd(t,p.tz)!==hm(t,MY)+wd(t,MY); add(`Best hours${away?`, your time (${myCity})`:''}`,h.on&&S.now&&!S.jump&&r.lv>1?`${CHANCE[r.lv]} now, until ${hm(h.to,MY)}`:h.on&&period().soon?hours(h):span(h.from,h.to,MY)); if(away)f.push(`Best hours in local time: ${h.on&&period().soon?`now until ${hm(h.to,p.tz)}`:span(h.from,h.to,p.tz)}${h.better?`, then ${span(h.better.from,h.better.to,p.tz)}`:''}.`)}
  else add('Best hours','None. It doesn’t get dark on this date.');
  $('better').hidden=!h?.better; if(h?.better)$('better').textContent=`Even better ${soonText(h.better)}.`;
  const end=S.now&&S.auto&&!S.jump&&after(p,Date.now()),nx=end&&end.next; $('ending').hidden=!end;
  if(end)$('ending').textContent=`Ending soon.${nx?` Next: ${nx.p.name}${nx.from<=Date.now()?', which is in its best hours now':` from ${hm(Math.max(nx.from,end.to),MY)} your time`}.`:''}`;
  $('facts').textContent=f.join(' '); $('tip').textContent=p.tip; $('why').hidden=false; $('why').firstElementChild.textContent=S.auto&&S.tour<0?'Why this place?':'More about this place';
  const other=!S.auto&&S.tour<0; $('tobest').hidden=!other;
  if(other)$('tobest').textContent=top.p===p?'This is the best of the 12 at this time. Follow the best place':top.dark<.12?'Too bright everywhere at this time. Find the next best place':`Best at this time: ${top.p.name}. Go there`;
  $('desc').textContent=describe(p,L); $('desc').hidden=S.tour<0;
  const near=Math.abs(t-Date.now())<HOUR,could=live.done&&S.tour<0&&!!conditions(r),cam=S.tour<0&&CAMS.find(c=>c.place===p.id);
  $('drawn').textContent=!r.dark?'A drawing of the sky at this hour':real?`Drawn from ${near?'live data':'the forecast'}, not a photo`:'A drawing of a good, clear night';
  $('mode').hidden=!could||!r.dark; $('mode').textContent=S.good?(near?'See it as it is now':'See the forecast'):'See a good night';
  $('cam').hidden=!cam; if(cam){$('cam').href=cam.url;$('cam').textContent=cam.title===p.name?'See the real camera':`See the real camera: ${cam.title}`}
  chart(t); cams(); nightStrip(); mineLine();
}
function sliders(){
  const t=S.t,p=S.place,d=new Date(t); $('day').value=yday(d); $('hour').value=d.getHours()*60+d.getMinutes();
  $('dayOut').textContent=fmt(t,MY,{weekday:'short',day:'numeric',month:'short',year:'numeric'}); $('hourOut').textContent=live.done?`${hm(t,MY)} (${hm(t,p.tz)} there)`:hm(t,MY);
  $('day').setAttribute('aria-valuetext',$('dayOut').textContent); $('hour').setAttribute('aria-valuetext',$('hourOut').textContent);
  $('now').style.visibility=S.now&&S.auto?'hidden':''; $('now').classList.toggle('off',S.now&&S.auto);
}
function statusText(r){
  const m=Math.max(0,Math.round((Date.now()-live.at)/6e4)),ago=!live.at?'':m<1?' Updated just now.':m<100?` Updated ${m} minute${m>1?'s':''} ago.`:` Updated ${Math.round(m/60)} hours ago.`;
  if(!live.kp&&!live.cloud)return 'Live data can’t be reached here, so this page is using typical conditions, not a forecast.';
  if(!live.cloud)return 'Using live aurora data. Cloud can’t be reached, so cloud is typical for the month.'+ago;
  if(!live.kp)return 'Using live cloud data. Aurora data can’t be reached, so activity is a typical value.'+ago;
  if(r.kp.live&&r.cloud.live)return 'Live aurora and cloud data.'+ago;
  if(r.cloud.live)return 'Using forecast cloud. The aurora forecast only covers 3 days, so activity here is a typical value.';
  return 'This date is beyond the forecast, so cloud and activity are typical values.';
}

// The next 24 hours, or the whole day when the visitor picks another date. The hours beside each bar come from night().
function chart(t){
  const {soon,a}=period(),key=[a,soon,live.kp&&live.at,!!live.cloud,live.oval?.t,S.place.id].join();
  if(key!==drawnChart){ drawnChart=key;
    $('chartsub').textContent=`${soon?'The next 24 hours':fmt(t,MY,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, in your time (${myCity}). Pick a place or a moment to see its sky above.`;
    const box=el('div'); box.append(el('div',{className:'place axis'},el('span'),el('div',{},...[0,1,2,3,4].map(i=>el('b',{textContent:!soon&&i===4?'24:00':hm(a+i*6*HOUR,MY),style:'font-weight:400'}))),el('span')));
    for(const p of PLACES){
      const bar=el('div',{className:'bar'});
      for(let i=0;i<48;i++)bar.append(el('i',{className:'k'+outlook(p,cell(i),Date.now()).lv}));
      bar.onclick=e=>choose(p,slot(bar,e).t);
      bar.onpointermove=e=>{const s=slot(bar,e),r=outlook(p,s.t,Date.now());tip(e,`${p.name}, ${hm(s.t,p.tz)} there`,`${hm(s.t,MY)} your time. ${r.dark?`${CHANCE[r.lv]} chance, cloud ${pct(r.cloud.v)}${r.cloud.live?'':' (typical)'}`:'Too bright'}`)};
      bar.onpointerleave=()=>$('tipbox').hidden=true;
      const b=el('button',{onclick:()=>choose(p,hoursAt(p)?.best.t??a+12*HOUR)});
      b.append(p.name,el('small',{textContent:p.land.split(', ').at(-1)}));
      box.append(el('div',{className:'place'+(p===S.place?' on':'')},b,bar,el('span',{className:'best'})));
    }
    const refocus=document.activeElement?.closest?.('#chart')&&[...$('chart').querySelectorAll('button')].indexOf(document.activeElement);
    $('chart').replaceChildren(box);
    if(refocus>=0&&refocus!==false&&refocus!=null)$('chart').querySelectorAll('button')[refocus].focus({preventScroll:true});
    const c=cloudAt(PLACES[0],a+12*HOUR).live,k=kpAt(a+12*HOUR).live;
    $('chartnote').textContent=c&&k?'Built from the cloud and activity forecasts.':c?'Built from forecast cloud and a typical level of aurora activity.':'Built from typical cloud for the month and typical aurora activity. It is not a forecast.';
  }
  const rows=$('chart').querySelectorAll('.place:not(.axis)');
  PLACES.forEach((p,i)=>{
    const n=hoursAt(p),txt=!n?'No dark hours':period().soon?hours(n):`${hm(n.from,MY)} to ${hm(n.to,MY)}`,lv=n?`${CHANCE[n.best.lv]} chance`:'',up=n?.better?`Better: ${hours(n.better)}`:'',c=rows[i].querySelector('.best');
    if(c.dataset.k!==txt+lv+up){c.dataset.k=txt+lv+up;c.replaceChildren(txt,...[lv,up].filter(Boolean).map(s=>el('small',{textContent:s})));rows[i].querySelector('button').setAttribute('aria-label',`${p.name}, ${p.land}. In your time: ${[txt,lv,up].filter(Boolean).join('. ')}. Show this sky`)}
  });
  $('chart').style.setProperty('--x',(t-a)/DAY*100+'%');
  function slot(bar,e){const b=bar.getBoundingClientRect(),i=Math.min(47,Math.max(0,Math.floor((e.clientX-b.left)/b.width*48)));return {i,t:cell(i)}}
  function cell(i){return Math.floor((a+(i+.5)*HOUR/2)/(HOUR/2))*(HOUR/2)} // on the same half-hours as the best hours
}
function tip(e,head,text){const b=$('tipbox');b.replaceChildren(el('b',{textContent:head}),text);b.hidden=false;const w=b.offsetWidth;b.style.left=clamp(e.clientX-w/2,8,innerWidth-w-8)+'px';b.style.top=Math.max(8,e.clientY-b.offsetHeight-16)+'px'}

// The best place on each of the next three nights.
let nightKey='';
function nightStrip(){
  const now=Date.now(),lead=S.auto&&S.now&&!S.jump?S.place:leader(),cur=hoursAt(lead,now),good=cur?.on&&rate(lead,now).lv>1,key=[Math.floor(now/6e4/5),live.kp&&live.at,!!live.cloud,live.oval?.t,lead.id,good].join(); if(key===nightKey)return; nightKey=key;
  const at=[...$('nightlist').querySelectorAll('button')].indexOf(document.activeElement);
  $('nightlist').replaceChildren(...bestNights(now,3,good?cur:null).map((n,i)=>{
    const [x,y]=n.places,r=n.now?rate(x.p,now):x.best,past=i===0&&n.key<Date.UTC(...(d=>[d.getFullYear(),d.getMonth(),d.getDate()])(new Date()))/DAY,mine=hm(x.from,x.p.tz)+wd(x.from,x.p.tz)!==hm(x.from,MY)+wd(x.from,MY);
    return el('li',{},el('h3',{textContent:n.now||x.on?'Now':past?'Next':`Night of ${n.label}`}),
      el('button',{className:'link',textContent:x.p.name,onclick:()=>{choose(x.p,r.t);$('hero').scrollIntoView()}}),el('small',{textContent:x.p.land}),
      el('p',{},verdict(r)),el('span',{className:'t',textContent:`${x.on?`Now until ${hm(x.to,x.p.tz)}`:span(x.from,x.to,x.p.tz)} there`}),
      ...(mine?[el('small',{textContent:`${x.on?hours(x):span(x.from,x.to,MY)}, your time`})]:[]),...(x.better?[el('small',{textContent:`Even better ${soonText(x.better)}, your time.`})]:[]),
      el('small',{textContent:`Cloud ${pct(r.cloud.v)}${r.cloud.live?'':' (typical)'}, ${kpWord(r.kp.v)} (Kp ${r.kp.v.toFixed(1)}${r.kp.live?'':', typical'}).${y?` ${n.now&&y.best.lv>x.best.lv?'Better later':'Next best'}: ${y.p.name}, ${CHANCE[y.best.lv].toLowerCase()}${n.now&&!y.on?` from ${hm(y.from,MY)} your time`:''}.`:''}`}));
  }));
  if(at>=0)$('nightlist').querySelectorAll('button')[at]?.focus({preventScroll:true});
}

let camKey='';
function cams(){
  if(!live.done)return; const now=Date.now(),key=[Math.floor(now/6e4/5),live.kp&&live.at,!!live.cloud,live.oval?.t].join(); if(key===camKey)return; camKey=key;
  $('cams').replaceChildren(...CAMS.map(c=>{
    const p=PLACES.find(q=>q.id===c.place),n=hoursAt(p,now);
    return el('li',{},el('a',{href:c.url,target:'_blank',rel:'noopener',textContent:c.title}),el('span',{className:'t',textContent:!n?'Too bright at this time of year':`${n.on?hours(n):span(n.from,n.to,MY)}. ${CHANCE[n.best.lv]} chance${n.better?`. Better: ${hours(n.better)}, ${CHANCE[n.better.best.lv].toLowerCase()}`:''}`}),el('small',{textContent:`${c.note} By ${c.by}.`}));
  }));
}

// For a town with no chance: the camera with the best dark sky right now, or the next one to get dark.
let camText=null,camLink=null;
function bestCam(){
  if(!camText)return; const now=Date.now(),list=CAMS.map(c=>{const p=PLACES.find(q=>q.id===c.place);return {c,p,r:rate(p,now),n:hoursAt(p,now)}});
  const on=list.filter(x=>x.r.dark>.4).sort((x,y)=>y.r.lv-x.r.lv||y.r.s-x.r.s)[0],x=on||list.filter(x=>x.n).sort((x,y)=>x.n.from-y.n.from)[0];
  camText.hidden=camLink.hidden=!live.done||!x; if(!live.done||!x)return;
  camText.textContent=!on?`You can still watch from home. None of the cameras here has a dark sky right now. ${x.p.name} is next, from ${hm(x.n.from,MY)} your time.`
    :`You can still watch from home. It is dark over ${x.p.name} right now, ${!x.r.cloud.live||!x.r.kp.live?'but live conditions can’t be reached, so check the picture for cloud':x.r.lv>1?`with a ${CHANCE[x.r.lv].toLowerCase()} chance of aurora`:'and though the chance is poor, it is the best of the cameras here'}.`;
  // The first camera with a good chance still to come, or a fair one if that beats now.
  const later=on&&list.flatMap(x=>[x.n,x.n?.better].filter(n=>n&&n.from>now&&n.best.cloud.live&&n.best.lv>Math.max(1,on.r.lv)).map(n=>({...x,n}))).sort((x,y)=>(y.n.best.lv>2)-(x.n.best.lv>2)||x.n.from-y.n.from)[0];
  if(later)camText.append(...(later.p===on.p?[' It gets better there']:[' Better: ',el('a',{href:later.c.url,target:'_blank',rel:'noopener',textContent:`the ${later.p.name} camera`})]),` ${soonText(later.n).replace(/ to .*/,'').replace(',',' from')} your time, with a ${CHANCE[later.n.best.lv].toLowerCase()} chance.`);
  camLink.textContent=on?`Watch the ${x.p.name} camera now`:`Open the ${x.p.name} camera`; camLink.href=x.c.url;
}

// The real picture from Kiruna. It loads only when the visitor is near it, and hides when it is old or the sky is too bright.
const KIRUNA={lat:67.84,lon:20.41,tz:'Europe/Stockholm'},FRESH=20*6e4;
let picNear=false,picAt=0,picTaken=0,picURL='';
function showKiruna(){
  const age=Date.now()-picTaken,ok=picTaken&&age<FRESH&&sunAt(picTaken,KIRUNA).alt<-6; $('kiruna').hidden=!ok;
  if(ok){const m=Math.max(0,Math.round(age/6e4));$('kirunaTime').textContent=`Taken at ${hm(picTaken,KIRUNA.tz)} there, ${m<1?'less than a minute':m===1?'1 minute':m+' minutes'} ago`}
}
async function kiruna(){
  if(picNear&&Date.now()-picAt>5*6e4&&sunAt(Date.now(),KIRUNA).alt<-6){
    picAt=Date.now();
    try{
      const r=await fetch('/api/kiruna',on),taken=+r.headers.get('X-Taken'); if(!r.ok||!taken)throw Error(r.status);
      const b=await r.blob(); if(off.signal.aborted)return;
      const old=picURL; picURL=URL.createObjectURL(b); $('kirunaPic').src=picURL; picTaken=taken; if(old)URL.revokeObjectURL(old);
    }catch{if(off.signal.aborted)return} // keep the last picture until it is too old
  }
  showKiruna();
}
const watch=new IntersectionObserver(e=>{picNear=e.at(-1).isIntersecting;if(picNear)kiruna()},{rootMargin:'800px'}); watch.observe($('home'));

// ---------- looking around ----------
const marks=WINDS.map((w,i)=>{const s=el('span',{textContent:w[0].toUpperCase()+w.slice(1),className:i%2?'':'main'});$('compass').firstElementChild.append(s);added.push(s);return s});
function moved(){
  sky.pitch=clamp(sky.pitch,-.3,1.5); sky.dirty=Math.max(sky.dirty,2);
  const W=$('compass').clientWidth,half=Math.atan(Math.tan(sky.fov*D2R/2)*$('sky').clientWidth/Math.max(1,$('sky').clientHeight));
  marks.forEach((s,i)=>{const d=mod(i*Math.PI/4-sky.yaw+Math.PI,2*Math.PI)-Math.PI,x=Math.tan(clamp(d,-1.5,1.5))/Math.tan(half)*W/2;s.style.visibility=Math.abs(d)<1.4&&Math.abs(x)<W/2+40?'visible':'hidden';s.style.transform=`translateX(calc(${x.toFixed(1)}px - 50%))`});
}
sky.onview=moved; addEventListener('resize',moved,on);
function nudge(k){ aimTo=null; touched=true; const s=sky.fov/66;
  if(k==='left'||k==='right'){const d=k==='left'?-1:1;if(calm.matches||sky.paused)sky.yaw+=d*.3*s;else sky.vYaw=d*1.1*s}
  if(k==='up')sky.pitch+=.16*s; if(k==='down')sky.pitch-=.16*s;
  if(k==='in')sky.fov=Math.max(24,sky.fov/1.2); if(k==='out')sky.fov=Math.min(96,sky.fov*1.2); moved(); }
document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>nudge(b.dataset.look));
$('sky').addEventListener('keydown',e=>{const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'in','=':'in','-':'out'}[e.key];if(k&&!e.ctrlKey&&!e.metaKey){e.preventDefault();nudge(k)}},on);
let grab=null;
$('sky').addEventListener('pointerdown',e=>{if(e.button||grab)return;grab={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),x0:e.clientX,y0:e.clientY,t0:performance.now()};sky.vYaw=0;aimTo=null;touched=true;$('sky').setPointerCapture(e.pointerId)},on);
$('sky').addEventListener('pointermove',e=>{if(grab?.id!==e.pointerId)return;const k=2*Math.tan(sky.fov*D2R/2)/$('sky').clientHeight,dx=e.clientX-grab.x,dy=e.clientY-grab.y,n=performance.now(),dt=Math.max(8,n-grab.t)/1000;
  sky.yaw-=dx*k; if(e.pointerType!=='touch')sky.pitch+=dy*k; grab.v=-dx*k/dt; Object.assign(grab,{x:e.clientX,y:e.clientY,t:n}); moved()},on);
for(const n of ['pointerup','pointercancel'])$('sky').addEventListener(n,e=>{if(grab?.id!==e.pointerId)return;if(n==='pointerup'&&Math.hypot(e.clientX-grab.x0,e.clientY-grab.y0)<10&&performance.now()-grab.t0<500)bare(false);if(n==='pointerup'&&!calm.matches&&!sky.paused&&performance.now()-grab.t<60)sky.vYaw=clamp(grab.v||0,-2.5,2.5);grab=null},on);

// ---------- buttons ----------
function setPause(v){sky.paused=v;sky.dirty=2;$('pause').textContent=v?'Play':'Pause';$('pause').setAttribute('aria-label',v?'Play the moving sky':'Pause the moving sky');$('pause').removeAttribute('aria-pressed')}
$('pause').onclick=()=>setPause(!sky.paused); setPause(calm.matches); calm.addEventListener?.('change',()=>setPause(calm.matches),on);
$('more').onclick=()=>{const v=$('dock').classList.toggle('open');$('more').setAttribute('aria-expanded',v);$('more').textContent=v?'Hide controls':'Time and view';moved()};
$('mode').onclick=()=>{S.good=!S.good;render()};
$('ask').onclick=e=>{e.preventDefault();$('town').scrollIntoView();$('q').focus({preventScroll:true})};
// Just the sky: everything else goes. A tap on the sky, Escape, Enter or Space brings it back.
let hinting=0;
function bare(v){
  if($('hero').classList.contains('bare')===v)return; $('hero').classList.toggle('bare',v); clearTimeout(hinting);
  $('hint').textContent=v?`${matchMedia('(pointer:coarse)').matches?'Tap':'Click'} the sky${matchMedia('(any-pointer:fine)').matches?' or press Escape':''} to bring the words back`:'';
  if(v){$('hero').scrollIntoView();$('sky').focus({preventScroll:true});hinting=setTimeout(()=>$('hint').textContent='',4000)}else $('only').focus({preventScroll:true});
}
$('only').onclick=()=>bare(true);
addEventListener('keydown',e=>{if($('hero').classList.contains('bare')&&(e.key==='Escape'||document.activeElement===$('sky')&&(e.key==='Enter'||e.key===' '))){e.preventDefault();bare(false)}},on);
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
  const p=PLACES[S.tour],a=Date.now(); let t=bestTime(p);
  if(!t){let lo=99;for(let i=0;i<48;i++){const s=sunAt(a+i*HOUR/2,p).alt;if(s<lo){lo=s;t=a+i*HOUR/2}}}
  Object.assign(S,{place:p,t,now:false,auto:false,jump:false}); render(); face(); say(`${p.name}. ${$('desc').textContent}`);
  if(!calm.matches)setTimeout(()=>{if(S.tour>=0&&!sky.paused&&!aimTo)sky.vYaw=.25},3500);
  tourTimer=setTimeout(tourStep,11000);
}
function stopTour(back){ if(S.tour<0)return; clearTimeout(tourTimer);S.tour=-1;$('tour').textContent='Tour all 12';$('tour').setAttribute('aria-pressed',false);
  if(back){S.now=S.auto=true;pick();render();face()} }
$('tour').onclick=()=>{if(S.tour>=0){stopTour(true);return}$('tour').textContent='Stop tour';$('tour').setAttribute('aria-pressed',true);S.tour=-1;tourStep()};
const voice=el('div',{className:'voice',role:'status',style:'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'});document.body.append(voice);added.push(voice);
const say=s=>voice.textContent=s;

// A postcard of the sky on screen, with the place, the date there and what the picture is.
let cardURL='',cardFile=null,cardText='',cardOf=null; // cardOf: the place, time and kind of sky on the postcard
async function postcard(){
  if(!sky.ok)return; const {p,t,bright}=cardOf,r=rate(p,t),real=conditions(r),L=look(p,t,kpAt(t).v,bright?null:real),near=Math.abs(t-Date.now())<HOUR;
  const tall=$('sky').clientHeight>$('sky').clientWidth,W=tall?1080:1500,H=tall?1060:860,foot=tall?350:236,m=60;
  const c=el('canvas',{width:W,height:H+foot}),x=c.getContext('2d'),face=getComputedStyle(document.body).fontFamily,write=(s,px,X,Y,weight=400,side='left')=>{x.font=`${weight} ${px}px ${face}`;x.textAlign=side;x.fillStyle='#eaf3f1';x.fillText(s,X,Y)};
  x.fillStyle='#050d12'; x.fillRect(0,0,W,H+foot); const keep=sky.now; sky.now=L.scene; sky.photo(x,W,H); sky.now=keep;
  const when=`${fmt(t,p.tz,{day:'numeric',month:'long',year:'numeric'})}, ${hm(t,p.tz)} there`,note=!r.dark?'A drawing of the sky at this hour, not a photo':bright||!real?'A drawing of a good, clear night, not a photo':`Drawn from ${near?'live data':'the forecast'}, not a photo`;
  write(p.name,76,m,H+88,600);
  if(tall){write(p.land,42,m,H+148);write(when,42,m,H+202);write(note,37,m,H+262);write(location.host,37,m,H+312)}
  else{write(location.host,32,W-m,H+84,400,'right');write(`${p.land}. ${when}`,36,m,H+144);write(note,34,m,H+196)}
  const b=await new Promise(k=>c.toBlob(k,'image/jpeg',.92)); if(!b||off.signal.aborted)return;
  if(cardURL)URL.revokeObjectURL(cardURL); cardURL=URL.createObjectURL(b); cardFile=new File([b],`${p.id}-${new Date(t).toISOString().slice(0,10)}.jpg`,{type:'image/jpeg'}); cardText=`The sky over ${p.name}, drawn by ${location.origin}`;
  $('cardPic').src=cardURL; $('cardPic').width=W; $('cardPic').height=H+foot; $('cardPic').alt=`A postcard of the sky over ${p.name}, ${when}. ${note}.`;
  $('cardSave').href=cardURL; $('cardSave').download=cardFile.name; $('cardShare').hidden=!navigator.canShare?.({files:[cardFile]}); $('cardShare').textContent='Share';
  $('cardSky').hidden=!real||!r.dark; $('cardSky').textContent=bright?(near?'Use the sky as it is now':'Use the forecast sky'):'Use the bright sky';
  if(!$('card').open)$('card').showModal();
}
$('cardShare').onclick=async()=>{try{await navigator.share({files:[cardFile],text:cardText})}catch(e){if(e.name!=='AbortError')$('cardShare').textContent='Sharing didn’t work. Save it instead'}};
$('cardSky').onclick=()=>{cardOf.bright=!cardOf.bright;postcard()};
$('cardClose').onclick=()=>$('card').close(); $('card').onclick=e=>{if(e.target===$('card'))$('card').close()};

// A link to this sky: #tromso-2026-12-29-2115 (UTC)
if(!framed){
  const b=el('button',{className:'link',textContent:'Copy a link to this sky',style:'min-height:44px;font-size:14px'});
  b.onclick=async()=>{const i=new Date(S.t).toISOString(),u=location.href.split('#')[0]+`#${S.place.id}-${i.slice(0,10)}-${i.slice(11,13)}${i.slice(14,16)}`;
    try{await navigator.clipboard.writeText(u);b.textContent='Link copied'}catch{history.replaceState(null,'',u);b.textContent='The address bar now links to this sky'}setTimeout(()=>b.textContent='Copy a link to this sky',2500)};
  const links=el('div',{className:'links'},...(sky.ok?[el('button',{className:'link',textContent:'Make a postcard',style:b.style.cssText,onclick:()=>{cardOf={p:S.place,t:S.t,bright:!realSky(rate(S.place,S.t))};postcard()}})]:[]),b);
  $('retry').after(links);added.push(links);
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
addEventListener('hashchange',()=>{if(location.hash.startsWith('#town-')){readTown();return}readHash();render()},on);

// ---------- town search ----------
const files=new Map(),file=n=>{if(!files.has(n))files.set(n,getJSON('/places/'+n,20000).catch(e=>{files.delete(n);throw e}));return files.get(n)};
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
    try{const j=await getJSON('/api/search?q='+encodeURIComponent(head.trim()),17000);
      for(const r of j)out.push({...r,exact:norm(r.name)===q});tidy()}catch{if(broke)throw Error('offline')}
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
// A town the visitor asked to keep. It stays in this browser: {name,lat,lon,tz,...}.
const KEY='town',same=(a,b)=>!!a&&!!b&&a.name===b.name&&Math.abs(a.lat-b.lat)<.01&&Math.abs(a.lon-b.lon)<.01;
let kept=null,mineCloud=null;
try{const m=JSON.parse(localStorage.getItem(KEY)); if(m&&typeof m.name==='string'&&typeof m.tz==='string'&&Math.abs(m.lat)<=90&&Math.abs(m.lon)<=180)kept=m}catch{}
function keep(p){
  if(p){const r=v=>p.point?+v.toFixed(2):v,m={name:p.name,admin:p.admin,cc:p.cc,near:p.near,lat:r(p.lat),lon:r(p.lon),tz:p.tz,rough:p.rough,point:p.point};
    try{localStorage.setItem(KEY,JSON.stringify(m))}catch{return false} kept=m}
  else{try{localStorage.removeItem(KEY)}catch{} kept=null}
  mineCloud=null; mineLine(); if(kept)loadMine(); return true;
}
const clouds=new Map(); // one request for each 0.1 degree, reused for 20 minutes
function cloudFor(p){
  const k=`${p.lat.toFixed(1)}&lon=${p.lon.toFixed(1)}`,c=clouds.get(k); if(c&&Date.now()-c.at<20*6e4)return c.w;
  const w=getJSON('/api/cloud?lat='+k,17000); w.catch(()=>clouds.delete(k)); clouds.set(k,{at:Date.now(),w}); return w;
}
async function loadMine(){
  const m=kept; if(!m)return; const w=await cloudFor(m).catch(()=>null); if(off.signal.aborted||m!==kept)return;
  mineCloud=w?.cloud||null; if(w?.tz&&m.rough){m.tz=w.tz;m.rough=false} mineLine(true);
}
let mineShown=false;
function mineLine(ready){
  const a=$('mytown'); if(ready)mineShown=true; if(!kept||!live.done||!mineShown){a.hidden=true;return}
  const A=assess(kept,null),n=!A.never&&nights(kept,A,live.kp&&kpAt,mineCloud,Date.now(),1)[0];
  a.textContent=A.never?`${kept.name}: too far from the ${A.lights}.`:`${kept.name} ${n.label.toLowerCase()}: ${n.head}`; a.hidden=false;
}

let checkSeq=0,lastTown=null,lastQuiet=false;
async function check(p,quiet=false){ // quiet: shown on opening the page, so a screen reader doesn't read it all out
  $('answer').setAttribute('aria-live',quiet?'off':'polite'); lastQuiet=quiet;
  const id=++checkSeq,start=Date.now(); lastTown=p; answer(p,null,null,null,start);
  const [c,g,w]=await Promise.allSettled([file('cities.json'),file('pages.json'),cloudFor(p)]);
  if(id!==checkSeq)return; let cloud=null;
  if(w.status==='fulfilled'){cloud=w.value.cloud;if(p.rough&&w.value.tz){p.tz=w.value.tz;p.rough=false}}
  answer(p,c.status==='fulfilled'?c.value:null,g.status==='fulfilled'?g.value:null,cloud,start);
}
function answer(p,cities,pages,cloud,start){
  const A=assess(p,cities),week=A.never?[]:nights(p,A,live.kp&&kpAt,cloud,start),{never,months,good}=A,mx=Math.max(...months),nd=nextDark(p,start);
  const say=A.say,path=pages?.find(x=>Math.abs(x[0]-p.lat)<.002&&Math.abs(x[1]-p.lon)<.002)?.[2];
  const box=$('answer'),fact=(k,v,s)=>el('div',{},el('dt',{textContent:k}),el('dd',{},v,...(s?[el('small',{textContent:s})]:[])));
  const facts=el('dl',{className:'facts'});
  const dark=darkText(nd,p,start),mine=nd&&dark.plain&&hm(nd.to,p.tz)!==hm(nd.to,MY)?`. Your time: ${span(nd.from,nd.to,MY)}`:'';
  const rows=[...A.facts]; rows.splice(never?0:2,0,['Next dark hours',dark.v,dark.s+mine]); rows.forEach(f=>facts.append(fact(...f)));
  const m=never?'':el('div',{className:'months'},el('h4',{textContent:'How good each month is'}),el('ol',{},...months.map((v,i)=>{const bar=el('i',{style:`height:${mx?Math.round(v/mx*100):0}%`});const li=el('li',{className:good.includes(i)?'top':'',title:`${MONTHS[i]}: ${mx?Math.round(v/mx*100):0}% of the best month`},el('div',{},bar),MONTHS[i].slice(0,innerWidth<600?1:3));li.setAttribute('aria-label',li.title);return li})));
  const go=el('button',{textContent:`See the sky over ${A.hop.q.name}`,onclick:()=>{choose(A.hop.q,bestTime(A.hop.q));$('hero').scrollIntoView()}});
  const share=el('button',{textContent:p.name==='Your location'?'Copy a link to this answer (shares your area)':'Copy a link to this answer'}),label=share.textContent;
  share.onclick=async()=>{const u=path?`${location.origin}/aurora/${path}`:location.href.split('#')[0]+townHash(p);try{await navigator.clipboard.writeText(u);share.textContent='Link copied'}catch{history.replaceState(null,'',u);share.textContent='The address bar now links to this answer'}setTimeout(()=>share.textContent=label,2500)};
  const keepText=()=>same(p,kept)?(p.name==='Your location'?'Forget my area':'Forget this town'):p.name==='Your location'?'Remember my area':'Remember this town';
  const save=el('button',{textContent:keepText(),onclick:()=>{const had=same(p,kept),ok=keep(had?null:p);save.textContent=keepText();
    msg(!ok?'This browser didn’t let the page save it.':had?`${p.name} is no longer saved.`:`${p.name} is saved in this browser only. The page will open with its answer.`)}});
  const list=live.done&&week.some(n=>n.dark)?[el('ul',{className:'week'},...week.map(n=>el('li',{},el('span',{textContent:n.label}),el('b',{textContent:n.head}),...(n.more?[el('small',{textContent:n.more})]:[]))))]:[];
  const no=never||A.rare||live.done&&week.length>0&&week.every(n=>n.dark&&n.k!=null&&!n.score); // nothing to see from here in the next nights
  camText=no?el('p',{hidden:true}):null; camLink=no?el('a',{className:'btn main',target:'_blank',rel:'noopener',hidden:true}):null; bestCam();
  box.replaceChildren(el('p',{className:'sub',style:'margin:0 0 6px',textContent:[p.name,p.near?`near ${p.near}`:p.cc?area(p):''].filter(Boolean).join(', ')}),el('h3',{textContent:A.head}),el('div',{className:'two'},el('div',{className:'say'},...say.map(s=>el('p',{textContent:s})),...list,...(no?[camText]:[]),el('div',{className:'acts'},...(no?[camLink]:[]),save,...(path?[el('a',{className:'btn',href:'/aurora/'+path,textContent:`Full page for ${p.name}`})]:[]),go,...(framed?[]:[share]))),facts,m));
}

// ---------- start ----------
boot(); readTown(); if(kept&&!location.hash.startsWith('#town-'))check({...kept},true); if(!sky.ok){const n=el('p',{className:'fine',textContent:'This browser can’t draw the moving sky, but everything else works.'});$('kind').after(n);added.push(n)}
loadLive();
const tick=setInterval(()=>{if(document.hidden)return;kiruna();bestCam();if(S.now&&S.auto){pick();render()}else{cams();status()}},60000);
const stale=()=>{if(!document.hidden&&Date.now()-live.at>10*6e4)loadLive()},reload=setInterval(stale,10*60000);
document.addEventListener('visibilitychange',stale,on); $('retry').onclick=loadLive;
return ()=>{off.abort();watch.disconnect();if(picURL)URL.revokeObjectURL(picURL);if(cardURL)URL.revokeObjectURL(cardURL);if($('card').open)$('card').close();sky.stop();clearInterval(tick);clearInterval(reload);clearTimeout(tourTimer);clearTimeout(hinting);$('hero').classList.remove('bare');clearTimeout(wait);checkSeq++;seq++;S.tour=-1;audio?.c.close();added.forEach(n=>n.remove())};
}
