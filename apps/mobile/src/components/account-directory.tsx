import {useCallback,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import type {AccountDirectoryPage,DirectoryAccount} from '../../../../src/lib/account-directory';
import {networkTrackingHref} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {partnerApiPath,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {parseConnectionsPage} from '../api/connections';
import {useLanguage} from '../localization/provider';
import {ActionLink} from './action-link';
import {AppIcon} from './app-icon';
import {ConfirmationButton} from './confirmation-button';
import {Button,Card,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type ViewKind='FIND'|'CONNECTIONS';
const kindLabels:Record<DirectoryAccount['kind'],string>={ORGANIZATION:'Transport Provider',PROVIDER_PROFILE:'Transport Provider',BUSINESS:'Business account',DRIVER:'Fleet driver'};
const statusLabels:Record<NonNullable<DirectoryAccount['statusBadge']>,string>={TRANSPORT_PROVIDER:'Transport Provider',FLEET_PROVIDER:'Fleet provider',OWNER_OPERATED:'Owner-operated',LICENSED_OPERATOR:'Licence holder',SELF_MANAGED:'Self-managed',ACCOUNT_MANAGED:'Account-managed',FLEET_DRIVER:'Fleet driver'};
function errorMessage(problem:unknown){return problem instanceof Error?problem.message:'Could not load connections. Try again.';}
export function AccountDirectoryNative({view,onShareVehicles,workspace,initialQuery='',fromPartnersSheet=false,active:visible=true}:{initialQuery?:string;workspace?:PartnerWorkspace;view:ViewKind;onShareVehicles?:()=>void;fromPartnersSheet?:boolean;active?:boolean}){
 const account=useAccount(),{t}=useLanguage(),request=account.request;
 const [query,setQuery]=useState(initialQuery),[page,setPage]=useState(1),[result,setResult]=useState<AccountDirectoryPage|null>(null),
  [connectionPage,setConnectionPage]=useState<ReturnType<typeof parseConnectionsPage>|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),
  [busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[refreshRequired,setRefreshRequired]=useState(false),[version,setVersion]=useState(0),[historyOpen,setHistoryOpen]=useState(false);
 const actionLock=useRef(false),pendingNotice=useRef(''),requestVersion=useRef(0);
 useFocusEffect(useCallback(()=>{
  if(!visible)return;
  let focused=true;
  const current=()=>focused&&version===requestVersion.current;
  setBusy(true);setError('');
  const timer=setTimeout(()=>{if(!current())return;void(async()=>{
   try{
    if(view==='FIND'){
     const value=await request(partnerApiPath(`/api/account-directory?${new URLSearchParams({q:query.trim(),page:String(page)})}`,workspace)) as AccountDirectoryPage;
     if(!Array.isArray(value?.items))throw Error('Could not load connections. Try again.');
     if(current())setResult(value);
    }else{
     const value=parseConnectionsPage(await request(partnerApiPath(`/api/account-connections?page=${page}`,workspace)),page,8);
     if(current())setConnectionPage(value);
    }
    if(current()){setRefreshRequired(false);if(pendingNotice.current){setNotice(pendingNotice.current);pendingNotice.current='';}}
   }catch(problem){if(current()){
    if(problem instanceof ApiError&&[401,403,404,410].includes(problem.status)){setConnectionPage(null);setResult(null);setNotice('');pendingNotice.current='';}
    setError(errorMessage(problem));
   }}
   finally{if(current())setBusy(false);}
  })();},view==='FIND'?300:0);
  return()=>{focused=false;clearTimeout(timer);};
 },[visible,view,query,page,version,request,workspace]));
 function requestRefresh(){setVersion(++requestVersion.current);}
 async function save(body:Record<string,string>){
  if(actionLock.current||busy||refreshRequired)return;actionLock.current=true;setSaving(true);setError('');setNotice('');
  try{
   const change=await request(partnerApiPath('/api/account-connections',workspace),body) as {status?:string;id?:string};
   if(!change?.id||!change.status||!['PENDING','ACCEPTED','DECLINED','REVOKED','CANCELLED'].includes(change.status)||body.action==='DECIDE'&&change.id!==body.id)throw Error('Could not confirm this change. Refresh before retrying.');
   const message=change.status==='ACCEPTED'?'Connected':change.status==='REVOKED'?'Disconnected':change.status==='PENDING'?'Request sent':'Request updated.';
   pendingNotice.current=t(message);
   setRefreshRequired(true);
   requestRefresh();
  }catch(problem){
   setRefreshRequired(true);
   if(problem instanceof ApiError&&[401,403,404,410].includes(problem.status)){setConnectionPage(null);setResult(null);}
   setError(errorMessage(problem));
  }
  finally{actionLock.current=false;setSaving(false);}
 }
 function updateQuery(value:string){setQuery(value);setPage(1);setResult(null);}
 function changePage(next:number){setBusy(true);setResult(null);setConnectionPage(null);setPage(next);}
 const connections=connectionPage?.items||[];
 const active=connections.filter(item=>['PENDING','ACCEPTED'].includes(item.status));
 const history=connections.filter(item=>!['PENDING','ACCEPTED'].includes(item.status));
 const pagination=view==='FIND'?result:connectionPage;
 const locked=busy||saving||refreshRequired;
 return <View style={styles.body}>
  {!!notice&&<Copy>{notice}</Copy>}<ErrorText message={error}/>{!!error&&<Button secondary message="Retry" onPress={requestRefresh}/>}
  {view==='FIND'?<>
   <Field message="Find transport accounts" value={query} onChangeText={updateQuery} placeholder={t('Account name, first name or @handle')} autoCapitalize="none" autoCorrect={false} maxLength={120}/>
   {!!query&&<Button secondary message="Clear search" onPress={()=>updateQuery('')}/>}
   {busy&&<LoadingSkeleton layout="list"/>}{!busy&&result&&!result.items.length&&<Copy message="No accounts match this search."/>}
   {result?.items.map(item=><Card key={`${item.kind}:${item.id}`}><View style={styles.head}><View style={styles.mark}><AppIcon name={item.kind==='BUSINESS'?'profile':item.kind==='DRIVER'?'user':'truck'} size={21} color={palette.blue}/></View><View style={styles.identity}><Text style={styles.kind}>{t(kindLabels[item.kind])}</Text><Text style={styles.name}>{item.name}</Text>{!!item.handle&&<Text style={styles.handle}>@{item.handle}</Text>}</View></View>{item.statusBadge&&item.statusBadge!=='TRANSPORT_PROVIDER'&&item.statusBadge!=='FLEET_DRIVER'?<View style={styles.badge}><Text style={styles.badgeText}>{t(statusLabels[item.statusBadge])}</Text></View>:null}{!!item.managerName&&<Copy>{t('Account manager')} · {item.managerName}</Copy>}{!!item.city&&<Copy>{item.city}</Copy>}{item.networkSize!==null&&<Copy>{t('Vehicles in network')} · {item.networkSize}</Copy>}{item.connectionStatus?<Copy message={item.connectionStatus==='ACCEPTED'?'Connected':'Request pending'}/>:workspace?.permissions.team===false?null:<Button message="Request connection" disabled={locked} onPress={()=>{void save({kind:item.kind,targetId:item.id});}}/>}</Card>)}
  </>:<>
   {busy&&<LoadingSkeleton layout="list"/>}{!busy&&!error&&connectionPage?.total===0&&<Copy message="No connections"/>}
   {active.map(item=><Card key={item.id}><View style={styles.head}><AppIcon name={item.account.kind==='BUSINESS'?'users':'truck'} size={23} color={palette.blue}/><View style={styles.identity}><Text style={styles.kind}>{t(item.status==='ACCEPTED'?'Connected':item.direction==='INCOMING'?'Incoming request':'Request sent')}</Text><Text style={styles.name}>{item.account.name}</Text>{!!item.account.handle&&<Text style={styles.handle}>@{item.account.handle}</Text>}</View></View>
    {item.canManage&&item.status==='PENDING'&&item.direction==='INCOMING'&&<><Button message="Accept" disabled={locked} onPress={()=>{void save({action:'DECIDE',id:item.id,decision:'ACCEPT'});}}/><Button secondary message="Decline" disabled={locked} onPress={()=>{void save({action:'DECIDE',id:item.id,decision:'DECLINE'});}}/></>}
    {item.canManage&&item.status==='PENDING'&&item.direction==='OUTGOING'&&<Button secondary message="Cancel request" disabled={locked} onPress={()=>{void save({action:'DECIDE',id:item.id,decision:'CANCEL'});}}/>}
    {item.status==='ACCEPTED'&&account.session?.user.selectedBusinessWorkspace?.permissions.capacity&&item.account.handle&&['ORGANIZATION','PROVIDER_PROFILE'].includes(item.account.kind)?<ActionLink href={{pathname:'/',params:{view:'private',provider:item.account.handle,...(workspace?{workspace:workspace.id}:{}),...(fromPartnersSheet?{from:'partners'}:{})}}} push={fromPartnersSheet} message="Shared vehicles" icon="map"/>:null}
    {workspace?.permissions.tracking&&item.status==='ACCEPTED'&&['ORGANIZATION','PROVIDER_PROFILE'].includes(item.account.kind)?<ActionLink href={networkTrackingHref(true,{workspace:workspace.id,connection:item.id})} push={fromPartnersSheet} message="Open Tracking" icon="tracking"/>:null}
    {item.status==='ACCEPTED'&&onShareVehicles&&<Button secondary message="Share vehicles" onPress={onShareVehicles}/>}
    {item.status==='ACCEPTED'&&item.canManage&&<ConfirmationButton message="Disconnect" disabled={locked} title="Disconnect?" detail="Vehicle access shared through this connection will stop." cancel="Keep connection" confirm="Disconnect" onConfirm={()=>{void save({action:'DECIDE',id:item.id,decision:'REVOKE'});}}/>}
   </Card>)}
   {!!history.length&&<><Button secondary message={historyOpen?'Hide past requests':'Past requests'} onPress={()=>setHistoryOpen(!historyOpen)}/>{historyOpen&&history.map(item=><Card key={item.id}><View style={styles.head}><AppIcon name={item.account.kind==='BUSINESS'?'users':'truck'} size={23} color={palette.blue}/><View style={styles.identity}><Text style={styles.kind}>{t(item.status==='REVOKED'?'Disconnected':item.status==='DECLINED'?'Declined':'Cancelled')}</Text><Text style={styles.name}>{item.account.name}</Text>{!!item.account.handle&&<Text style={styles.handle}>@{item.account.handle}</Text>}</View></View></Card>)}</>}
  </>}
  {!!pagination&&pagination.pageCount>1&&<View style={styles.pager}><Button secondary message="Previous" disabled={locked||pagination.page===1} onPress={()=>changePage(pagination.page-1)}/><Text>{pagination.page} / {pagination.pageCount}</Text><Button secondary message="Next" disabled={locked||pagination.page>=pagination.pageCount} onPress={()=>changePage(pagination.page+1)}/></View>}
 </View>;
}
const styles=StyleSheet.create({body:{gap:14},head:{flexDirection:'row',gap:10,alignItems:'center'},mark:{width:42,height:42,borderRadius:10,backgroundColor:palette.blueSoft,alignItems:'center',justifyContent:'center'},identity:{flex:1,minWidth:0,gap:3},kind:{fontSize:12,fontWeight:'700',color:palette.blue},name:{fontSize:18,fontWeight:'700',color:palette.ink},handle:{fontSize:13,color:palette.muted},badge:{alignSelf:'flex-start',paddingHorizontal:9,paddingVertical:5,borderRadius:99,borderWidth:1,borderColor:'#b8ccf6',backgroundColor:palette.blueSoft},badgeText:{fontSize:12,fontWeight:'700',color:'#17468f'},pager:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}});
