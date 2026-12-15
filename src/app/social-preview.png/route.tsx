import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {ImageResponse} from 'next/og';

export const runtime='nodejs';
export const dynamic='force-static';

// Fixed English marketing artwork, separate from localized interactive UI.
const copy={brand:'Loadgistic',first:'Find transport partners.',second:'Plan your next load.',description:'Discover fleet operators and drivers. Plan with the space and routes your partners share, then follow agreed shipments.',audience:'Logistics providers · Transporters',site:'loadgistic.com'};

export async function GET(){
 const icon=await readFile(path.join(process.cwd(),'public/icon.svg'),'utf8');
 const image='data:image/svg+xml,'+encodeURIComponent(icon);
 return new ImageResponse(
  <div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',background:'#0b1d3a',color:'#fff',padding:'54px 66px',fontFamily:'sans-serif'}}>
   <div style={{display:'flex',alignItems:'center',gap:18}}>
    {/* ImageResponse embeds the existing vector mark; no external requests. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image} width={74} height={74} alt=""/>
    <span style={{fontSize:45,fontWeight:700,letterSpacing:-2}}>{copy.brand}</span>
   </div>
   <div style={{display:'flex',flexDirection:'column',marginTop:50,fontSize:70,fontWeight:700,letterSpacing:-3,lineHeight:1.08}}>
    <span>{copy.first}</span><span style={{color:'#6ba5ff'}}>{copy.second}</span>
   </div>
   <div style={{display:'flex',marginTop:30,fontSize:26,lineHeight:1.45,color:'#eaf1ff',maxWidth:1020}}>{copy.description}</div>
   <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:'auto',paddingTop:28,borderTop:'1px solid #526375',fontSize:21,color:'#eaf1ff'}}>
    <span>{copy.audience}</span><span>{copy.site}</span>
   </div>
  </div>,
  {width:1200,height:630,headers:{'Cache-Control':'public, max-age=86400','X-Robots-Tag':'noindex'}}
 );
}
