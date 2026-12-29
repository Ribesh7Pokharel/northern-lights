import {getFeed} from '../../../lib/feeds.js';

// Backup town search, for places that are not in public/places.
export async function GET(request){
  const q=(new URL(request.url).searchParams.get('q')||'').trim().slice(0,60);
  if(q.length<3)return Response.json([]);
  try{
    const j=await getFeed('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name='+encodeURIComponent(q),86400);
    const out=(j.results||[]).filter(r=>/^PPL/.test(r.feature_code||'')).map(r=>({name:r.name,admin:r.admin1||'',cc:r.country_code||'',lat:r.latitude,lon:r.longitude,tz:r.timezone,pop:r.population||0}));
    return Response.json(out,{headers:{'Cache-Control':'public, s-maxage=86400'}});
  }catch(e){console.error('Search failed:',e.message);return Response.json({error:'search is unavailable'},{status:502})}
}
