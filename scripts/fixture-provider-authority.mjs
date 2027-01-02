import crypto from 'node:crypto';
import {FREIGHT_EXAMPLE_REPLACEMENTS} from './freight-vehicle-catalog.mjs';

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

export function fictionalOwnershipPdf({owner_user_id,vehicle_id,modelLabel=''}){
  const escape=value=>String(value).replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
  const lines=['FICTIONAL LOCAL TEST EVIDENCE','NOT LEGAL OWNERSHIP PROOF',
    `Synthetic provider: ${owner_user_id}`,`Synthetic truck: ${vehicle_id}`,
    ...(modelLabel?[`Fixture vehicle: ${modelLabel}`]:[]),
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

// Only replace lost fictional fleet evidence. Personal exemptions, unreviewed
// vehicles, declined proofs and other activity belong to the normal workflow.
function fleetReplacements(plan,mapUuid,actor){
  const rows=[];
  for(const replacement of FREIGHT_EXAMPLE_REPLACEMENTS){
    if(replacement.scope!=='local')continue;
    const {key,expected,next}=replacement;
    const vehicle=plan.tables.vehicles.find(row=>row.id===key);
    if(!vehicle?.organization_id||vehicle.provider_profile_id||
       (expected.make===next.make&&expected.model===next.model))continue;
    const fact=plan.attestations.find(row=>row.vehicle_id===key);
    const id=mapUuid(key);
    if(!fact||replacement.vehicle_ids[0]!==id)throw new Error('LOCAL_AUTHORITY_FIXTURE_REPLACEMENT_MISMATCH');
    const legacy=mapUuid('taxonomy-authority-'+key);
    rows.push({key,id,actor,owner:mapUuid(fact.owner_user_id),organization:mapUuid(vehicle.organization_id),
      number:replacement.platform_number,previous:expected,desired:next,
      sources:{
        [mapUuid(fact.source_request_id)]:authorityFixtureStoragePath(fact.source_request_id,key),
        [legacy]:authorityFixtureStoragePath(legacy,id)
      }});
  }
  return rows;
}

// Recheck the same facts under row locks after the exact catalogue write.
// Substituting only make/model in the fingerprint preserves the old binding
// to the plate and use basis. Never transfer a review to another vehicle.
function replacementCandidates(bindings,quote){
  return `select b, v.id, r.submitted_by, r.reviewed_by,
    public.provider_vehicle_authority_identity(jsonb_populate_record(v,b->'desired')) as identity
    from jsonb_array_elements(${quote(JSON.stringify(bindings))}::jsonb) b
    join public.vehicles v on v.id=(b->>'id')::uuid and v.organization_id=(b->>'organization')::uuid
    join public.provider_vehicle_authority_reviews a on a.vehicle_id=v.id and a.organization_id=v.organization_id
    join public.verification_requests r on r.id=a.source_request_id and r.subject_id=v.id
    where v.active and v.publication_status='LIVE' and v.provider_profile_id is null
     and v.platform_number=b->>'number' and public.capacity_example_account(v.organization_id,null)
     and (to_jsonb(v) @> (b->'previous') or to_jsonb(v) @> (b->'desired'))
     and exists(select from public.organization_members m join auth.users u on u.id=m.user_id
       where m.organization_id=v.organization_id and m.membership_role='OWNER' and m.user_id=r.submitted_by
        and u.deleted_at is null and u.raw_app_meta_data->>'fixture_source'='loadgistic')
     and r.subject_type='VEHICLE' and r.verification_type='VEHICLE_OWNERSHIP'
     and r.status='APPROVED' and r.expires_on is null and r.reviewed_by=(b->>'actor')::uuid
     and r.submitted_by=(b->>'owner')::uuid and r.review_note=${quote(reviewNote)}
     and r.storage_path='supabase://verification/' || (b->'sources'->>r.id::text)
     and a.fact_kind='OWNERSHIP' and a.reviewed_by=r.reviewed_by and a.review_note=r.review_note
     and a.revoked_at is null and a.expires_on is null
     and a.vehicle_identity_digest=public.provider_vehicle_authority_identity(jsonb_populate_record(v,b->'previous'))
     and not exists(select from public.provider_vehicle_authority_reviews other where other.vehicle_id=v.id and other.id<>a.id)
     and not exists(select from public.verification_requests other where other.id<>r.id
       and ((other.subject_type='VEHICLE' and other.subject_id=v.id)
         or (other.subject_type='PROVIDER_PROFILE' and other.related_vehicle_id=v.id))
       and other.verification_type in ('VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE','VEHICLE_OWNERSHIP'))`;
}

export async function prepareLocalFixtureAuthorityRefresh(client,url,plan,mapUuid,database,quote){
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
  const bindings=fleetReplacements(plan,mapUuid,actor);
  const matches=JSON.parse(database(`select coalesce(jsonb_object_agg(id,identity),'{}')
    from (${replacementCandidates(bindings,quote)}) eligible;`));
  const pending=bindings.filter(row=>Object.hasOwn(matches,row.id));
  if(!pending.length)return '';
  for(const row of pending){
    row.identity=matches[row.id];
    if(!/^[a-f0-9]{64}$/.test(row.identity))throw new Error('LOCAL_AUTHORITY_FIXTURE_IDENTITY_MISMATCH');
    row.request=mapUuid('catalogue-authority-'+row.key+'-'+row.identity);
    const objectPath=authorityFixtureStoragePath(row.request,row.id);
    row.storage='supabase://verification/'+objectPath;
    const fact=plan.attestations.find(f=>f.vehicle_id===row.key);
    const bytes=fictionalOwnershipPdf({...fact,modelLabel:row.desired.label});
    const bucket=client.storage.from('verification');
    let file=await bucket.download(objectPath);
    if(file.error){
      const stored=await bucket.upload(objectPath,bytes,{contentType:'application/pdf',upsert:false});
      if(stored.error)throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_UPLOAD_FAILED');
      file=await bucket.download(objectPath);
    }
    if(file.error||!file.data||!bytes.equals(Buffer.from(await file.data.arrayBuffer()))){
      throw new Error('LOCAL_AUTHORITY_FIXTURE_FILE_VERIFY_FAILED');
    }
  }
  // A failure in the standard review RPC rolls back the request and the
  // catalogue together. A retry reuses only the byte-verified private PDF.
  return `
do $local_authority$
declare candidate record; request_id uuid; revision text;
begin
  for candidate in ${replacementCandidates(pending,quote)}
    and to_jsonb(v) @> (b->'desired')
    and public.provider_vehicle_authority_identity(v)=b->>'identity'
    order by v.id for update of v,a,r loop
    request_id:=(candidate.b->>'request')::uuid;
    insert into public.verification_requests(id,subject_type,subject_id,verification_type,document_name,
      storage_path,original_name,mime_type,status,submitted_by,reviewed_by,review_note,reviewed_at)
    values(request_id,'VEHICLE',candidate.id,'VEHICLE_OWNERSHIP','FICTIONAL local ownership test evidence',
      candidate.b->>'storage','fictional-local-ownership.pdf','application/pdf','APPROVED',
      candidate.submitted_by,candidate.reviewed_by,${quote(reviewNote)},now());
    revision:=public.managed_provider_authority_review_context(candidate.reviewed_by,array[request_id])->0->>'contextRevision';
    perform public.confirm_provider_vehicle_authority(candidate.reviewed_by,request_id,
      jsonb_build_object('fact_kind','OWNERSHIP','review_note',${quote(reviewNote)},'context_revision',revision));
    if not exists(select from public.current_provider_vehicle_authority_rows a
        where a.vehicle_id=candidate.id and a.source_request_id=request_id) then
      raise exception 'LOCAL_AUTHORITY_FIXTURE_REVIEW_FAILED';
    end if;
  end loop;
end $local_authority$;
`;
}
