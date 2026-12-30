import {PLACES} from './data.js';
import {HOUR,DAY,magLat,polewardAz,wind,distKm,bearing,angleGap} from './astro.js';
import {nextDark,monthScores,isDark,edge,kpWord,STORM} from './aurora.js';
import {list,round} from './text.js';
import {hm,dm,day,span,noonBefore} from './when.js';

export const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const cap=s=>s[0].toUpperCase()+s.slice(1);

// The Kp a spot needs: `low` puts the aurora on the horizon, `high` puts it overhead.
export function need(p){
  const ml=Math.abs(magLat(p.lat,p.lon)),high=(66-ml)/2,low=(66-ml-5)/2;
  return {ml,high,low,kpLow:Math.max(0,Math.ceil(low)),kpHigh:Math.max(0,Math.ceil(high))};
}

// Everything about a spot that doesn't change from day to day. `cities` is public/places/cities.json, or null.
export function assess(p,cities){
  const {ml,high,low,kpLow,kpHigh}=need(p),south=magLat(p.lat,p.lon)<0,lights=south?'southern lights':'northern lights',az=polewardAz(p),side=wind(az);
  const never=low>11,rare=low>9,you=p.name==='Your location',is=you?'You are':p.name+' is',here=you?'your location':p.name;
  const hop=PLACES.map(q=>({q,d:distKm(p,q)})).sort((a,b)=>a.d-b.d)[0];
  const head=never?`No. ${is} too far from the ${lights}.`:rare?`Almost never. Only the greatest storms reach ${here}.`:low>7?'Very rarely, in the strongest storms.':low>5?'Yes, but rarely, and it takes a strong storm.':low>2.5?'Yes, on some active nights.':high>1.5?'Yes, on many dark, clear nights.':'Yes. The aurora is a regular sight here.';
  const say=[];
  if(never)say.push(`The aurora stays below the horizon from here.${ml>20?' In once-in-decades storms, cameras have caught a faint red glow this far from the poles, but you can’t plan for it.':''} The nearest good place on this site is ${hop.q.name}, about ${round(hop.d)} km away.`);
  else{
    if(rare)say.push(`It would take more than the usual top of the scale, Kp 9. On rare nights, such as 10 May 2024, a faint red glow reached places this far away. The nearest good place on this site is ${hop.q.name}, about ${round(hop.d)} km away.`);
    else if(low>2.5)say.push(`You need about Kp ${kpLow} (${kpWord(kpLow)}) to catch it low in the ${side}${kpHigh<=9?`, and about Kp ${kpHigh} (${kpWord(kpHigh)}) for it to be overhead`:''}.${STORM[kpLow]?` Kp ${kpLow} or more happens on ${STORM[kpLow]} in an 11-year solar cycle.`:''} A camera often picks it up before your eyes do.`);
    else say.push(ml>73?`${is} inside the ring of the aurora, so quiet nights often suit it best. Look to the ${wind(az+180)} as well as overhead.`:high<=2?`When it is dark and clear, even Kp ${kpHigh} can bring it overhead. Start by looking ${side}.`:`When it is dark and clear, about Kp ${kpLow} shows it low in the ${side}, and about Kp ${kpHigh} brings it overhead.`);
    if(!rare&&low>2.5&&hop.d>30)say.push(`For a much better chance, the nearest of our 12 places is ${hop.q.name}, about ${round(hop.d)} km away.`);
    if(cities)say.push(cityLights(p,cities,az,side,ml)||'');
  }
  const months=monthScores(p),mx=Math.max(...months),good=mx>0?months.map((v,i)=>v>=.9*mx?i:-1).filter(i=>i>=0):[];
  const facts=[];
  if(!never)facts.push(
    ['Kp needed',rare?'Above 9':!kpLow?'Any, even Kp 0':`Kp ${kpLow}${kpLow<9?' or more':''}`,rare?'Estimate, beyond the scale':!kpLow?'Estimate. Quiet nights can be enough':`That is ${kpWord(kpLow)}. Estimate, low on the horizon`],
    ['Look',ml>73?`Overhead and ${wind(az+180)}`:high<2?`Overhead and ${side}`:cap(side),low>2.5?'Find a flat, open horizon':'Keep an eye on the whole sky'],
    ['Best months',good.length>7?'Most of the year':list(good.map(i=>MONTHS[i].slice(0,3))),'Long, dark nights, with a lift near the equinoxes']);
  facts.push(['Magnetic latitude',`${ml.toFixed(0)}° ${south?'south':'north'}`,'The aurora usually sits near 66°']);
  return {ml,high,low,kpLow,kpHigh,south,lights,az,side,never,rare,hop,head,say:say.filter(Boolean),months,good,facts};
}

