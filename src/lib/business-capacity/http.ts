import {businessActor,businessLimit,BusinessHttpError} from '../business-workspaces/http';
import {businessCapacitySearchPort} from './supabase';
export async function businessSearchResult(request:Request,workspaceId:string){
 const actorId=await businessActor(request);await businessLimit(actorId,'capacity-search',90);
 const params=new URL(request.url).searchParams;
 // A group defines the dispatch roster. Ordinary vehicle filters still
 // apply only after the user opens a transporter's vehicles on the map.
 if(['q','page','dispatchGroup'].some(key=>params.getAll(key).length>1)||params.has('exampleGroup'))throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
 const page=Number(params.get('page')||1);
 return businessCapacitySearchPort().search(actorId,workspaceId,params.get('q')||'',page,params.get('dispatchGroup')??undefined);
}
