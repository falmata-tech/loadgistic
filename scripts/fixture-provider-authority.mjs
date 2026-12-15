import crypto from 'node:crypto';

const source='loadgistic';
const adminKey='user-admin';
const localDomains=new Set(['loadgistic.local','providers.loadgistic.test']);
const reviewNote='Fictional local test evidence. No real ownership or operating authority is asserted.';
const preparedPlans=new WeakSet();
const verifiedFiles=new WeakMap();

export function assertPublicFixtureVehicleDocumentBadges(truck){
  const categories=['VEHICLE_OWNERSHIP','VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE'];
  if(!Array.isArray(truck)||truck.length!==categories.length
    ||truck.some(badge=>!badge||typeof badge.verified!=='boolean'||typeof badge.expired!=='boolean')){
    throw new Error('SUPABASE_FIXTURE_VERIFY_TRUCK_DOCUMENT_CATEGORIES_FAILED');
  }
  const types=truck.map(badge=>badge.type);
  if(new Set(types).size!==categories.length||types.some(type=>!categories.includes(type))
    ||truck.some(badge=>badge.verified&&(!badge.reviewedAt||badge.expired))){
    throw new Error('SUPABASE_FIXTURE_VERIFY_TRUCK_DOCUMENT_CATEGORIES_FAILED');
  }
}