// Does a city's glow sit in the same direction as the aurora? Brightness follows Walker's law.
function cityLights(p,cities,az,side,ml){
  const near=cities.map(([name,lat,lon,k])=>({name,d:distKm(p,{lat,lon}),pop:k*1000,b:bearing(p,{lat,lon})})).filter(x=>x.d<150)
    .map(x=>({...x,glow:.01*x.pop*Math.max(3,x.d)**-2.5,r:Math.sqrt(x.pop/6300)})).sort((a,b)=>b.glow-a.glow);
  const inside=near.find(x=>x.d<x.r*.55),ahead=near.find(x=>x!==inside&&x.d>=x.r*.55&&!(inside?.pop>=100000&&x.pop<inside.pop)&&angleGap(x.b,az)<45&&x.glow>.12);
  if(ahead)return `City lights are a problem: ${ahead.name} is ${round(ahead.d)} km to the ${wind(ahead.b)}, the same way as the aurora. Go to the ${side} side of it, so its lights are behind you.`;
  if(inside&&inside.pop>=100000)return `You are inside the lights of ${inside.name}. Leave towards the ${side}, so the city is behind you.`;
  if(ml<=73)return `No big city sits in the ${side}, so your view that way should be fairly dark.`;
}

// The next nights for a spot, one line each. `kpAt` is null without a live Kp forecast, `cloud` is {t0,v} or null.
// A forecast that covers less than half of a night's dark hours is not used for it.
export function nights(p,A,kpAt,cloud,now,count=3){
  const out=[],noon=noonBefore(now,p.tz);
  for(let i=0;out.length<count&&i<=count;i++){
    const start=noon+i*DAY,end=start+DAY,st=HOUR/6,dark=[]; for(let t=start;t<end;t+=st)if(isDark(p,t))dark.push(t);
    const a=dark[0],z=dark.at(-1),from=a>start?edge(p,a-st,a):start,to=z+st<end||!isDark(p,end)?edge(p,z,z+st):end; // to the minute
    if(dark.length?to<=now:start+15*HOUR<now)continue; // already over
    const left=dark.filter(t=>t+st>now);
    // After 3 in the morning, what is left of the night is "This morning" and the next one is "Tonight".
    const late=i===0&&now-start>=15*HOUR,label=late?'This morning':!out.length||(i===1&&out[0].label==='This morning')?'Tonight':day(start+3*HOUR,p.tz);
    if(!left.length){out.push({label,dark:false,score:0,head:'Too bright all night.',more:''});continue}
    const ks=kpAt?left.map(t=>kpAt(t)).filter(q=>q.live).map(q=>q.v):[],cs=left.map(t=>cloud?.v[Math.floor((t-cloud.t0)/HOUR)]).filter(v=>v!=null);
    const k=ks.length*2>=left.length?Math.max(...ks):null,c=cs.length*2>=left.length?Math.round(cs.reduce((a,v)=>a+v,0)/cs.length):null;
    const [score,head]=k==null?[0,kpAt?'The aurora forecast doesn’t reach this night yet.':'The aurora forecast can’t be reached right now.']:k<A.low?[0,'Don’t expect it.']
      :c>=80?[1,'Active enough, but probably too cloudy.']:c>=60?[2,'Active enough, but cloud may hide it.']:c==null?[3,'Active enough, but cloud isn’t known.']:k<A.high?[4,`Worth a look, low in the ${A.side}.`]:[5,'Worth going out for.'];
    const more=[k!=null&&`Kp up to ${k.toFixed(1)} (${kpWord(k)})${A.kpLow?`, needs about ${A.kpLow}${A.kpLow<=9&&kpWord(A.kpLow)!==kpWord(k)?` (${kpWord(A.kpLow)})`:''}`:''}`,c!=null&&`cloud ${c}%`,dark.length===DAY/st?'dark all day':from<=now?`dark until ${hm(to,p.tz)}`:`dark ${hm(from,p.tz)} to ${hm(to,p.tz)}`].filter(Boolean).join(', ');
    out.push({label,dark:true,k,cloud:c,score,head,more:more[0].toUpperCase()+more.slice(1)+'.'});
  }
  return out;
}
// The answer from nights() in one sentence.
export function pickNight(list){
  const n=[...list].sort((a,b)=>b.score-a.score||(a.cloud??100)-(b.cloud??100))[0],known=list.filter(x=>x.dark&&x.k!=null).length,dark=list.filter(x=>x.dark).length;
  if(n.score>3)return `${n.label} looks like the best chance.`;
  if(n.score===3)return 'Active enough, but cloud isn’t known.';
  if(n.score)return `The best chance is ${/^(Tonight|This)/.test(n.label)?n.label.toLowerCase():n.label}, but cloud ${n.score===1?'will probably':'may'} hide it.`;
  return !known?'The aurora forecast can’t be reached right now.':known<dark?'Don’t expect it on the nights the forecast covers.':'Don’t expect it in the next three nights.';
}
export function darkText(nd,p,start){
  if(!nd)return {v:'None soon',s:''};
  const zone=p.rough?'sun time':'local time',far=nd.from>start+2*DAY;
  if(nd.allday)return {v:'Dark all day',s:zone};
  if(nd.now)return {v:`Now, until ${hm(nd.to,p.tz)}`,s:zone,plain:true};
  if(far)return {v:`From ${dm(nd.from,p.tz)}`,s:`${hm(nd.from,p.tz)} to ${hm(nd.to,p.tz)}, ${zone}`};
  return {v:span(nd.from,nd.to,p.tz),s:zone,plain:true};
}
