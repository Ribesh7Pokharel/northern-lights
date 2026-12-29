import towns from './towns.json';
import {distKm} from './astro.js';
import {land} from './text.js';
import {need} from './town.js';

// The towns with their own page, chosen by tools/build-towns.js. Server only.
export const TOWNS=towns;
const byPath=new Map(towns.map(t=>[t.path,t]));
export const findTown=({country,region,town})=>byPath.get([country,region,town].join('/'));
export const COUNTRIES=[...Map.groupBy(towns,t=>t.path.split('/')[0])].map(([slug,list])=>({slug,name:land(list[0].cc),list})).sort((a,b)=>a.name.localeCompare(b.name));
export function around(p){
  const all=towns.filter(t=>t!==p).map(t=>({t,d:distKm(p,t)})).sort((a,b)=>a.d-b.d),mine=need(p).kpLow;
  return {near:all.slice(0,6),better:mine>0?all.find(x=>need(x.t).kpLow<mine):null};
}