// This adapter only prepares the named, disposable Loadgistic local dataset.
// It is not a legacy-data migration or a hosted authority backfill.
export function assertLocalAuthorityFixtureTarget(url,{nodeEnv=process.env.NODE_ENV}={}){
  if(nodeEnv==='production')throw new Error('PRODUCTION_FIXTURE_IMPORT_REFUSED');
  let endpoint;try{endpoint=new URL(url);}catch{throw new Error('LOCAL_AUTHORITY_FIXTURE_TARGET_INVALID');}
  if(!['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname))throw new Error('REMOTE_FIXTURE_IMPORT_REFUSED');
  if(endpoint.protocol!=='http:'||endpoint.port!=='55321'||endpoint.username||endpoint.password
    ||endpoint.pathname!=='/'||endpoint.search||endpoint.hash)throw new Error('LOCAL_AUTHORITY_FIXTURE_TARGET_INVALID');
  return endpoint.origin;
}

function unique(rows,key){
  const values=rows.map(row=>row[key]);
  if(values.some(value=>typeof value!=='string'||!value)||new Set(values).size!==values.length){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_DUPLICATE_OR_MISSING_ID');
  }
  return new Map(rows.map(row=>[row[key],row]));
}

export function authorityFixtureStoragePath(requestId,vehicleId){
  const key=crypto.createHash('sha256').update(`${source}:${vehicleId}:${requestId}`).digest('hex');
  return `fixture-authority/${key}/fictional-ownership.pdf`;
}

export function prepareProviderAuthorityFixtures(document,manifest,{now=new Date().toISOString(),reviewEveryVehicle=false}={}){
  if(document?.fixture_source!==source||document.schema_version!==1||manifest?.fixture_source!==source
    ||manifest.schema_version!==1||manifest.fixture_admin_id!==adminKey||!document.tables
    ||!Array.isArray(manifest.attestations)||!Array.isArray(manifest.live_vehicle_ids)){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_MANIFEST_INVALID');
  }
  const tables=structuredClone(document.tables);
  const users=unique(tables.users||[],'id');
  for(const user of users.values()){
    const email=String(user.email||'').toLowerCase();
    if(!/^[^@\s]+@[^@\s]+$/.test(email)||!localDomains.has(email.split('@')[1]))throw new Error('LOCAL_AUTHORITY_FIXTURE_EMAIL_REFUSED');
  }
  const admin=users.get(adminKey);
  if(admin?.role!=='ADMIN'||Number(admin.active)!==1||admin.email!=='admin@loadgistic.local')throw new Error('LOCAL_AUTHORITY_FIXTURE_ADMIN_INVALID');
  const vehicles=unique(tables.vehicles||[],'id');
  const profiles=unique(tables.provider_profiles||[],'id');
  const requests=unique(tables.verification_requests||[],'id');
  const ownerByOrganization=new Map((tables.memberships||[]).filter(row=>row.membership_role==='OWNER').map(row=>[row.organization_id,row.user_id]));
  const ownerFor=vehicle=>vehicle.organization_id&&!vehicle.provider_profile_id?ownerByOrganization.get(vehicle.organization_id)
    :vehicle.provider_profile_id&&!vehicle.organization_id?profiles.get(vehicle.provider_profile_id)?.user_id:null;
  const liveIds=new Set(manifest.live_vehicle_ids);
  if(liveIds.size!==manifest.live_vehicle_ids.length||liveIds.size!==vehicles.size||[...vehicles.keys()].some(id=>!liveIds.has(id))){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_VEHICLE_ALLOWLIST_MISMATCH');
  }
  const providerOwners=new Set([...vehicles.values()].map(ownerFor));
  if(providerOwners.has(undefined)||providerOwners.has(null))throw new Error('LOCAL_AUTHORITY_FIXTURE_OWNER_MISSING');
  if([...providerOwners].some(id=>!['DRIVER','TRANSPORTER'].includes(users.get(id)?.role)||Number(users.get(id)?.active)!==1)){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_OWNER_INVALID');
  }
  const attestationOwners=new Set();
  const attestationRequests=new Set();
  const attestationVehicles=new Set();
  const namedVehicles=new Set(manifest.attestations.map(fact=>fact.vehicle_id));
  const authoredOwners=new Set(manifest.attestations.map(fact=>fact.owner_user_id));
  if(providerOwners.size!==authoredOwners.size||[...providerOwners].some(id=>!authoredOwners.has(id))){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_PROVIDER_ALLOWLIST_MISMATCH');
  }
  const additional=reviewEveryVehicle?[...vehicles.values()].filter(vehicle=>!namedVehicles.has(vehicle.id))
    .map(vehicle=>({vehicle_id:vehicle.id,owner_user_id:ownerFor(vehicle),source_request_id:'authority-v2-'+vehicle.id,
      source_kind:'FICTIONAL_OWNERSHIP',fact_kind:'OWNERSHIP'})):[];
  const attestations=[...manifest.attestations,...additional];
  for(const fact of attestations){
    const vehicle=vehicles.get(fact.vehicle_id);
    if(!vehicle||Number(vehicle.active)!==1||!users.has(fact.owner_user_id)||ownerFor(vehicle)!==fact.owner_user_id
      ||fact.fact_kind!=='OWNERSHIP'||!['EXISTING_OWNERSHIP','FICTIONAL_OWNERSHIP'].includes(fact.source_kind)
      ||typeof fact.source_request_id!=='string'||!fact.source_request_id||attestationVehicles.has(fact.vehicle_id)
      ||!reviewEveryVehicle&&attestationOwners.has(fact.owner_user_id)
      ||attestationRequests.has(fact.source_request_id))throw new Error('LOCAL_AUTHORITY_FIXTURE_ATTESTATION_INVALID');
    attestationOwners.add(fact.owner_user_id);attestationRequests.add(fact.source_request_id);
    attestationVehicles.add(fact.vehicle_id);
    const existing=requests.get(fact.source_request_id);
    if(fact.source_kind==='EXISTING_OWNERSHIP'&&(!existing||existing.subject_type!=='VEHICLE'
      ||existing.subject_id!==vehicle.id||existing.verification_type!=='VEHICLE_OWNERSHIP'||existing.status!=='APPROVED'
      ||existing.submitted_by!==fact.owner_user_id||existing.reviewed_by!==adminKey))throw new Error('LOCAL_AUTHORITY_FIXTURE_SOURCE_MISMATCH');
    if(fact.source_kind==='FICTIONAL_OWNERSHIP'&&existing)throw new Error('LOCAL_AUTHORITY_FIXTURE_SOURCE_ALREADY_EXISTS');
    const request={...existing,id:fact.source_request_id,subject_type:'VEHICLE',subject_id:vehicle.id,
      related_vehicle_id:null,verification_type:'VEHICLE_OWNERSHIP',expires_on:null,
      document_name:'FICTIONAL local ownership test evidence',file_path:`supabase://verification/${authorityFixtureStoragePath(fact.source_request_id,vehicle.id)}`,
      original_name:'fictional-local-ownership.pdf',mime_type:'application/pdf',status:'APPROVED',
      submitted_by:fact.owner_user_id,reviewed_by:adminKey,review_note:reviewNote,
      submitted_at:existing?.submitted_at||now,reviewed_at:now};
    requests.set(request.id,request);
  }
  if(providerOwners.size!==attestationOwners.size||[...providerOwners].some(id=>!attestationOwners.has(id))){
    throw new Error('LOCAL_AUTHORITY_FIXTURE_PROVIDER_ALLOWLIST_MISMATCH');
  }
  if(reviewEveryVehicle){
    const examplesWithOwnedVehicles=new Set(manifest.attestations.filter(fact=>fact.source_kind==='EXISTING_OWNERSHIP').map(fact=>fact.owner_user_id));
    for(const profile of profiles.values())profile.transporter_account_type=examplesWithOwnedVehicles.has(profile.user_id)?'OWNER_OPERATOR':'SELF_MANAGED_DRIVER';
  }
  const drivingOwners=new Set([...profiles.values()].map(profile=>profile.user_id));
  tables.users=tables.users.map(user=>({...user,drives_truck:drivingOwners.has(user.id)}));
  // The normal publication command moves only the explicitly listed fixture
  // trucks to LIVE after the files and exact relationship reviews exist.
  tables.vehicles=tables.vehicles.map(vehicle=>({...vehicle,publication_status:'DRAFT'}));
  // This plan creates new local fixture pages after the directory migration's one-time backfill.
  // Match the exact provider of a reviewed vehicle. An authored opt-out stays private.
  for(const page of tables.company_pages||[]){
    const hasReviewedVehicle=tables.vehicles.some(vehicle=>
      (vehicle.organization_id??null)===(page.organization_id??null)
      &&(vehicle.provider_profile_id??null)===(page.provider_profile_id??null));
    page.directory_listed=Number(page.published)===1 && hasReviewedVehicle
      && (page.directory_listed===undefined || Number(page.directory_listed)===1);
  }
  tables.verification_requests=[...requests.values()];
  const plan={tables,adminId:adminKey,attestations:structuredClone(attestations),
    liveVehicles:manifest.live_vehicle_ids.map(id=>({vehicleId:id,ownerId:ownerFor(vehicles.get(id))}))};
  preparedPlans.add(plan);return plan;
}

export function fictionalOwnershipPdf({owner_user_id,vehicle_id}){
  const escape=value=>String(value).replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
  const lines=['FICTIONAL LOCAL TEST EVIDENCE','NOT LEGAL OWNERSHIP PROOF',
    `Synthetic provider: ${owner_user_id}`,`Synthetic truck: ${vehicle_id}`,
    'Only for disposable Loadgistic local workflow tests.'];
  const stream=`BT /F1 16 Tf 40 740 Td ${lines.map((line,index)=>`${index?'0 -28 Td ':''}(${escape(line)}) Tj`).join('\n')} ET\n`;
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`];
  let pdf='%PDF-1.4\n';const offsets=[0];
  for(let index=0;index<objects.length;index++){offsets.push(Buffer.byteLength(pdf));pdf+=`${index+1} 0 obj\n${objects[index]}\nendobj\n`;}
  const xref=Buffer.byteLength(pdf);
  pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset=>`${String(offset).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

function verifyClient(client,url){
  const expected=assertLocalAuthorityFixtureTarget(url);
  if(assertLocalAuthorityFixtureTarget(client.supabaseUrl)!==expected)throw new Error('LOCAL_AUTHORITY_FIXTURE_CLIENT_MISMATCH');
}
async function verifyAdmin(client,plan,mapUuid){
  if(!preparedPlans.has(plan))throw new Error('LOCAL_AUTHORITY_FIXTURE_MANIFEST_INVALID');
  const id=mapUuid(plan.adminId);
  const {data,error}=await client.auth.admin.getUserById(id);
  if(error||data?.user?.id!==id||data.user.app_metadata?.fixture_source!==source
    ||data.user.user_metadata?.fixture_key!==adminKey)throw new Error('LOCAL_AUTHORITY_FIXTURE_ADMIN_MISMATCH');
  const profile=await client.from('profiles').select('id,role,active').eq('id',id).maybeSingle();
  if(profile.error||profile.data?.id!==id||profile.data.role!=='ADMIN'||profile.data.active!==true)throw new Error('LOCAL_AUTHORITY_FIXTURE_ADMIN_MISMATCH');
  return id;
}

export async function uploadAuthorityFixtureDocuments(client,url,plan,mapUuid){
  verifyClient(client,url);await verifyAdmin(client,plan,mapUuid);
  for(const fact of plan.attestations){
    const storagePath=authorityFixtureStoragePath(fact.source_request_id,fact.vehicle_id);
    const bytes=fictionalOwnershipPdf(fact);
    const bucket=client.storage.from('verification');
    const upload=await bucket.upload(storagePath,bytes,{contentType:'application/pdf',upsert:true});
    if(upload.error)throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_UPLOAD_FAILED');
    const download=await bucket.download(storagePath);
    if(download.error||!download.data)throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_VERIFY_FAILED');
    const actual=Buffer.from(await download.data.arrayBuffer());
    if(!crypto.timingSafeEqual(crypto.createHash('sha256').update(bytes).digest(),crypto.createHash('sha256').update(actual).digest())){
      throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_VERIFY_FAILED');
    }
  }
  verifiedFiles.set(plan,client);
}

export async function confirmAuthorityFixtureReviews(client,url,plan,mapUuid){
  verifyClient(client,url);const actor=await verifyAdmin(client,plan,mapUuid);
  if(verifiedFiles.get(plan)!==client)throw new Error('LOCAL_AUTHORITY_FIXTURE_FILES_REQUIRED');
  for(const fact of plan.attestations){
    const requestId=mapUuid(fact.source_request_id),vehicleId=mapUuid(fact.vehicle_id);
    const context=await client.rpc('managed_provider_authority_review_context',{actor_user_id:actor,requested_request_ids:[requestId]});
    const row=context.data?.[0];const vehicle=plan.tables.vehicles.find(item=>item.id===fact.vehicle_id);
    if(context.error||context.data?.length!==1||row?.requestId!==requestId||row.vehicleId!==vehicleId
      ||row.providerId!==mapUuid(vehicle.organization_id||vehicle.provider_profile_id)
      ||row.providerKind!==(vehicle.organization_id?'ORGANIZATION':'PROVIDER_PROFILE')
      ||!row.supportedFacts?.includes('OWNERSHIP')||!/^[0-9a-f]{64}$/.test(row.contextRevision||''))throw new Error('LOCAL_AUTHORITY_FIXTURE_CONTEXT_MISMATCH');
    const review=await client.rpc('confirm_provider_vehicle_authority',{actor_user_id:actor,request_id:requestId,
      command:{fact_kind:'OWNERSHIP',holder_basis:null,expires_on:null,review_note:reviewNote,context_revision:row.contextRevision}});
    if(review.error||typeof review.data!=='string')throw new Error('LOCAL_AUTHORITY_FIXTURE_REVIEW_FAILED');
  }
  // Consent belongs to these synthetic existing-content cases only. Real and
  // freshly registered users retain the normal interactive consent workflow.
  for(const ownerId of new Set(plan.liveVehicles.map(vehicle=>vehicle.ownerId))){
    const accepted=await client.rpc('accept_content_policy',{actor_user_id:mapUuid(ownerId),policy_version:'2026-10-09'});
    if(accepted.error)throw new Error('LOCAL_AUTHORITY_FIXTURE_POLICY_FAILED');
  }
  for(const vehicle of plan.liveVehicles){
    const result=await client.rpc('set_provider_vehicle_publication',{actor_user_id:mapUuid(vehicle.ownerId),
      target_vehicle_id:mapUuid(vehicle.vehicleId),requested_state:'LIVE'});
    if(result.error||result.data?.vehicleId!==mapUuid(vehicle.vehicleId)||result.data?.state!=='LIVE')throw new Error('LOCAL_AUTHORITY_FIXTURE_PUBLICATION_FAILED');
  }
}

// This is an in-place refresh for the same authored local vehicles as the
// full fixture importer. Preserve existing reviews, publication and grants.
export async function refreshLocalFixtureVehicleAuthority(client,url,plan,mapUuid){
  verifyClient(client,url);
  const actor=await verifyAdmin(client,plan,mapUuid);
  const expected=new Map(plan.tables.vehicles.map(vehicle=>[mapUuid(vehicle.id),vehicle]));
  const {data,error}=await client.from('vehicles').select('id,organization_id,provider_profile_id,active,publication_status')
    .in('id',[...expected.keys()]);
  if(error||data?.length!==expected.size||data.some(vehicle=>{
    const sourceVehicle=expected.get(vehicle.id);
    return !sourceVehicle||vehicle.organization_id!==mapUuid(sourceVehicle.organization_id)||
      vehicle.provider_profile_id!==mapUuid(sourceVehicle.provider_profile_id);
  }))throw new Error('LOCAL_AUTHORITY_FIXTURE_VEHICLE_SCOPE_CHANGED');
  for(const profile of plan.tables.provider_profiles){
    // This scope is a checked-in example linked to a fixture-tagged Auth ID.
    const {data:changed,error:failed}=await client.from('provider_profiles')
      .update({transporter_account_type:profile.transporter_account_type}).eq('id',mapUuid(profile.id))
      .eq('user_id',mapUuid(profile.user_id)).neq('transporter_account_type',profile.transporter_account_type).select('id');
    if(failed||changed.length>1)throw new Error('LOCAL_AUTHORITY_FIXTURE_PROFILE_CHANGED');
  }
  const active=data.filter(vehicle=>vehicle.active&&vehicle.publication_status==='LIVE');
  const statuses=new Map();
  for(let offset=0;offset<active.length;offset+=100){
    const {data:rows,error:failed}=await client.rpc('provider_vehicle_authority_states',{
      requested_vehicle_ids:active.slice(offset,offset+100).map(vehicle=>vehicle.id)
    });
    if(failed||rows?.length!==Math.min(active.length-offset,100))throw new Error('LOCAL_AUTHORITY_FIXTURE_STATES_FAILED');
    for(const row of rows)statuses.set(row.vehicleId,row.authority);
  }
  let refreshed=0;
  for(const fact of plan.attestations){
    const vehicleId=mapUuid(fact.vehicle_id),state=statuses.get(vehicleId);
    if(!state||state.externallyShareable||state.ownership.verified||state.permission.verified||state.operatingLicence.verified)continue;
    const ownerId=mapUuid(fact.owner_user_id),requestId=mapUuid('taxonomy-authority-'+fact.vehicle_id);
    const objectPath=authorityFixtureStoragePath(requestId,vehicleId);
    const bucket=client.storage.from('verification');
    const stored=await bucket.upload(objectPath,fictionalOwnershipPdf(fact),{contentType:'application/pdf',upsert:true});
    if(stored.error)throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_UPLOAD_FAILED');
    const source={id:requestId,subject_type:'VEHICLE',subject_id:vehicleId,related_vehicle_id:null,
      verification_type:'VEHICLE_OWNERSHIP',expires_on:null,document_name:'FICTIONAL local ownership test evidence',
      storage_path:`supabase://verification/${objectPath}`,original_name:'fictional-local-ownership.pdf',mime_type:'application/pdf',
      status:'APPROVED',submitted_by:ownerId,reviewed_by:actor,review_note:reviewNote,reviewed_at:new Date().toISOString()};
    const created=await client.from('verification_requests').upsert(source,{onConflict:'id',ignoreDuplicates:true});
    if(created.error)throw new Error('LOCAL_AUTHORITY_FIXTURE_SOURCE_FAILED',{cause:created.error});
    const context=await client.rpc('managed_provider_authority_review_context',{actor_user_id:actor,requested_request_ids:[requestId]});
    const row=context.data?.[0],vehicle=expected.get(vehicleId);
    if(context.error||context.data?.length!==1||row?.vehicleId!==vehicleId||
      row.providerId!==mapUuid(vehicle.organization_id||vehicle.provider_profile_id)||
      row.providerKind!==(vehicle.organization_id?'ORGANIZATION':'PROVIDER_PROFILE')||
      !row.supportedFacts?.includes('OWNERSHIP')||!/^[a-f0-9]{64}$/.test(row.contextRevision||'')){
      throw new Error('LOCAL_AUTHORITY_FIXTURE_CONTEXT_MISMATCH');
    }
    const reviewed=await client.rpc('confirm_provider_vehicle_authority',{actor_user_id:actor,request_id:requestId,command:{
      fact_kind:'OWNERSHIP',holder_basis:null,expires_on:null,review_note:reviewNote,context_revision:row.contextRevision
    }});
    if(reviewed.error||typeof reviewed.data!=='string')throw new Error('LOCAL_AUTHORITY_FIXTURE_REVIEW_FAILED',{cause:reviewed.error});
    refreshed++;
  }
  return refreshed;
}
