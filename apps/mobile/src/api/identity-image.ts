// A member token may travel only to the two application-owned portrait handlers.
export function identityImagePath(path:string) {
 return /^\/api\/public\/(?:providers\/[a-z0-9][a-z0-9_-]{1,63}\/image(?:\?v=[a-z0-9.:%+_-]{1,100})?|driver-portraits\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(path);
}

/** Do not give a native image loader the signed-in URL or authorization header.
 * Those loaders can cache a response across accounts using only its URL. */
export async function readIdentityImage(response:Response):Promise<string>{
 const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 const limit=5*1024*1024;
 if(!response.ok||!type||!['image/jpeg','image/png','image/webp'].includes(type)||Number(response.headers.get('content-length'))>limit)throw Error('Image unavailable');
 const file=await response.blob();
 if(!file.size||file.size>limit)throw Error('Image unavailable');
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(Error('Image unavailable'));
  reader.onload=()=>{
   const result=reader.result;
   if(typeof result==='string'&&result.startsWith('data:'+type+';base64,'))resolve(result);
   else reject(Error('Image unavailable'));
  };
  reader.readAsDataURL(file);
 });
}
