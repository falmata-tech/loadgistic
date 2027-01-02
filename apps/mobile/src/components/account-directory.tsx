import {useCallback,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Link,useFocusEffect} from 'expo-router';
import {transporterKindLabel} from '../../../../src/lib/transporter-kind.js';
import type {AccountDirectoryPage} from '../../../../src/lib/account-directory';
import {networkTrackingHref} from '../../../../src/lib/tracking-sessions/network-origin.js';
import {partnerApiPath,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {parseConnectionsPage} from '../api/connections';
import {useLanguage} from '../localization/provider';
import {ActionLink} from './action-link';
import {AppIcon} from './app-icon';
import {DedicatedVehicles,agreementLabel} from './dedicated-vehicles';
import {ConfirmationButton} from './confirmation-button';
import {Button,Card,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type ViewKind='FIND'|'CONNECTIONS';
function partnerKindLabel(account:{kind:string;operatingModel?:unknown}){
 if(account.kind==='BUSINESS')return 'Logistics team';
 if(account.kind==='UNAVAILABLE')return '';
 return transporterKindLabel(account.operatingModel??account.kind);
}
function errorMessage(problem:unknown){return problem instanceof Error?problem.message:'Could not load connections. Try again.';}
export function AccountDirectoryNative({view,onShareVehicles,workspace,initialQuery='',fromPartnersSheet=false,active:visible=true}:{initialQuery?:string;workspace?:PartnerWorkspace;view:ViewKind;onShareVehicles?:(target:{id:string;name:string})=>void;fromPartnersSheet?:boolean;active?:boolean}){
 const account=useAccount(),{t}=useLanguage(),request=account.request;
 const [query,setQuery]=useState(initialQuery),[page,setPage]=useState(1),[result,setResult]=useState<AccountDirectoryPage|null>(null),
  [connectionPage,setConnectionPage]=useState<ReturnType<typeof parseConnectionsPage>|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),
  [busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[refreshRequired,setRefreshRequired]=useState(false),[version,setVersion]=useState(0),[historyOpen,setHistoryOpen]=useState(false);
 const [agreementPartner,setAgreementPartner]=useState<{id:string;name:string}|null>(null);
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
     const roster=`/api/account-connections?page=${page}&transporterModel=1`;
     let response;
     try{response=await request(partnerApiPath(roster+'&agreements=1',workspace));}
     catch(problem){
      // Older servers reject the additional agreement summary flag.
      if(!(problem instanceof ApiError&&problem.status===400&&current()))throw problem;
      response=await request(partnerApiPath(roster,workspace));
     }
     const value=parseConnectionsPage(response,page,8);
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
   {result?.items.map(item=><Card key={`${item.kind}:${item.id}`}><View style={styles.head}><View style={styles.mark}><AppIcon name={item.kind==='BUSINESS'?'profile':item.kind==='DRIVER'?'user':'truck'} size={21} color={palette.blue}/></View><View style={styles.identity}><Text style={styles.kind}>{t(partnerKindLabel(item))}</Text><Text style={styles.name}>{item.name}</Text>{!!item.handle&&<Text style={styles.handle}>@{item.handle}</Text>}</View></View>{!!item.managerName&&<Copy>{t('Account manager')} · {item.managerName}</Copy>}{!!item.city&&<Copy>{item.city}</Copy>}{item.networkSize!==null&&<Copy>{t('Vehicles in network')} · {item.networkSize}</Copy>}{item.connectionStatus?<Copy message={item.connectionStatus==='ACCEPTED'?'Connected':'Request pending'}/>:workspace?.permissions.team===false?null:<Button message="Request connection" disabled={locked} onPress={()=>{void save({kind:item.kind,targetId:item.id});}}/>}</Card>)}
  </>:<>
   {busy&&<LoadingSkeleton layout="list"/>}{!busy&&!error&&connectionPage?.total===0&&<Copy message="No connections"/>}
   {!!active.length&&<View style={styles.connections}>{active.map((item,index)=>{
    const {account:partner}=item;
    const accepted=item.status==='ACCEPTED';
    const transporter=['ORGANIZATION','PROVIDER_PROFILE'].includes(partner.kind);
    const profile=workspace&&accepted&&transporter&&partner.handle;
    const shared=accepted&&transporter&&partner.handle&&account.session?.user.selectedBusinessWorkspace?.permissions.capacity;
    const canAgree=accepted&&item.canManage&&(workspace?transporter:partner.kind==='BUSINESS'&&account.session?.user.ownsProviderAccount&&account.session.user.operatingModel!=='COMPANY_DRIVER');
    const tracking=workspace?.permissions.tracking&&accepted&&transporter;
    const share=accepted&&partner.kind==='BUSINESS'&&onShareVehicles;
    const identity=<View style={styles.head}>
     <View style={styles.partnerIcon}><AppIcon name={partner.kind==='BUSINESS'?'users':'truck'} size={20} color={palette.blue}/></View>
     <View style={styles.identity}>
      <Text style={styles.kind}>{t(accepted?'Connected':item.direction==='INCOMING'?'Incoming request':'Request sent')}</Text>
      <View style={styles.nameRow}>
       <Text style={styles.partnerName}>{partner.kind==='UNAVAILABLE'?t('Account unavailable'):partner.name}</Text>
       {!!profile&&<AppIcon name="external" size={14} color={palette.blue}/>}
      </View>
      {partner.kind!=='UNAVAILABLE'&&<Text style={styles.handle}>{[partner.handle?'@'+partner.handle:'',t(partnerKindLabel(partner))].filter(Boolean).join(' · ')}</Text>}
     </View>
    </View>;
    return <View key={item.id} style={[styles.connection,index>0&&styles.divider]}>
     {profile?<Link href={{pathname:'/transporter',params:{handle:profile,origin:'partners'}}} push asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={t('Transporter profile')+' · '+partner.name+' · '+t('Connected')}>{identity}</Pressable>
     </Link>:identity}
     {(shared||tracking||share||item.canManage)&&<View style={styles.actions}>
      {item.canManage&&item.status==='PENDING'&&item.direction==='INCOMING'&&<>
       <Button compact message="Accept" disabled={locked} onPress={()=>void save({action:'DECIDE',id:item.id,decision:'ACCEPT'})}/>
       <Button compact secondary message="Decline" disabled={locked} onPress={()=>void save({action:'DECIDE',id:item.id,decision:'DECLINE'})}/>
      </>}
      {item.canManage&&item.status==='PENDING'&&item.direction==='OUTGOING'&&<Button compact secondary message="Cancel request" disabled={locked} onPress={()=>void save({action:'DECIDE',id:item.id,decision:'CANCEL'})}/>}
      {shared&&partner.handle?<ActionLink inline href={{pathname:'/',params:{view:'private',provider:partner.handle,...(workspace?{workspace:workspace.id}:{}),...(fromPartnersSheet?{from:'partners'}:{})}}} push={fromPartnersSheet} message="Shared vehicles" icon="map"/>:null}
      {tracking&&workspace?<ActionLink inline href={networkTrackingHref(true,{workspace:workspace.id,connection:item.id})} push={fromPartnersSheet} message="Open Tracking" icon="tracking"/>:null}
      {share&&<Pressable accessibilityRole="button" style={styles.share} disabled={locked} onPress={()=>share({id:item.id,name:partner.name})}>
       <Text style={[styles.shareText,locked&&styles.disabled]}>{t('Share vehicles')}</Text>
      </Pressable>}
      {accepted&&item.canManage&&<View style={canAgree?[styles.actions,{width:'100%'}]:undefined}>
       {canAgree&&<Pressable accessibilityRole="button" style={styles.share} disabled={locked} onPress={()=>setAgreementPartner({id:item.id,name:partner.name})}>
       <Text style={[styles.shareText,locked&&styles.disabled]}>{t(agreementLabel(item.agreementStatus))}</Text>
      </Pressable>}
       <ConfirmationButton inline message="Disconnect" disabled={locked} title="Disconnect?" detail={item.agreementStatus?"Disconnecting ends all dedicated vehicle agreements.":"Vehicle access shared through this connection will stop."} cancel="Keep connection" confirm="Disconnect" onConfirm={()=>{void save({action:'DECIDE',id:item.id,decision:'REVOKE'});}}/>
      </View>}
     </View>}
    </View>;
   })}</View>}
   {!!history.length&&<><Button compact secondary message={historyOpen?'Hide past requests':'Past requests'} onPress={()=>setHistoryOpen(!historyOpen)}/>{historyOpen&&history.map(item=><Card key={item.id}><View style={styles.head}><AppIcon name={item.account.kind==='BUSINESS'?'users':'truck'} size={23} color={palette.blue}/><View style={styles.identity}><Text style={styles.kind}>{t(item.status==='REVOKED'?'Disconnected':item.status==='DECLINED'?'Declined':'Cancelled')}</Text><Text style={styles.name}>{item.account.kind==='UNAVAILABLE'?t('Account unavailable'):item.account.name}</Text>{item.account.kind!=='UNAVAILABLE'&&<Text style={styles.handle}>{[item.account.handle?'@'+item.account.handle:'',t(partnerKindLabel(item.account))].filter(Boolean).join(' · ')}</Text>}</View></View></Card>)}</>}
  </>}
  {visible&&agreementPartner&&active.some(row=>row.status==='ACCEPTED'&&row.id===agreementPartner.id&&row.canManage)?
   <DedicatedVehicles key={agreementPartner.id} workspace={workspace} partner={agreementPartner} onDismiss={changed=>{setAgreementPartner(null);if(changed)requestRefresh();}}/>:null}
  {!!pagination&&pagination.pageCount>1&&<View style={styles.pager}><Button secondary message="Previous" disabled={locked||pagination.page===1} onPress={()=>changePage(pagination.page-1)}/><Text>{pagination.page} / {pagination.pageCount}</Text><Button secondary message="Next" disabled={locked||pagination.page>=pagination.pageCount} onPress={()=>changePage(pagination.page+1)}/></View>}
 </View>;
}
const styles=StyleSheet.create({
 connections:{backgroundColor:palette.surface,borderColor:palette.border,borderWidth:1,borderRadius:11},
 connection:{paddingHorizontal:11,paddingTop:10,paddingBottom:4},
 divider:{borderTopColor:palette.borderSoft,borderTopWidth:1},
 partnerIcon:{width:36,height:36,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft},
 nameRow:{flexDirection:'row',gap:5,alignItems:'center'},
 partnerName:{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink,flexShrink:1},
 actions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:6,minHeight:44},
 share:{minHeight:44,minWidth:44,flexShrink:1,justifyContent:'center'},
 shareText:{fontWeight:'700',fontSize:13,lineHeight:17,color:palette.bluePressed},
 disabled:{opacity:.55},
 body:{gap:14},head:{flexDirection:'row',gap:10,alignItems:'center'},mark:{width:42,height:42,borderRadius:10,backgroundColor:palette.blueSoft,alignItems:'center',justifyContent:'center'},identity:{flex:1,minWidth:0,gap:3},kind:{fontSize:12,fontWeight:'700',color:palette.blue},name:{fontSize:18,fontWeight:'700',color:palette.ink},handle:{fontSize:13,color:palette.muted},pager:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}});
