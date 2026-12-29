// Chooses the towns that get their own page. Writes lib/towns.json and public/places/pages.json.
// Usage: node tools/build-towns.js FOLDER_WITH_GEONAMES_FILES   (cities500.txt and admin1CodesASCII.txt)
import fs from 'node:fs';
import {magLat,distKm} from '../lib/astro.js';
import {PLACES} from '../lib/data.js';
import {slug,land} from '../lib/text.js';

const src=process.argv[2],read=f=>fs.readFileSync(`${src}/${f}`,'utf8').trim().split('\n').map(l=>l.split('\t'));
const admin=Object.fromEntries(read('admin1CodesASCII.txt').map(f=>[f[0],f[1]]));
const EXTRA=new Set(['Wollert,AU']);          // suburbs worth a page of their own
const PER_COUNTRY=260;                        // no country crowds out the rest
const bands=[[2.5,1000,14],[5,8000,20],[7,45000,28]]; // Kp needed up to, smallest population, km to the next chosen town

const all=read('cities500.txt').map(f=>{
  const [name,lat,lon,code,cc,pop,tz]=[f[1],+f[4],+f[5],f[7],f[8],+f[14],f[17]],need=(61-Math.abs(magLat(lat,lon)))/2;
  const extra=EXTRA.has(name+','+cc)||PLACES.some(p=>p.name===name&&distKm(p,{lat,lon})<30);
  return {name,admin:admin[cc+'.'+f[10]]||'',cc,lat:+lat.toFixed(3),lon:+lon.toFixed(3),tz,pop,code,need,extra,band:bands.find(b=>need<=b[0])};
}).filter(t=>t.extra||t.band&&t.pop>=t.band[1]&&/^PPL(A\d?|C|)$/.test(t.code)).sort((a,b)=>b.extra-a.extra||b.pop-a.pop);

const out=[],count={},paths=new Set();
for(const t of all){
  if(!t.extra&&((count[t.cc]||0)>=PER_COUNTRY||out.some(o=>Math.abs(o.lat-t.lat)<.3&&distKm(o,t)<t.band[2])))continue;
  const c=slug(land(t.cc)),r=slug(t.admin)||c,path=[c,r,slug(t.name)].join('/');
  if(!slug(t.name)||paths.has(path))continue;
  paths.add(path);count[t.cc]=(count[t.cc]||0)+1;
  out.push({name:t.name,admin:t.admin,cc:t.cc,lat:t.lat,lon:t.lon,tz:t.tz,pop:t.pop,path,need:t.need});
}
console.log(out.length,'towns',Object.entries(count).sort((a,b)=>b[1]-a[1]).map(x=>x.join(' ')).join(', '));
console.log('need up to 2.5, 5, 7:',bands.map(b=>out.filter(t=>t.need<=b[0]).length).join(', '));
out.forEach(t=>delete t.need); out.sort((a,b)=>a.path<b.path?-1:1);
const lines=a=>'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n';
fs.writeFileSync(new URL('../lib/towns.json',import.meta.url),lines(out));
fs.writeFileSync(new URL('../public/places/pages.json',import.meta.url),lines(out.map(t=>[t.lat,t.lon,t.path])));
