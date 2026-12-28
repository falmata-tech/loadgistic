import {businessActor,BusinessHttpError} from './business-workspaces/http';

// Only authenticated cookies or a verified native bearer token can select a
// member's marketplace. Anonymous requests always use the demo projection.
export async function directoryViewer(request:Request):Promise<string|null>{
 const bearer=request.headers.has('authorization');
 if(!bearer&&!request.headers.has('cookie'))return null;
 try{return await businessActor(request);}
 catch(error){
  if(!bearer&&error instanceof BusinessHttpError&&error.status===401)return null;
  throw error;
 }
}
