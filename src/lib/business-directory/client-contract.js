// Public/client projection only. Never reuse the private review-center payload here.
export const businessDocumentTypes=['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'];
export const businessDocumentLabel=type=>({IDENTITY:'Business owner National ID',BUSINESS_LICENSE:'Business license',BUSINESS_ADDRESS:'Business location proof'})[type]||'Document';
export const businessDocumentState=badge=>badge.verified?'Loadgistic reviewed':badge.expired?'Expired':'Not reviewed';
export function businessDocumentExpired(expiresOn,today=new Date().toISOString().slice(0,10)){
 return Boolean(expiresOn&&expiresOn.slice(0,10)<today);
}
export function businessDocumentRequestState(request){
 if(request.stale)return 'Account details changed';
 if(['PENDING','APPROVED'].includes(request.status)&&businessDocumentExpired(request.expiresOn))return 'Expired';
 return {PENDING:'Awaiting review',APPROVED:'Loadgistic reviewed',MORE_INFO:'More information requested',REJECTED:'Not approved'}[request.status];
}
// A pending renewal is a second fact alongside the currently effective
// approval. Never derive that approval from a historical request.
export function businessDocumentRenewal(view,type,today=new Date().toISOString().slice(0,10)){
 if(!view?.canManage)return null;
 const badge=view.documents.find(item=>item.type===type);
 const expiresOn=badge?.expiresOn;
 if(!badge?.verified||badge.expired||!expiresOn||expiresOn<today||expiresOn>='9999-12-31')return null;
 const day=new Date(expiresOn+'T00:00:00Z');
 if(!Number.isFinite(day.valueOf())||day.toISOString().slice(0,10)!==expiresOn)return null;
 day.setUTCDate(day.getUTCDate()+1);
 // Owner requests are sorted newest first. A superseded request must not
 // hide a later approval or expose a stale note.
 const latest=view.requests.find(r=>r.type===type&&!r.stale&&!businessDocumentExpired(r.expiresOn,today));
 const request=latest?.status==='PENDING'||(latest?.expiresOn>expiresOn&&['MORE_INFO','REJECTED'].includes(latest.status))?latest:null;
 return {type,expiresOn,min:day.toISOString().slice(0,10),pending:request?.status==='PENDING',request};
}
export function businessDocumentReview({documents,requests},type,today=new Date().toISOString().slice(0,10)){
 const document=documents.find(badge=>badge.type===type);
 if(document?.verified&&!document.expired&&!businessDocumentExpired(document.expiresOn,today))return {label:'Approved',request:null};
 const submissions=requests.filter(request=>request.type===type);
 const active=submissions.filter(request=>!request.stale);
 const current=active.filter(request=>!businessDocumentExpired(request.expiresOn,today));
 const pending=current.find(request=>request.status==='PENDING');
 if(pending)return {label:'Awaiting review',request:pending};
 const latest=current.reduce((newest,request)=>!newest||Date.parse(request.submittedAt)>Date.parse(newest.submittedAt)?request:newest,null);
 if(latest?.status==='MORE_INFO')return {label:'More information requested',request:latest};
 if(latest?.status==='REJECTED')return {label:'Not approved',request:latest};
 if(document?.expired||document?.verified&&businessDocumentExpired(document.expiresOn,today)||active.some(request=>businessDocumentExpired(request.expiresOn,today)))return {label:'Expired',request:null};
 if(submissions.some(request=>request.stale))return {label:'Account details changed',request:null};
 return {label:'Required',request:null};
}
export function businessVerificationReview(view,today=new Date().toISOString().slice(0,10)){
 const requirements=businessDocumentTypes.map(type=>({type,...businessDocumentReview(view,type,today)}));
 return {approved:requirements.every(item=>item.label==='Approved'),requirements};
}
// Retained for older direct readers; activation now assesses all three types.
export function businessLicenceReview(view,today){return businessDocumentReview(view,'BUSINESS_LICENSE',today);}
const invalid=()=>new Error('Could not load workspace details. Please try again.');
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const text=(value,max)=>typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
const optionalText=(value,max)=>value===null||text(value,max);
const note=value=>typeof value==='string'&&value.length<=2000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
const date=value=>value===null||typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(value)&&Number.isFinite(Date.parse(value));
const handle=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9_-]{1,63}$/.test(value);
function badges(value){
 if(!Array.isArray(value)||value.length!==3||new Set(value.map(row=>row?.type)).size!==3||value.some(row=>!exact(row,['type','verified','expired','reviewedAt','expiresOn'])||!businessDocumentTypes.includes(row.type)||typeof row.verified!=='boolean'||typeof row.expired!=='boolean'||row.verified&&row.expired||!date(row.reviewedAt)||!date(row.expiresOn)))throw invalid();
 return value;
}
function identity(value){return uuid(value.id)&&text(value.name,140)&&!!value.name.trim()&&handle(value.handle)&&optionalText(value.managerName,100);}
function documentRequests(items,workspaceId,max){
 if(!Array.isArray(items)||items.length>max)throw invalid();
 for(const item of items){if(!exact(item,['id','subjectId','subjectKind','name','type','status','submittedAt','reviewedAt','expiresOn','note','stale','hasFile'])||!uuid(item.id)||item.subjectId!==workspaceId||item.subjectKind!=='BUSINESS_WORKSPACE'||!text(item.name,150)||!businessDocumentTypes.includes(item.type)||!['PENDING','APPROVED','MORE_INFO','REJECTED'].includes(item.status)||!item.submittedAt||!date(item.submittedAt)||!date(item.reviewedAt)||!date(item.expiresOn)||!note(item.note)||typeof item.stale!=='boolean'||typeof item.hasFile!=='boolean')throw invalid();}
 if(new Set(items.map(item=>item.id)).size!==items.length)throw invalid();
}
export function parseBusinessDirectoryPage(value){
 if(!exact(value,['items','total','page','pageSize','pageCount'])||!Array.isArray(value.items)||value.items.length>12||value.pageSize!==12||!Number.isSafeInteger(value.total)||value.total<0||!Number.isSafeInteger(value.page)||value.page<1||!Number.isSafeInteger(value.pageCount)||value.pageCount<1)throw invalid();
 const fields=['id','name','handle','kind','city','managerName','documents'];
 for(const item of value.items){
  if(exact(item,['id','name','handle','kind','example'])&&item.kind==='BROKER'&&
     typeof item.example==='boolean'&&identity({...item,managerName:null}))continue;
  const marked=plain(item)&&Object.hasOwn(item,'example');
  if(!exact(item,marked?[...fields,'example']:fields)||(marked&&typeof item.example!=='boolean')||
   !identity(item)||!['BROKER','SHIPPER','RECEIVER'].includes(item.kind)||!optionalText(item.city,100))throw invalid();
  badges(item.documents);
 }
 if(new Set(value.items.map(item=>item.id)).size!==value.items.length)throw invalid();
 return value;
}
export function parseBusinessDocuments(value,workspaceId,canManage){
 if(!exact(value,['id','workspaceId','name','handle','managerName','canManage','documents','subjects','requests'])||!identity(value)||value.id!==workspaceId||value.workspaceId!==workspaceId||value.canManage!==canManage||!Array.isArray(value.subjects)||value.subjects.length>1||!Array.isArray(value.requests)||value.requests.length>500||!canManage&&(value.subjects.length||value.requests.length))throw invalid();
 badges(value.documents);
 for(const subject of value.subjects){if(!exact(subject,['id','kind','name','allowedTypes','pending','badges','vehicles'])||subject.id!==workspaceId||subject.kind!=='BUSINESS_WORKSPACE'||subject.name!==value.name||!Array.isArray(subject.allowedTypes)||subject.allowedTypes.some(type=>!businessDocumentTypes.includes(type))||new Set(subject.allowedTypes).size!==subject.allowedTypes.length||!Number.isSafeInteger(subject.pending)||subject.pending<0||!Array.isArray(subject.vehicles)||subject.vehicles.length)throw invalid();badges(subject.badges);}
 documentRequests(value.requests,workspaceId,500);
 return value;
}
export function parseBusinessDocumentHistory(value,workspaceId,page){
 if(!exact(value,['workspaceId','page','hasNext','requests'])||value.workspaceId!==workspaceId||value.page!==page||!Number.isInteger(page)||page<1||page>9999||typeof value.hasNext!=='boolean')throw invalid();
 documentRequests(value.requests,workspaceId,10);
 if(value.hasNext&&value.requests.length!==10)throw invalid();
 return value;
}
