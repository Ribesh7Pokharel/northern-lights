import {PLACES} from './data.js';
import {mod} from './astro.js';

// Outside data, fetched by the server and shared by every visitor. `keep` is how long, in seconds, an answer is reused.
export async function getFeed(url,keep){
  const get=ms=>fetch(url,{signal:AbortSignal.timeout(ms),next:{revalidate:keep}});
  const r=await get(8000).catch(()=>get(8000)); // one more try after a dropped connection
  if(!r.ok)throw Error(`${new URL(url).hostname} answered ${r.status}`);
  return r.json();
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
export const kpFeed=async()=>readKp(await getFeed('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json',1200));
export async function cloudFeed(){
  const c=readCloud(await getFeed(`https://api.open-meteo.com/v1/forecast?latitude=${col('lat')}&longitude=${col('lon')}&hourly=cloud_cover&past_days=1&forecast_days=7&timezone=GMT`,2400));
  if(c.length!==PLACES.length)throw Error('cloud count'); return c;
}
export async function ovalFeed(){ // NOAA's chance of aurora overhead, for the 12 places only
  const j=await getFeed('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',600);
  const g=new Map(j.coordinates.map(c=>[c[0]+','+c[1],c[2]]));
  return {t:utc(j['Forecast Time']),v:PLACES.map(p=>g.get(Math.round(mod(p.lon,360))%360+','+Math.round(p.lat))??null)};
}
