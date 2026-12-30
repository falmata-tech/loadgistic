import test from 'node:test';
import assert from 'node:assert/strict';
import {getDirectoryContact} from '../src/lib/directory-contact-reader.ts';

const viewer='00000000-0000-4000-8000-000000000001';
const id='00000000-0000-4000-8000-000000000002';
const handle='road-cargo';
const none={phone:null,whatsapp:null};
const phone='+251911000000';
const whatsapp='+251911000001';

function directory({company=true,owner={},entry={},profile={},error}={}){
 const calls=[];
 const data={
  directory_provider_handle:{kind:company?'ORGANIZATION':'PROVIDER_PROFILE',handle,id,example:false,...owner},
  transporter_directory_page:[{handle,company,hasPublicProfile:true,example:false,...entry}],
  public_provider_page_details:{show_contact_phone:true,contact_phone:phone,show_contact_whatsapp:true,contact_whatsapp:whatsapp,...profile}
 };
 const client={async rpc(name,args){
  calls.push(name);
  assert.ok(Object.hasOwn(data,name),name);
  if(name==='directory_provider_handle')assert.deepEqual(args,{requested_handle:handle,viewer_id:viewer});
  if(name==='transporter_directory_page')assert.deepEqual(args,{after_handle:'',only_handle:handle,page_size:1,viewer_id:viewer});
  if(name==='public_provider_page_details')assert.deepEqual(args,{requested_organization_id:company?id:null,requested_provider_profile_id:company?null:id});
  return {data:data[name],error:error===name?{message:'unavailable'}:null};
 }};
 return {client,calls};
}

test('both reads use the same viewer and return only the published channels for that transporter type',async()=>{
 for(const company of [true,false]){
  const {client}=directory({company});
  assert.deepEqual(await getDirectoryContact(client,handle,viewer),{phone,whatsapp:company?whatsapp:null});
 }
 const {client}=directory({profile:{show_contact_phone:false,show_contact_whatsapp:false}});
 assert.deepEqual(await getDirectoryContact(client,handle,viewer),none);
});

test('no contact lookup for guests or profile read for stale handles, examples or incomplete identities',async()=>{
 const guest=directory();
 assert.deepEqual(await getDirectoryContact(guest.client,handle,''),none);
 assert.deepEqual(guest.calls,[]);
 for(const owner of [{example:true},{example:null},{id:null},{handle:'old-name'},{kind:'DRIVER'}]){
  const {client,calls}=directory({owner});
  assert.deepEqual(await getDirectoryContact(client,handle,viewer),none);
  assert.deepEqual(calls,['directory_provider_handle']);
 }
});

test('a missing opt-in, a changed directory listing or an unavailable dependency cannot expose contact details',async()=>{
 for(const entry of [{handle:'other'},{example:true},{company:false},{hasPublicProfile:false},{hasPublicProfile:undefined}]){
  const {client}=directory({entry});
  assert.deepEqual(await getDirectoryContact(client,handle,viewer),none);
 }
 for(const error of ['directory_provider_handle','transporter_directory_page','public_provider_page_details']){
  const {client}=directory({error});
  await assert.rejects(getDirectoryContact(client,handle,viewer),/transporter/);
 }
});
