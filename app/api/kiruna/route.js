import sharp from 'sharp';

// The latest whole-sky picture from Kiruna, made smaller. The institute allows this under CC BY 4.0 if it is credited, and
// limits heavy use, so visitors share one copy for 5 minutes. X-Taken says when the picture was taken.
export const dynamic='force-dynamic';
const URL='https://www.irf.se/alis/allsky/krn/latest_medium.jpeg';

export async function GET(){
  try{
    const r=await fetch(URL,{signal:AbortSignal.timeout(10000),cache:'no-store'}); if(!r.ok)throw Error(`answered ${r.status}`);
    const taken=Date.parse(r.headers.get('last-modified')); if(!isFinite(taken))throw Error('no time');
    const small=await sharp(Buffer.from(await r.arrayBuffer())).resize(760,760,{fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer();
    return new Response(small,{headers:{'Content-Type':'image/webp','X-Taken':String(taken),'Cache-Control':'public, max-age=60, s-maxage=300'}});
  }catch(e){console.error('Kiruna picture failed:',e.message);return new Response(null,{status:502,headers:{'Cache-Control':'public, s-maxage=60'}})}
}
