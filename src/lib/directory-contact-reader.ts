import {publishedProviderContacts} from './directory-contact.js';

type PublicRpc={rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:any;error:unknown}>};

export async function getDirectoryContact(client:PublicRpc,handle:string,viewerId:string){
 const none={phone:null,whatsapp:null};
 const {data:owner,error}=await client.rpc('resolve_public_provider_handle',{requested_handle:handle});
 if(error)throw Error('Public transporter lookup failed.');
 if(!owner||owner.handle!==handle||!['ORGANIZATION','PROVIDER_PROFILE'].includes(owner.kind))return none;
 const company=owner.kind==='ORGANIZATION';
 const [listing,profile]=await Promise.all([
  client.rpc('transporter_directory_page',{after_handle:'',only_handle:handle,page_size:1,viewer_id:viewerId}),
  client.rpc('public_provider_page_details',{requested_organization_id:company?owner.id:null,requested_provider_profile_id:company?null:owner.id}),
 ]);
 if(listing.error||profile.error)throw Error('Public transporter contacts unavailable.');
 const entry=Array.isArray(listing.data)&&listing.data.length===1?listing.data[0]:null;
 if(entry?.handle!==handle||entry.company!==company||entry.example!==false||entry.hasPublicProfile===false)return none;
 return publishedProviderContacts(profile.data,company,false);
}
