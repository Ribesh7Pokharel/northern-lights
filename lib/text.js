// Names and distances as text. Shared by the browser, the server and tools/.
const SPECIAL={ø:'o',ł:'l',đ:'d',ð:'d',þ:'th',ß:'ss',æ:'ae',œ:'oe',ı:'i'};
export const norm=s=>s.toLowerCase().replace(/[øłđðþßæœı]/g,c=>SPECIAL[c]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export const slug=s=>norm(s).replace(/ /g,'-');
export const land=(()=>{let d;try{d=new Intl.DisplayNames(['en'],{type:'region'})}catch{}return cc=>{try{return d.of(cc)}catch{return cc}}})();
export const inLand=cc=>(/^(United |Netherlands|Isle |Faroe |Åland )/.test(land(cc))?'the ':'')+land(cc); // "the United Kingdom"
export const area=p=>[p.admin,land(p.cc)].filter((x,i,a)=>x&&a.indexOf(x)===i&&x!==p.name).join(', ');
export const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
export const round=d=>d<20?Math.max(1,Math.round(d)):d<200?Math.round(d/5)*5:(Math.round(d/50)*50).toLocaleString('en-GB');
