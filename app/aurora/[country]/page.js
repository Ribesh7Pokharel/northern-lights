import {notFound} from 'next/navigation';
import {COUNTRIES} from '../../../lib/towns.js';
import {need} from '../../../lib/town.js';
import {magLat} from '../../../lib/astro.js';
import {inLand} from '../../../lib/text.js';
import {Top,Bottom} from '../../frame.js';

export const dynamicParams=false;
export const generateStaticParams=()=>COUNTRIES.map(c=>({country:c.slug}));
const find=async params=>{const {country}=await params;return COUNTRIES.find(c=>c.slug===country)};
const lights=c=>magLat(c.list[0].lat,c.list[0].lon)<0?'southern lights':'northern lights';

export async function generateMetadata({params}){
  const c=await find(params); if(!c)return {}; const l=lights(c);
  return {title:`Where to see the ${l} in ${inLand(c.list[0].cc)}`,description:`${c.list.length} ${c.list.length===1?'town':'towns'} in ${inLand(c.list[0].cc)}, with how active the ${l} must be to show there, which way to look and the best months.`,alternates:{canonical:`/aurora/${c.slug}`}};
}
export default async function Country({params}){
  const c=await find(params); if(!c)notFound();
  const regions=[...Map.groupBy(c.list,t=>t.path.split('/')[1])].map(([slug,list])=>({slug,name:list[0].admin||c.name,list:list.map(t=>({...t,k:need(t).kpLow})).sort((a,b)=>a.k-b.k||b.pop-a.pop)})).sort((a,b)=>a.name.localeCompare(b.name));
  const best=[...regions.flatMap(r=>r.list)].sort((a,b)=>a.k-b.k||b.pop-a.pop)[0];
  return <div className="listpage"><Top /><main>
    <p className="crumbs"><a href="/aurora">All towns</a> / {c.name}</p>
    <h1>Where to see the {lights(c)} in {inLand(c.list[0].cc)}</h1>
    <p className="sub">The number is the Kp each town needs, as an estimate. Lower is better. {c.list.length>1&&`${best.name} is one of the easiest${best.k?`, at about Kp ${best.k}`:', where any activity can be enough'}.`}</p>
    {regions.map(r=><section key={r.slug} id={r.slug}><h2>{r.name}</h2><ul className="towns">{r.list.map(t=><li key={t.path}><a href={`/aurora/${t.path}`}>{t.name}</a><small>{t.k?`Kp ${t.k}`:'Any Kp'}</small></li>)}</ul></section>)}
  </main><Bottom /></div>;
}
