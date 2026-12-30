import {useCallback,useRef,useState} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import { Button, Copy, ErrorText, Field, palette, LoadingSkeleton } from './ui';
import {AppIcon} from './app-icon';
import {ExampleBadge} from './example-badge';
import type {BusinessDirectoryPage,BusinessDocumentBadge} from '../../../../src/lib/business-directory/contracts';
import {businessDocumentLabel,businessDocumentState,parseBusinessDirectoryPage} from '../../../../src/lib/business-directory/client-contract.js';

export function BusinessDocumentBadges({documents}:{documents:BusinessDocumentBadge[]}){
 const {t}=useLanguage();
 return <View style={styles.badges}>{documents.map(badge=><View key={badge.type} style={styles.badge}><Text style={styles.label}>{t(businessDocumentLabel(badge.type))}</Text><Text style={[styles.state,badge.verified&&styles.reviewed]}>{t(businessDocumentState(badge))}</Text></View>)}</View>;
}
export function BusinessDirectory({active=true,initialQuery=''}:{active?:boolean;initialQuery?:string}){
 const account=useAccount(),{t}=useLanguage(),[query,setQuery]=useState(initialQuery),[page,setPage]=useState(1),[data,setData]=useState<BusinessDirectoryPage|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true),[retry,setRetry]=useState(0);
 const [expanded,setExpanded]=useState<string|null>(null);
 const generation=useRef(0),lock=useRef(false),pending=useRef<{q:string;page:number;generation:number;retry:number}|null>(null),request=account.request;
 const retryRevision=useRef(0);
 const actorId=account.session?.user.id;
 const hideExamples=account.session?.user.hideExamples===true;
 const listings=actorId?data?.items.filter(business=>!hideExamples||!business.example):undefined;
 useFocusEffect(useCallback(()=>{
  if(!active||!actorId)return;
  const version=++generation.current;
  const timer=setTimeout(()=>{pending.current={q:query.trim(),page,generation:version,retry};void drain();},300);
  async function drain(){
   if(lock.current)return;lock.current=true;
   try{while(pending.current){const work=pending.current;pending.current=null;
    const current=()=>generation.current===work.generation&&retryRevision.current===work.retry;
    try{const value=await request(`/api/business-directory?${new URLSearchParams({q:work.q,page:String(work.page),includeExample:'1',includeBasic:'1'})}`),parsed=parseBusinessDirectoryPage(value);if(parsed.page!==work.page&&!(work.page>1&&parsed.page===1))throw Error('Could not load workspace details. Please try again.');if(current()){setData(parsed);setError('');}}
    catch(problem){if(current()){
     setData(null);
     setError(problem instanceof Error?problem.message:'Could not load workspace details. Please try again.');
    }}
    finally{if(current())setBusy(false);}
   }}finally{lock.current=false;}
  }
  return()=>{clearTimeout(timer);generation.current=version+1;pending.current=null;};
 },[active,actorId,query,page,retry,request]));
 function resetSearch(value:string){setExpanded(null);setQuery(value);setPage(1);setData(null);setError('');setBusy(true);}
 return <View style={{gap:18}}><Field message="Find businesses" placeholder={t('Name or @username')} value={query} maxLength={120} autoCapitalize="none" autoCorrect={false} onChangeText={resetSearch}/>{!!query&&<Button secondary message="Clear search" onPress={()=>resetSearch('')}/>}
  {busy&&<LoadingSkeleton layout="list"/>}<ErrorText message={error}/>{!!error&&<Button secondary message="Retry" onPress={()=>{setError('');setBusy(true);setRetry(++retryRevision.current);}}/>}
  {listings?.map(item=>{
   const profile='documents' in item?item:null;
   const reviewed=profile?.documents.filter(document=>document.verified);
   const link=item.kind==='BROKER'&&/^[a-z0-9][a-z0-9_-]{2,59}$/.test(item.handle);
   return <View key={item.id} style={styles.business}>
    <Pressable style={styles.header} disabled={!link} accessibilityRole={link?'link':undefined}
      onPress={()=>router.push({pathname:'/logistics-partner',params:{handle:item.handle}})}>
     <AppIcon name="network" size={26} color={palette.blue}/>
     <View style={{flex:1,minWidth:0,gap:4}}>
      <Text style={styles.name}>{item.name}</Text>
      <Text style={styles.handle}>@{item.handle}</Text>
      {item.example&&<ExampleBadge kind="profile"/>}
     </View>
     {link&&<AppIcon name="next" color={palette.blue} size={19}/>}
    </Pressable>
    {!!profile?.city&&<Copy>{profile.city}</Copy>}
    {!!reviewed?.length&&<View style={styles.reviewedSection}>
     <Pressable accessibilityRole="button" accessibilityState={{expanded:expanded===item.id}}
       onPress={()=>setExpanded(expanded===item.id?null:item.id)} style={styles.checks}>
      <AppIcon name="shield" color={palette.blue} size={17}/>
      <Text style={styles.reviewedHeading}>{t('Reviewed documents')} · {reviewed.length}</Text>
      <AppIcon name={expanded===item.id?'chevronUp':'chevronDown'} color={palette.blue} size={17}/>
     </Pressable>
     {expanded===item.id&&<>
      {!!profile?.managerName&&<Copy>{t('Account manager')} · {profile.managerName}</Copy>}
      <BusinessDocumentBadges documents={reviewed}/>
     </>}
    </View>}
   </View>;
  })}
  {listings&&!listings.length&&<Copy message="No businesses match this search."/>}
  {!!data&&data.pageCount>1&&<View style={styles.pager}><Button secondary message="Previous" disabled={data.page===1||busy} onPress={()=>{setData(null);setError('');setBusy(true);setPage(data.page-1);}}/><Text>{data.page} / {data.pageCount}</Text><Button secondary message="Next" disabled={data.page>=data.pageCount||busy} onPress={()=>{setData(null);setError('');setBusy(true);setPage(data.page+1);}}/></View>}
 </View>;
}
const styles=StyleSheet.create({business:{borderWidth:1,borderColor:palette.border,borderRadius:14,padding:14,gap:8,backgroundColor:'#fff'},header:{flexDirection:'row',gap:12,alignItems:'center',minHeight:44},name:{fontSize:16,fontWeight:'700',color:palette.ink},handle:{fontSize:13,color:palette.muted},badges:{gap:8,marginTop:6},badge:{flexDirection:'row',gap:12,alignItems:'flex-start'},label:{flex:1,fontSize:13,lineHeight:18,color:palette.muted},state:{maxWidth:'45%',fontSize:12,lineHeight:18,fontWeight:'600',textAlign:'right',color:palette.muted},reviewed:{color:palette.blue},reviewedSection:{borderTopWidth:1,borderTopColor:palette.border},checks:{flexDirection:'row',minHeight:44,alignItems:'center',gap:8},reviewedHeading:{flex:1,fontSize:13,fontWeight:'700',color:palette.ink},pager:{flexDirection:'row',gap:10,alignItems:'center',justifyContent:'space-between'}});
