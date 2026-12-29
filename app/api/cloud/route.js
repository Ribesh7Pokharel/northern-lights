import {getFeed,readCloud} from '../../../lib/feeds.js';

// Cloud and time zone for one spot, rounded to about 10 km so that neighbours share an answer.
export async function GET(request){
  const q=new URL(request.url).searchParams,lat=parseFloat(q.get('lat')),lon=parseFloat(q.get('lon'));
  if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return Response.json({error:'lat and lon are needed'},{status:400});
  try{
    const j=await getFeed(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&hourly=cloud_cover&past_days=1&forecast_days=7&timezone=auto`,2400);
    const cloud=readCloud(j)[0]; cloud.t0-=(j.utc_offset_seconds||0)*1000;
    return Response.json({cloud,tz:j.timezone||null},{headers:{'Cache-Control':'public, s-maxage=1200'}});
  }catch(e){console.error('Cloud failed:',e.message);return Response.json({error:'cloud is unavailable'},{status:502})}
}
