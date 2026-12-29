// Dates and times as text, in any time zone.
export const fmt=(t,tz,o)=>{try{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:tz}).format(t)}catch{return new Intl.DateTimeFormat('en-GB',{...o,timeZone:'UTC'}).format(t)+' UTC'}};
export const hm=(t,tz)=>fmt(t,tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const wd=(t,tz)=>fmt(t,tz,{weekday:'short'});
export const dm=(t,tz)=>fmt(t,tz,{day:'numeric',month:'long'});
export const span=(a,b,tz)=>`${wd(a,tz)} ${hm(a,tz)} to ${wd(a,tz)===wd(b,tz)?'':wd(b,tz)+' '}${hm(b,tz)}`;
