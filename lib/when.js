// Dates and times as text, in any time zone.
export const fmt=(t,tz,o)=>{try{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:tz}).format(t)}catch{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:'UTC'}).format(t)+' UTC'}};
export const hm=(t,tz)=>fmt(t,tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// The last midday in a time zone. A night runs from one midday to the next.
export const noonBefore=(t,tz)=>{const [h,m]=hm(t,tz).split(':').map(Number);return Math.floor(t/6e4)*6e4-((h+12)%24*60+m)*6e4};
export const wd=(t,tz)=>fmt(t,tz,{weekday:'short'});
export const day=(t,tz)=>fmt(t,tz,{weekday:'short',day:'numeric',month:'short'}).replace(',','');
export const dm=(t,tz)=>fmt(t,tz,{day:'numeric',month:'long'});
export const span=(a,b,tz)=>`${wd(a,tz)} ${hm(a,tz)} to ${wd(a,tz)===wd(b,tz)?'':wd(b,tz)+' '}${hm(b,tz)}`;
