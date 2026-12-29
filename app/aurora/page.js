import {COUNTRIES,TOWNS} from '../../lib/towns.js';
import {need} from '../../lib/town.js';
import {Top,Bottom} from '../frame.js';

export const metadata={title:'Aurora chances town by town',description:'Can you see the northern or southern lights from your town? Browse towns by country for the Kp needed, the direction to look and the best months.',alternates:{canonical:'/aurora'}};
export default function All(){
  return <div className="listpage"><Top /><main>
    <h1>Can you see the aurora from your town?</h1>
    <p className="sub">{TOWNS.length.toLocaleString('en-GB')} towns where it is realistically possible. If yours isn’t here, <a href="/#town">search for it</a>. The search covers the whole world.</p>
    <section><ul className="towns wide">{COUNTRIES.map(c=>{const k=Math.min(...c.list.map(t=>need(t).kpLow));return <li key={c.slug}><a href={`/aurora/${c.slug}`}>{c.name}</a><small>{c.list.length} {c.list.length===1?'town':'towns'}, {k?`from Kp ${k}`:'any Kp in places'}</small></li>})}</ul></section>
  </main><Bottom /></div>;
}
