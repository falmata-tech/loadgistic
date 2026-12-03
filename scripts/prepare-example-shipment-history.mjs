// Compile a separate optional example-history packet. This compiler makes no network requests.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {pilotUuid,PRODUCTION_PILOT_SOURCE} from './production-pilot-policy.mjs';

const release='sample-shipment-history-v1',key='veh-public-owner-03',driverKey='user-public-owner-03';
const actor='4c7e8a8b-b915-4c88-880b-56d5046d091f';
const ownerEmail='shipment-demo-owner@shipment-owner.invalid';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sqlLiteral=value=>"'"+value.replaceAll("'","''")+"'";
const shipments=[
 ['Boxed stationery',4],['Cartons of packaged textiles',5],['Palletized paper goods',4],['Bagged packing materials',3],['Crated nonperishable goods',5],
 ['Boxed office supplies',5],['Palletized cartons',4],['Crated furniture components',4],['Palletized packaging supplies',5],['Boxed retail supplies',5]
].map(([cargo,rating])=>({cargo,rating}));
export function ratingBinding(input,target){
 const rows=input?.rows??input;
 if(!Array.isArray(rows)||!['local','hosted'].includes(target))throw Error('RATING_HISTORY_INVENTORY_REQUIRED');
 const found=rows.filter(row=>row?.key===key);
 const row=found[0];
 if(found.length!==1||row.active!==true||row.publication_status!=='LIVE'||row.organization_id!==null||row.owner_key!==driverKey
  ||row.driver_key!==driverKey||row.owner_id!==row.driver_id||![row.vehicle_id,row.owner_id,row.assignment_id,row.profile_id].every(id=>typeof id==='string'&&uuid.test(id))
  ||new Set([row.vehicle_id,row.owner_id,row.assignment_id,row.profile_id,actor]).size!==5||target==='hosted'&&row.vehicle_id!==pilotUuid(key))throw Error('RATING_HISTORY_BINDING_CHANGED');
 return {release,actor,profile:row.profile_id,driver:row.driver_id,vehicle:row.vehicle_id,assignment:row.assignment_id,
  source:target==='local'?'loadgistic':PRODUCTION_PILOT_SOURCE};
}

async function proofImage(phase){
 const heading=phase==='loading'?'Loading confirmation':'Delivery confirmation';
 const image='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360"><rect width="720" height="360" fill="#ffffff"/><rect width="8" height="360" fill="#155eef"/><g font-family="sans-serif" fill="#233658"><text x="40" y="65" font-size="23">LOADGISTIC · SAMPLE SHIPMENT</text><text x="40" y="155" font-size="40">'+heading+'</text><text x="40" y="220" font-size="21">Illustration for a simulated shipment.</text><text x="40" y="285" font-size="17">Sample Distribution Team</text></g></svg>';
 return sharp(Buffer.from(image)).jpeg({quality:86}).toBuffer();
}
export async function compileRatingPacket({inventory,target,directory}){
 const binding=ratingBinding(inventory,target),proofs={},files={},body=await readFile(new URL('./example-shipment-history.sql',import.meta.url),'utf8');
 for(const phase of ['loading','unloading']){
  const bytes=await proofImage(phase);
  proofs[phase]={bytes:bytes.length,sha256:digest(bytes)};
  files[phase+'.jpg']=bytes;
 }
 for(const mode of ['apply','verify','restore']){
  const cfg={...binding,mode,proofs,shipments};
  const readback="select jsonb_build_object('release',a.details->>'release','receiptId',a.id,'workspace',a.details->>'workspace','rows',a.details->'rows','proofs',a.details->'proofs','suppressedReminder',a.details->'suppressedReminder') as receipt from public.audit_logs a where a.action='EXAMPLE_SHIPMENT_HISTORY_RELEASE' and a.entity_id="+sqlLiteral(actor)+"::uuid;\n";
  files[mode+'.sql']="begin isolation level repeatable read;\nset local lock_timeout='5s';\nset local statement_timeout='45s';\nset local loadgistic.rating_history="+sqlLiteral(JSON.stringify(cfg))+";\n"+body+'\n'+readback+'commit;\n';
 }
 const manifest={release,target,binding,actor:{id:actor,email:ownerEmail,email_confirm:true,
   app_metadata:{fixture_source:'loadgistic-demo-shipment-ratings-v1',example_release:release},user_metadata:{full_name:'Sample shipment operations'}},
  proofBucket:'shipment-proof',proofPrefix:release,proofs,shipments,files:Object.fromEntries(Object.entries(files).map(([name,data])=>[name,digest(data)]))};
 await mkdir(directory,{recursive:false,mode:0o700});
 for(const [name,data] of Object.entries(files))await writeFile(join(directory,name),data,{flag:'wx',mode:0o600});
 await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 return manifest;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const [target,inventoryPath,directory,...extra]=process.argv.slice(2);
 if(!inventoryPath||!directory||extra.length)throw Error('Usage: node scripts/prepare-example-shipment-history.mjs local|hosted inventory.json NEW_DIRECTORY');
 const manifest=await compileRatingPacket({target,inventory:JSON.parse(await readFile(inventoryPath,'utf8')),directory});
 console.log('Compiled '+manifest.release+' for '+manifest.target+' with '+manifest.shipments.length+' simulated shipments and two private proof illustrations.');
}
