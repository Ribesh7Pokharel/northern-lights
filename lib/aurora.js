import {PLACES,CLOUD} from './data.js';
import {HOUR,DAY,clamp,mod,magLat,sunAt,moonAt,moonPhase,fromMagMidnight} from './astro.js';
import {noonBefore,day} from './when.js';

// Everything that decides where and when to watch. No browser code, so the server can use it too.
export const pct=x=>Math.round(x*100)+'%';
export const season=(t,lat)=>{const d=(t-Date.UTC(new Date(t).getUTCFullYear(),0,1))/DAY+(lat<0?182.6:0);return mod(d,365.25)}; // as if in the north
export const equinox=d=>Math.exp(-(((d-79)/30)**2))+Math.exp(-(((d-265)/30)**2));

export const EDGE=kp=>66-2*kp;                       // NOAA's rule of thumb
export const darkness=alt=>clamp((-8-alt)/7);        // 0 while twilight still hides the aurora, 1 with the sun 15 degrees down
export const LEVELS=[.03,.12,.25];                   // poor | fair | good | very good
export const NOAA_CAP=[[5,1],[15,2],[30,3]];       // NOAA's live chance within view below 5, 15, 30%: at most poor, fair, good
export const CHANCE=['Too bright','Poor','Fair','Good','Very good'];

// The rating in plain words. It only names the weather when there is a real forecast for it.
export function verdict(r){
  if(!r.dark)return 'Not at this hour. The sky is too bright.';
  const c=r.cloud.v,k=r.kp.v,name=CHANCE[r.lv];
  if(!r.cloud.live&&!r.kp.live)return `Usually a ${name.toLowerCase()} chance, going by typical cloud and activity.`;
  const why=[r.dark>.5?'dark':'not fully dark'];
  if(r.cloud.live)why.push(c<.25?'clear':c<.6?'some cloud':c<.9?'mostly cloudy':'overcast');
  if(r.glow>.5)why.push('moonlit');
  if(r.far)why.push('but the aurora is probably too far away'); else if(r.seen!=null&&r.seen<15)why.push(r.seen<5?'but almost no aurora right now':'but only weak aurora right now'); else if(r.kp.live)why.push(k<2.5?'quiet activity':k<4?'moderate activity':k<5?'high activity':'a geomagnetic storm');
  return `${name} chance: ${why.join(', ')}.${!r.cloud.live?' Cloud is not forecast yet.':!r.kp.live?' Aurora activity is not forecast yet.':''}`;
}

// How the sky should look for a rating, or null when there is no real forecast to draw from.
// strength: 0 no aurora, 1 a bright display. cloud: 0 clear, 1 overcast.
export function conditions(r){
  if(!r.cloud.live||!r.kp.live)return null;
  const strength=!r.dark?0:r.seen!=null?clamp(r.seen/45):clamp(r.pos*(.25+.12*r.kp.v));
  return {strength,cloud:r.cloud.v};
}

