const id='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const accountPath=new RegExp(`^/admin/operations/users/(?:${id}|@[a-z0-9][a-z0-9_-]{1,63})$`,'i');
const operationRecordPath=new RegExp(`^/admin/operations/(workspaces|trucks|drivers|tracking|capacity|routes)/${id}$`,'i');
export const adminAccountTasks=['overview','fleet','tracking','documents','support','businesses'];
export function adminAccountTask(value){return adminAccountTasks.includes(value)?value:'overview';}
export const adminAccountPageKeys=['businessPage','truckPage','trackingPage','documentPage','supportPage','devicePage'];
export const adminAccountPagePattern=/^(?:[1-9]\d{0,4}|100000)$/;
/** Presentation return only. The destination independently repeats Customers authority. */
export function adminAccountReturnPath(value){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(value))return null;
 try{
  const url=new URL(value,'https://account.invalid');
  if(url.origin!=='https://account.invalid'||!accountPath.test(url.pathname)||url.hash)return null;
  const params=new URLSearchParams();
  for(const [key,current] of url.searchParams){
   if(url.searchParams.getAll(key).length!==1)return null;
   if(key==='provider'){
    if(!current)continue;
    if(!new RegExp(`^(ORGANIZATION|PROVIDER_PROFILE):${id}$`,'i').test(current))return null;
   }else if(key==='task'){
    if(!adminAccountTasks.includes(current)||current==='overview')return null;
   }else if(key==='returnTo'){
    const parent=new URL(current,'https://account.invalid');
    if(parent.pathname!=='/admin/operations'||!adminOperationListReturnPath(current,'USERS'))return null;
   }else if(!adminAccountPageKeys.includes(key)||!adminAccountPagePattern.test(current))return null;
   params.set(key,current);
  }
  return url.pathname+(params.size?'?'+params:'');
 }catch{return null;}
}

/** A bounded record/list return that can retain an exact account or searched record context.
 * It grants no access: each destination and command authorizes independently. */
export function adminOperationReturnPath(value){
 return operationReturnPath(value,true);
}

function operationReturnPath(value,allowRelated){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(value))return null;
 try{
  const url=new URL(value,'https://account.invalid');
  if(url.origin!=='https://account.invalid'||url.hash)return null;
  if(accountPath.test(url.pathname))return adminAccountReturnPath(value);
  if(url.pathname==='/admin/operations'){
   const params=new URLSearchParams();
   for(const [key,current] of url.searchParams){
    if(url.searchParams.getAll(key).length!==1)return null;
    if(key==='view'&&!['USERS','WORKSPACES','TRUCKS','DRIVERS','TRACKING','CAPACITY','ROUTES'].includes(current))return null;
    else if(key==='page'&&!/^[1-9][0-9]{0,5}$/.test(current))return null;
    else if(key==='q'&&current.length>120)return null;
    else if(key==='panel'&&(current!=='appeals'||url.searchParams.get('view')!=='TRACKING'))return null;
    else if(!['view','page','q','panel'].includes(key))return null;
    params.set(key,current);
   }
   return url.pathname+(params.size?'?'+params:'');
  }
  const match=operationRecordPath.exec(url.pathname);
  if(!match)return null;
  const params=new URLSearchParams();
  for(const [key,current] of url.searchParams){
   if(url.searchParams.getAll(key).length!==1)return null;
   if(key==='kind'&&['ORGANIZATION','PROVIDER_PROFILE','CAPACITY_ROUTE','REGULAR_ROUTE'].includes(current))params.set(key,current);
   else if(key==='documentPage'&&['workspaces','trucks'].includes(match[1].toLowerCase())&&adminAccountPagePattern.test(current))params.set(key,current);
   else if(key==='returnTo'){
    const context=(match[1].toLowerCase()==='tracking'&&trackingReviewReturnPath(current))||adminAccountReturnPath(current)||adminOperationListReturnPath(current,match[1].toUpperCase())||(allowRelated&&adminRelatedRecordReturnPath(current));
    if(!context)return null;
    params.set(key,context);
   }
   else return null;
  }
  return url.pathname+(params.size?'?'+params:'');
 }catch{return null;}
}

/** Only a shipment record can return to the paged Trust queue. */
export function trackingReviewReturnPath(value) {
 return typeof value==='string'&&/^\/admin\/reviews\/tracking\?page=[1-9]\d{0,3}$/.test(value)?value:null;
}

/** One originating record with its own bounded inventory return. */
export function adminRelatedRecordReturnPath(value){
 const normalized=operationReturnPath(value,false);
 if(!normalized)return null;
 const url=new URL(normalized,'https://account.invalid'),match=operationRecordPath.exec(url.pathname);
 return match&&adminOperationListReturnPath(url.searchParams.get('returnTo'),match[1].toUpperCase())?normalized:null;
}

/** A record may return to its own searched inventory, never another view. */
export function adminOperationListReturnPath(value,view){
 if(typeof value!=='string'||typeof view!=='string')return null;
 try{
  const url=new URL(value,'https://account.invalid');
  return url.pathname==='/admin/operations'&&url.searchParams.get('view')===view?operationReturnPath(value,false):null;
 }catch{return null;}
}
