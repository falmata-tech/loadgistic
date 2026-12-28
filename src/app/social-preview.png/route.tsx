import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {ImageResponse} from 'next/og';

export const runtime='nodejs';
export const dynamic='force-static';

// One fixed, anonymous card for every public URL. The page title and
// description carry the language and task, never a member's fleet data.
const copy={first:'Manage your fleet.',second:'Dispatch freight.',description:'Share available space with partners and track shipments from pickup to delivery.',site:'loadgistic.com'};

async function localImage(file:string,format:'png'|'jpeg'){
 const encoded=await readFile(path.join(process.cwd(),'public',file),'base64');
 return 'data:image/'+format+';base64,'+encoded;
}

export async function GET(){
 const [brand,vehicle]=await Promise.all([
  localImage('brand/loadgistic-wordmark-on-dark.png','png'),
  localImage('vehicle-configurations/medium-box-truck.jpg','jpeg')
 ]);
 return new ImageResponse(
  <div style={{display:'flex',width:'100%',height:'100%',background:'#0b1d3a',color:'#fff',fontFamily:'sans-serif'}}>
   <div style={{display:'flex',flexDirection:'column',padding:'60px 0 58px 66px',width:760}}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={brand} width={310} height={80} alt=""/>
    <div style={{display:'flex',flexDirection:'column',marginTop:55,fontSize:72,fontWeight:700,letterSpacing:-3,lineHeight:1.12}}>
     <span>{copy.first}</span><span style={{color:'#84b5ff'}}>{copy.second}</span>
    </div>
    <div style={{display:'flex',marginTop:26,fontSize:30,lineHeight:1.35,color:'#eaf1ff',maxWidth:665}}>{copy.description}</div>
    <span style={{marginTop:'auto',fontSize:24,color:'#b5caf1'}}>{copy.site}</span>
   </div>
   <div style={{display:'flex',position:'relative',width:440,height:630}}>
    <svg width="440" height="630" viewBox="0 0 440 630">
     <g stroke="#20385c" strokeWidth="6" fill="none">
      <path d="M80 -20L80 120L265 305L265 565L350 650M435 150L295 150L23 422L23 650M460 440L112 440L32 520"/>
      <path d="M230 -20L230 42L445 257M26 220H95L400 525H460M470 334H130L5 209"/>
     </g>
     <path d="M85 526L85 449L332 202L332 108" stroke="#488bff" strokeWidth="12" strokeLinejoin="round" fill="none"/>
     <circle cx="85" cy="526" r="16" fill="#fff" stroke="#488bff" strokeWidth="8"/>
     <circle cx="332" cy="108" r="16" fill="#fff" stroke="#488bff" strokeWidth="8"/>
    </svg>
    <div style={{display:'flex',position:'absolute',left:69,top:166,width:266,height:266,borderRadius:133,border:'10px solid #155eef',background:'#fff',alignItems:'center',justifyContent:'center'}}>
     {/* eslint-disable-next-line @next/next/no-img-element */}
     <img src={vehicle} width={171} height={171} alt=""/>
    </div>
    <div style={{display:'flex',position:'absolute',left:205,top:356,padding:'3px 21px 9px',borderRadius:24,background:'#fff',color:'#0b1d3a',fontSize:48,fontWeight:700,border:'5px solid #0b1d3a'}}>65%</div>
   </div>
  </div>,
  {width:1200,height:630,headers:{'Cache-Control':'public, max-age=86400','X-Robots-Tag':'noindex'}}
 );
}