// Scores built on the current feeds. `live` may be filled in later: it is read at every call.
// live = {kp: [{t,kp}] or null, cloud: [{t0,v}] per place or null, oval: {t,v,near: one number per place} or null}
export function forecast(live){
  function kpAt(t){
    if(live.kp){const k=live.kp; if(t>=k[0].t&&t<k[k.length-1].t+3*HOUR){let v=k[0].kp;for(const r of k)if(r.t<=t)v=r.kp;return {v,live:true}}}
    return {v:2+.5*equinox(season(t,1)),live:false};
  }
  function cloudAt(p,t){
    const i=PLACES.indexOf(p), s=live.cloud?.[i];
    if(s){const v=s.v[Math.floor((t-s.t0)/HOUR)];if(v!=null)return {v:v/100,live:true}}
    return {v:CLOUD[i][new Date(t).getUTCMonth()]/100,live:false};
  }

  function rate(p,t){
    const sun=sunAt(t,p).alt, dark=darkness(sun); 
    const kp=kpAt(t), cloud=cloudAt(p,t);
    if(!dark)return {p,t,s:0,lv:0,sun,dark,kp,cloud};
    const ml=p.ml??=Math.abs(magLat(p.lat,p.lon)), d=ml-EDGE(kp.v), wide=5+.6*kp.v;
    let seen=null,pos=d<0?Math.exp(-((d/4)**2)):d>wide?Math.exp(-(((d-wide)/5)**2)):1; pos=Math.max(.03,pos);
    let far=pos<.35; // the aurora is usually out of sight from here at this activity
    if(live.oval&&Math.abs(t-live.oval.t)<HOUR){const o=live.oval.near[PLACES.indexOf(p)];if(o!=null){seen=o;pos=pos*.5+.5*clamp(o/30);if(o>=15)far=false}}
    const mid=.3+.7*Math.exp(-((fromMagMidnight(t,p)/4)**2)), m=moonAt(t,p), ph=moonPhase(t), glow=m.alt>0?ph.lit*Math.min(1,.4+m.alt/40):0;
    const s=pos*(1-.85*cloud.v)*dark*mid*(1-.3*glow);
    let lv=s<LEVELS[0]?1:s<LEVELS[1]?2:s<LEVELS[2]?3:4;
    if(cloud.live)lv=Math.min(lv,cloud.v>=.9?1:cloud.v>=.7?2:4); // a forecast of thick cloud rules out a good night
    if(dark<.5)lv=Math.min(lv,2);
    if(far)lv=Math.min(lv,2);
    if(seen!=null)lv=Math.min(lv,NOAA_CAP.find(c=>seen<c[0])?.[1]??4);
    return {p,t,s,lv,seen,far,pos,sun,dark,kp,cloud,glow,moon:m,ph};
  }
  const rank=t=>PLACES.map(p=>rate(p,t)).sort((a,b)=>b.lv-a.lv||b.s-a.s);
  function bestHours(p,from,to){
    const a=[];for(let t=from;t<=to;t+=HOUR/2)a.push(rate(p,t));
    let k=0;a.forEach((r,i)=>{if(r.s>a[k].s)k=i}); if(a[k].s<=0)return null;
    let i=k,j=k;const ok=r=>r.dark>.4*a[k].dark&&r.s>=.55*a[k].s;
    while(i>0&&ok(a[i-1]))i--; while(j<a.length-1&&ok(a[j+1]))j++;
    return {from:a[i].t,to:a[j].t+(i===j?HOUR/2:0),peak:a[k]};
  }
  // The best places on each of the next nights, best first. A night belongs to the date it starts on at the place itself,
  // and a place drops out of a night once its best hours are over.
  function bestNights(now,count=3){
    const a=Math.floor(now/(HOUR/2))*(HOUR/2),by=new Map();
    for(const p of PLACES){
      const noon=noonBefore(now,p.tz);
      for(let i=0;i<=count;i++){
        const from=noon+i*DAY,whole=bestHours(p,from,from+DAY); if(!whole||whole.to<=now)continue;
        const h=from<a?bestHours(p,a,from+DAY):whole; if(!h)continue;
        const key=Math.round((from+HOUR*3+(p.lon/15)*HOUR)/DAY-.5); // the date there, as a day number
        if(!by.has(key))by.set(key,{key,label:day(from+3*HOUR,p.tz),places:[]}); by.get(key).places.push({p,...h});
      }
    }
    const nights=[...by.values()].sort((x,y)=>x.key-y.key).slice(0,count);
    for(const n of nights)n.places.sort((x,y)=>y.peak.lv-x.peak.lv||y.peak.s-x.peak.s);
    return nights;
  }
  return {kpAt,cloudAt,rate,rank,bestHours,bestNights};
}

export const isDark=(p,t)=>sunAt(t,p).alt<-12;
// The minute it turns dark or light at p, somewhere between a and b.
export function edge(p,a,b){
  const was=isDark(p,a); while(b-a>100){const m=(a+b)/2;if(isDark(p,m)===was)a=m;else b=m}
  return Math.round(b/6e4)*6e4;
}
export function nextDark(p,start){
  const st=HOUR/6,lim=start+200*DAY; let t=start,last=start;
  while(t<lim&&!isDark(p,t)){last=t;t+=t<start+2*DAY?st:HOUR/2} if(t>=lim)return null;
  let e=t; while(e<t+3*DAY&&isDark(p,e))e+=st;
  const allday=e-t>=3*DAY-st;
  return {from:t>start?edge(p,last,t):t,to:allday?e:edge(p,e-st,e),now:t<=start+6e4,allday};
}
export function monthScores(p){
  const y=new Date().getFullYear(); return Array.from({length:12},(_,m)=>{const a=Date.UTC(y,m,15);let h=0;for(let i=0;i<48;i++){const t=a+i*HOUR/2;if(sunAt(t,p).alt<-12)h+=.5*Math.exp(-((fromMagMidnight(t,p)/5)**2))}return h*(1+.3*equinox(season(a,1)))});
}
// Hours with the sun more than 12 degrees down, in the middle of each month.
export function darkHours(p){
  const y=new Date().getUTCFullYear(); return Array.from({length:12},(_,m)=>{let h=0;for(let i=0;i<96;i++)if(sunAt(Date.UTC(y,m,15)+i*HOUR/4,p).alt<-12)h+=.25;return h});
}

// NOAA space weather scales: days per 11-year solar cycle at or above each level
export const STORM={5:'about 900 days',6:'about 360 days',7:'about 130 days',8:'about 60 days',9:'about 4 days'};
