import {kpFeed,cloudFeed,ovalFeed} from '../../../lib/feeds.js';

export const dynamic='force-dynamic'; // never bake build-time weather into the site; the feeds themselves are cached

// Aurora activity and cloud for the 12 places. A feed that fails is null, and the page then says it uses typical values.
export async function GET(){
  const [kp,cloud,oval]=(await Promise.allSettled([kpFeed(),cloudFeed(),ovalFeed()])).map((r,i)=>{
    if(r.status==='fulfilled')return r.value; console.error('Feed failed:',['kp','cloud','oval'][i],r.reason?.message); return null;
  });
  return Response.json({kp,cloud,oval},{headers:{'Cache-Control':kp&&cloud&&oval?'public, s-maxage=300, stale-while-revalidate=300':'no-store'}});
}
