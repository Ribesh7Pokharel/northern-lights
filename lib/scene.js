import {DAY,D2R,sin,cos,mod,clamp,magLat,polewardAz,sunAt,moonAt,moonPhase} from './astro.js';
import {season,equinox,EDGE} from './aurora.js';
import {fmt} from './when.js';

// Turns a place, a time and a level of activity into numbers for the shader in sky.js.
export const vec=o=>[cos(o.alt)*sin(o.az),sin(o.alt),cos(o.alt)*cos(o.az)];
export function rng(seed){let x=seed>>>0;return()=>{x=(x+0x6D2B79F5)>>>0;let r=Math.imul(x^x>>>15,1|x);r=r+Math.imul(r^r>>>7,61|r)^r;return((r^r>>>14)>>>0)/4294967296}}
// What to draw over place p at time t when activity is kp. Without `real` it is a good, clear night;
// `real` comes from conditions() in aurora.js and sets how bright the aurora is and how much cloud there is.
// The shader lifts dim light a lot, so the power below keeps a weak aurora looking weak.
export function look(p,t,kp,real){
  const d=season(t,p.lat), w=Math.max(0,Math.cos((d+10)/365.25*2*Math.PI))**1.3, su=Math.max(0,-Math.cos((d+10)/365.25*2*Math.PI))**1.3, eq=equinox(d)*1.5;
  const mix=[[.22,[.14,.95,.48],[.12,.72,.62],[.28,.25,.75]],[w,[.07,.92,.62],[.10,.52,.90],[.55,.20,.98]],[eq,[.20,1,.36],[.40,.86,.28],[1.15,.12,.20]],[su,[.42,.74,.98],[.50,.68,1],[.62,.64,1]]];
  const sum=mix.reduce((a,m)=>a+m[0],0),col=k=>[0,1,2].map(i=>mix.reduce((a,m)=>a+m[0]*m[k][i],0)/sum);
  const loc=fmt(t,p.tz,{year:'numeric',month:'numeric',day:'numeric'}).split('/').map(Number), r=rng(loc[2]*372+loc[1]*31+loc[0]); r();
  const fold=.4+1.7*r(),ray=.35+.65*r(),full=1.3+1.7*r(),bands=real?1+(full-1)*clamp(.3+kp/6):full,curl=.12+.75*r();
  const az=polewardAz(p),ml=Math.abs(magLat(p.lat,p.lon)), x=(EDGE(kp)+2.5-ml)*1.11, off=4.2*Math.tanh(x/5);
  const sun=sunAt(t,p),moon=moonAt(t,p),ph=moonPhase(t);
  return {real,fold,ray,bands,curl,w,su,eq,az,off,sun,moon,ph,scene:{
    off,mag:[cos(az),sin(az)],pow:2.1*(.8+.08*kp)*clamp((-3-sun.alt)/9)*(real?real.strength**1.7:1),cloud:real?real.cloud:0,snow:clamp(.45+.9*Math.cos((d-15)/365.25*2*Math.PI))*(p.lat>0?1:.12),
    moonLit:ph.lit*clamp((moon.alt+3)/8),sun:vec(sun),moon:vec(moon),low:col(1),mid:col(2),top:col(3),
    phase:[r()*5,r()*5,r()*5,r()*5],shape:[fold,ray,bands,curl],lat:p.lat,sky:season(t,1)+mod(t/DAY,1)*360}};
}
