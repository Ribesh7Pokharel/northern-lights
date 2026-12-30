import {PLACES} from './data.js';
import {mod} from './astro.js';

// Outside data, fetched by the server and shared by every visitor. `keep` is how long, in seconds, an answer is reused.
// `note`, if given, is told when the answer was fetched.
export async function getFeed(url,keep,note){
  const get=(o={next:{revalidate:keep}})=>fetch(url,{signal:AbortSignal.timeout(8000),...o});
  let r=await get().catch(()=>get()); // one more try after a dropped connection
  // After a quiet spell Next.js hands out the old copy once while it fetches a new one. That can be hours old, so ask again.
  if(Date.now()-Date.parse(r.headers.get('date'))>2*keep*1000)r=await get({cache:'no-store'}).catch(()=>r);
  if(!r.ok)throw Error(`${new URL(url).hostname} answered ${r.status}`);
  const j=await r.json(); note?.(Date.parse(r.headers.get('date'))||Date.now()); return j;
}
export const utc=s=>Date.parse(/Z|[+-]\d\d:\d\d$/.test(s)?s:s.replace(' ','T')+'Z');
export function readKp(j){ // NOAA has used both a list of objects and a list of rows
  const rows=Array.isArray(j[0])?j.slice(1).map(r=>({t:utc(r[0]),kp:+r[1]})):j.map(r=>({t:utc(r.time_tag),kp:+r.kp}));
  const ok=rows.filter(r=>isFinite(r.t)&&r.kp>=0&&r.kp<=9); if(!ok.length)throw Error('no Kp'); return ok;
}
export function readCloud(j){
  const a=(Array.isArray(j)?j:[j]).map(p=>({t0:utc(p.hourly.time[0]),v:p.hourly.cloud_cover}));
  if(a.some(p=>!isFinite(p.t0)||!Array.isArray(p.v)||!p.v.length))throw Error('no cloud'); return a;
}

const col=k=>PLACES.map(p=>p[k]).join(',');
export const kpFeed=async note=>readKp(await getFeed('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json',1200,note));
export async function cloudFeed(note){
  const c=readCloud(await getFeed(`https://api.open-meteo.com/v1/forecast?latitude=${col('lat')}&longitude=${col('lon')}&hourly=cloud_cover&past_days=1&forecast_days=7&timezone=GMT`,2400,note));
  if(c.length!==PLACES.length)throw Error('cloud count'); return c;
}
// NOAA's chance of aurora for the 12 places only. v: directly overhead. near: the best of overhead and the sky towards
// the pole, counting less the further away it is, because aurora 9 degrees of latitude away only just clears the horizon.
export async function ovalFeed(note){
  const j=await getFeed('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',600,note);
  const g=new Map(j.coordinates.map(c=>[c[0]+','+c[1],c[2]]));
  const at=(p,d)=>g.get(Math.round(mod(p.lon,360))%360+','+(Math.round(p.lat)+(p.lat<0?-d:d)))??null;
  const near=p=>at(p,0)==null?null:Math.max(...Array.from({length:9},(_,d)=>(at(p,d)??0)*(1-d/9)));
  return {t:utc(j['Forecast Time']),v:PLACES.map(p=>at(p,0)),near:PLACES.map(near)};
}
