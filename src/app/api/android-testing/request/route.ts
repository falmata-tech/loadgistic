import {NextRequest,NextResponse} from 'next/server.js';
import {androidTestingEmail,androidTestingPath} from '@/lib/android-testing.js';
import {sendManagedEmail} from '@/lib/email-provider.js';
import {buildEmailMessage} from '@/lib/email-templates.js';
import {privacyContact} from '@/lib/privacy-copy.js';
import {checkRateLimit,requestKey} from '@/lib/rate-limit.js';
import {redirectUrl} from '@/lib/redirects';
import {privateContactDigest} from '@/lib/security.js';

export const runtime='nodejs';
const bodyLimit=1024;

function back(request:NextRequest,status:'received'|'invalid'|'busy'|'unavailable'){
 const url=redirectUrl(request,androidTestingPath);
 url.searchParams.set('status',status);
 const reply=NextResponse.redirect(url,303);
 reply.headers.set('Cache-Control','no-store');
 return reply;
}

async function readEmail(request:Request){
 if(!request.body||Number(request.headers.get('content-length'))>bodyLimit)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder();
 let size=0,body='';
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>bodyLimit){void reader.cancel().catch(()=>{});return null;}
   body+=decoder.decode(value,{stream:true});
  }
  const fields=new URLSearchParams(body+decoder.decode());
  const emails=fields.getAll('email');
  return emails.length===1?androidTestingEmail(emails[0]):null;
 }catch{return null;}
 finally{reader.releaseLock();}
}

export async function POST(request:NextRequest){
 const mediaType=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(mediaType!=='application/x-www-form-urlencoded')return back(request,'invalid');
 const client=await checkRateLimit(requestKey(request,'android-testing:client'),12,15*60_000);
 if(!client.allowed)return back(request,'busy');
 const applicant=await readEmail(request);
 if(!applicant)return back(request,'invalid');
 const address=await checkRateLimit('android-testing:mailbox:'+applicant.mailbox,3,60*60_000);
 if(!address.allowed)return back(request,'busy');

 try{
  const day=new Date().toISOString().slice(0,10);
  const requestId=privateContactDigest(`android-testing:${applicant.email}:${day}`);
  await sendManagedEmail(buildEmailMessage({
   template:'android-testing-request',to:privacyContact,applicant:applicant.email
  }),`loadgistic/android-testing/${requestId}`);
  return back(request,'received');
 }catch{return back(request,'unavailable');}
}
