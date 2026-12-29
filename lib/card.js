import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {ImageResponse} from 'next/og';
import sharp from 'sharp';

// The preview image that shows when a link is shared: a still of the sky with words on it.
export const size={width:1200,height:630};
export async function card(title,line){
  const [sky,font]=await Promise.all([readFile(join(process.cwd(),'app/og/sky.jpg'),'base64'),readFile(join(process.cwd(),'app/fonts/familjen-semibold.ttf'))]);
  const png=new ImageResponse(<div style={{width:'100%',height:'100%',display:'flex',position:'relative',background:'#07131a',color:'#eaf3f1',fontFamily:'Familjen'}}>
    <img src={`data:image/jpeg;base64,${sky}`} width={1200} height={630} style={{position:'absolute',top:0,left:0}} />
    <div style={{position:'absolute',top:0,left:0,width:1200,height:630,background:'linear-gradient(90deg, rgba(4,12,17,.82), rgba(4,12,17,.45) 55%, rgba(4,12,17,0) 85%)'}} />
    <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',padding:'60px 64px',width:860}}>
      <div style={{fontSize:28}}>Northern lights tonight</div>
      <div style={{display:'flex',flexDirection:'column'}}>
        <div style={{fontSize:title.length>52?58:70,lineHeight:1.05,letterSpacing:-1.5}}>{title}</div>
        <div style={{fontSize:34,lineHeight:1.3,marginTop:24,color:'#c4ead9'}}>{line}</div>
      </div>
    </div>
  </div>,{...size,fonts:[{name:'Familjen',data:font,weight:600}]});
  // JPEG is about a tenth of the size, and some chat apps skip large previews.
  const jpg=await sharp(Buffer.from(await png.arrayBuffer())).jpeg({quality:80,mozjpeg:true}).toBuffer();
  return new Response(jpg,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400, s-maxage=2592000'}});
}
