import {SITE} from '../lib/site.js';
import {TOWNS,COUNTRIES} from '../lib/towns.js';

export default function sitemap(){return ['','/aurora',...COUNTRIES.map(c=>'/aurora/'+c.slug),...TOWNS.map(t=>'/aurora/'+t.path)].map(u=>({url:SITE+u}))}
