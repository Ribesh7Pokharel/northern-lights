import {notFound} from 'next/navigation';
import cities from '../../../../../public/places/cities.json';
import {TOWNS,findTown,around} from '../../../../../lib/towns.js';
import {MONTHS,assess,need} from '../../../../../lib/town.js';
import {darkHours} from '../../../../../lib/aurora.js';
import {land,round} from '../../../../../lib/text.js';
import {Top,Bottom} from '../../../../frame.js';
import TownSky from './town-sky.js';
import Tonight from './tonight.js';

export const dynamicParams=false; // only the towns in lib/towns.json have a page
export const generateStaticParams=()=>TOWNS.map(t=>{const [country,region,town]=t.path.split('/');return {country,region,town}});

const cap=s=>s[0].toUpperCase()+s.slice(1);
const kpText=t=>{const k=need(t).kpLow;return k?`Kp ${k}`:'Any Kp'};

export async function generateMetadata({params}){
  const p=findTown(await params); if(!p)return {};
  const A=assess(p,null),where=p.admin&&p.admin!==p.name?`${p.name}, ${p.admin}`:p.name;
  return {
    title:`${cap(A.lights)} in ${where}: can you see them?`,
    description:`${A.head} From ${p.name}, look ${A.side} at ${A.kpLow?`about Kp ${A.kpLow} or more`:'any activity level'}. See the best months, dark hours, city lights and tonight’s forecast.`,
    alternates:{canonical:`/aurora/${p.path}`}
  };
}

export default async function TownPage({params}){
  const p=findTown(await params); if(!p)notFound();
  const A=assess(p,cities),{near,better}=around(p),hours=darkHours(p),mx=Math.max(...A.months),[country]=p.path.split('/'),kp=Math.max(2,A.kpLow);
  return <div className="townpage">
    <section className="townhero">
      <TownSky place={{name:p.name,lat:p.lat,lon:p.lon,tz:p.tz}} kp={kp} />
      <Top />
      <div className="title">
        <h1>Can you see the {A.lights} from {p.name}?</h1>
        <p className="reply">{A.head}</p>
      </div>
      <p className="caption">A drawing of what Kp {kp} could look like from here on a dark, clear night. It is not a forecast.</p>
    </section>
    <main>
      <p className="crumbs"><a href="/aurora">All towns</a> / <a href={`/aurora/${country}`}>{land(p.cc)}</a> / {p.admin&&<><a href={`/aurora/${country}#${p.path.split('/')[1]}`}>{p.admin}</a> / </>}{p.name}</p>
      <Tonight place={{name:p.name,lat:p.lat,lon:p.lon,tz:p.tz}} need={{low:A.low,high:A.high,kpLow:A.kpLow,side:A.side}} />
      <section>
        <h2>What it takes in {p.name}</h2>
        <div className="two">
          <div className="say">{A.say.map(s=><p key={s}>{s}</p>)}
            {better&&<p>The nearest town that needs less is <a href={`/aurora/${better.t.path}`}>{better.t.name}</a>, {round(better.d)} km away: {kpText(better.t)==='Any Kp'?'any activity can be enough there':`about ${kpText(better.t)}`}.</p>}
          </div>
          <dl className="facts">{A.facts.map(([k,v,s])=><div key={k}><dt>{k}</dt><dd>{v}<small>{s}</small></dd></div>)}</dl>
        </div>
      </section>
      <section className="months">
        <h2>The best months</h2>
        <p className="sub">Taller bars are better. They combine dark hours around the best time of night with the lift in activity near March and September. Below each month is how long it is properly dark in mid-month.</p>
        <ol>{A.months.map((v,i)=>{const h=Math.round(hours[i]);return <li key={i} className={A.good.includes(i)?'top':''}>
          <div><i style={{height:`${mx?Math.round(v/mx*100):0}%`}} /></div><abbr title={MONTHS[i]}>{MONTHS[i].slice(0,3)}</abbr><small>{h?`${h} h`:'none'}</small></li>})}</ol>
      </section>
      <section>
        <h2>Towns nearby</h2>
        <ul className="towns">{near.map(({t,d})=><li key={t.path}><a href={`/aurora/${t.path}`}>{t.name}</a><small>{round(d)} km, {kpText(t)}</small></li>)}</ul>
        <div className="acts"><a className="btn main" href="/#town">Check another town</a><a className="btn" href="/">See the best place right now</a></div>
      </section>
    </main>
    <Bottom />
  </div>;
}
