import {businessFailure} from './business-workspaces/http';
import {directoryViewer} from './directory-viewer';
import {readAuthorizedPrivateFile} from './authorized-private-file.js';

const headers={
 'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store',
 'Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, noimageindex'
};

type DirectoryImage={file_path:string;mime_type:string};

// Storage can take seconds. Recheck consent and the exact file after download,
// and deny a member image if that session expired or changed in the meantime.
export async function directoryImage(request:Request,resolve:(viewerId:string|null)=>Promise<DirectoryImage|null>){
 let viewerId;
 try{viewerId=await directoryViewer(request);}catch(error){return businessFailure(error);}
 try{
  let rechecking=false;
  const image=await readAuthorizedPrivateFile(async()=>{
   if(rechecking&&viewerId&&await directoryViewer(request)!==viewerId)return null;
   rechecking=true;
   return resolve(viewerId);
  },{readOptions:{timeoutMs:30000}});
  if(!image)return Response.json({error:'Not found'},{status:404,headers});
  return new Response(image.bytes,{headers:{...headers,'Content-Type':image.mimeType,'Content-Disposition':'inline'}});
 }catch{return Response.json({error:'Image temporarily unavailable'},{status:503,headers});}
}
