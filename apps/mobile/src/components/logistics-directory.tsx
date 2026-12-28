import type {PreviewRole} from '../../../../src/lib/transporter-preview';
import {directoryParams,offering,choiceCount} from '../../../../src/lib/logistics-directory-links';
import type {LogisticsOffering} from '../../../../src/lib/logistics-public-profile/contract';
import {LogisticsChoices} from './logistics-choices';
import {ExampleBadge} from './example-badge';
import {useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Link} from 'expo-router';
import {logisticsDirectoryPath,parseLogisticsDirectoryPage,parseMemberLogisticsDirectoryPage,type LogisticsProfile} from '../api/logistics-directory';
import {usePublicQuery} from '../hooks/public-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {BusinessDirectory} from './business-directory';
import {Button,Copy,ErrorText,LoadingSkeleton,palette} from './ui';
import {WorkspaceTaskPane} from './workspace-task';

export function LogisticsPartnerDirectory({active=true,initialQuery=''}:{active?:boolean;initialQuery?:string}){
 const viewer=useAccount().session?.user;
 const scope=JSON.stringify([viewer?.id,viewer?.hideExamples]);
 const [knownAccount,setKnownAccount]=useState(Boolean(initialQuery));
 return <View style={styles.directory}>
  <Button secondary compact message={knownAccount?'Discover logistics providers':'Find a known account'} onPress={()=>setKnownAccount(current=>!current)}/>
  <WorkspaceTaskPane active={active&&!knownAccount}><LogisticsDirectory key={scope} partner active={active&&!knownAccount}/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={active&&knownAccount}><BusinessDirectory key={scope} active={active&&knownAccount} initialQuery={initialQuery}/></WorkspaceTaskPane>
 </View>;
}

export function LogisticsDirectory({active=true,partner=false,role,initialQuery='',initialAfter='',initiallyHideExamples=false,initialSelection,invalid=false}:{role?:PreviewRole;initialSelection?:LogisticsOffering;invalid?:boolean;active?:boolean;partner?:boolean;initialQuery?:string;initialAfter?:string;initiallyHideExamples?:boolean}){
 const {t}=useLanguage();
 const account=useAccount();
 const [selection,setSelection]=useState(initialSelection??offering());
 const [invalidFilters,setInvalidFilters]=useState(invalid);
 const [draft,setDraft]=useState(initialQuery);
 const [search,setSearch]=useState<{term:string;cursors:string[]}>({term:initialQuery.trim(),cursors:initialAfter?[initialAfter]:[]});
 const term=draft.trim();
 function apply(next:LogisticsOffering){
  setSelection(next);setInvalidFilters(false);
  setSearch({term,cursors:[]});
 }
 const labels=selection.services.map(item=>t(item));
 if(selection.vehicles.length>1)labels.push(t('{count} vehicle types',{count:selection.vehicles.length}));
 else if(selection.vehicles[0])labels.push(t(selection.vehicles[0]));
 if(selection.areas[0])labels.push(selection.areas[0].label);
 if(selection.lanes[0])labels.push(selection.lanes[0].from.label+' → '+selection.lanes[0].to.label);
 const changing=term!==search.term;
 useEffect(()=>{
  if(!changing)return;
  const timer=setTimeout(()=>setSearch({term,cursors:[]}),250);
  return()=>clearTimeout(timer);
 },[term,changing]);
 const cursor=search.cursors.at(-1);
 const viewer=account.session?{id:account.session.user.id,request:account.request}:undefined;
 const hideDemo=!!viewer&&(initiallyHideExamples||account.session?.user.hideExamples===true);
 const params=new URLSearchParams({q:search.term,...(cursor?{after:cursor}:{}),...(hideDemo?{hideExamples:'1'}:{})});
 params.set('structured','1');
 directoryParams(selection).forEach((value,key)=>params.set(key,value));
 if(viewer)params.set('includeBasic','1');
 const query=usePublicQuery(`${logisticsDirectoryPath}?${params}`,viewer?parseMemberLogisticsDirectoryPage:parseLogisticsDirectoryPage,active&&!changing&&!invalidFilters&&!account.busy,viewer);
 const current=changing||query.error?null:query.data;
 const visible=current?.items.filter(profile=>viewer?!(profile.example&&hideDemo):profile.example);
 const next=current?.next;
 return <View style={styles.directory}>
  <View style={styles.search}>
   <View style={styles.searchBox}>
    <AppIcon name="search" size={17} color={palette.blue}/>
    <TextInput style={styles.input} placeholderTextColor={palette.muted} value={draft} onChangeText={setDraft}
   accessibilityLabel={t(viewer?'Name, username, city, route, service or business phone':'Name, username, city, route or service')}
   placeholder={t(viewer?'Name, city, service or phone':'Name, city or service')}
   maxLength={100} autoCapitalize="none" autoCorrect={false}/>
    {!!draft&&<Pressable accessibilityRole="button" accessibilityLabel={t('Clear search')} onPress={()=>setDraft('')} style={styles.dismiss}><AppIcon name="close" size={18}/></Pressable>}
   </View>
   <LogisticsChoices initial={selection} apply={apply}/>
  </View>
  {invalidFilters?<ErrorText message="Check your filters."/>:null}
  {(choiceCount(selection)>0||invalidFilters)&&<View style={styles.searchActions}>
   <Text style={[styles.meta,styles.applied]}>{labels.join(' · ')}</Text>
   <Pressable accessibilityRole="button" onPress={()=>apply(offering())} style={styles.dismiss}><Text style={styles.service}>{t('Clear filters')}</Text></Pressable>
  </View>}
  {!changing&&!!query.error&&<><ErrorText message={query.error}/><Button secondary message="Try again" onPress={()=>void query.reload()}/></>}
  {!invalidFilters&&(changing||query.loading&&!current)&&<LoadingSkeleton layout="list" accessibilityLabel="Loading logistics providers"/>}
  {!query.error&&!query.loading&&visible?.length===0&&<Copy message="No logistics providers found"/>}
  {visible?.map(profile=><LogisticsResult role={role} key={profile.handle} profile={profile} partner={partner}/>)}
  {(search.cursors.length>0||Boolean(next))&&<View style={styles.pagination}>
   {search.cursors.length>0&&<Button secondary compact message="Previous" onPress={()=>setSearch(old=>({...old,cursors:old.cursors.slice(0,-1)}))}/>}
   {next?<Button secondary compact message="Next" onPress={()=>setSearch(old=>({...old,cursors:[...old.cursors,next]}))}/>:null}
  </View>}
 </View>;
}

function LogisticsResult({profile,partner,role}:{role?:PreviewRole;profile:LogisticsProfile;partner:boolean}){
 const {t}=useLanguage();
 return <Link href={{pathname:partner?'/logistics-partner':'/logistics-provider',params:{handle:profile.handle,...(!partner&&role&&role!=='fleet'?{role}:{})}}} push asChild>
  <Pressable accessibilityRole="link" style={styles.result}>
   <View style={styles.icon}><AppIcon name="network" size={21} color={palette.blue}/></View>
   <View style={styles.identity}>
    <Text style={styles.name}>{profile.name}</Text>
    <Text style={styles.meta}>{[profile.city,`@${profile.handle}`].filter(Boolean).join(' · ')}</Text>
    {!!profile.services?.length&&<Text style={styles.service}>{profile.services.map(service=>t(service)).join(' · ')}</Text>}
    {!!profile.coverage&&<Text numberOfLines={2} style={styles.coverage}>{profile.coverage}</Text>}
    {profile.example&&<ExampleBadge kind="profile"/>}
   </View>
   <AppIcon name="next" size={18}/>
  </Pressable>
 </Link>;
}

const styles=StyleSheet.create({
 directory:{gap:12},pagination:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:8},
 search:{flexDirection:'row',gap:8,alignItems:'flex-end'},searchBox:{flex:1,minWidth:0,paddingLeft:11,flexDirection:'row',alignItems:'center',backgroundColor:palette.surface,borderRadius:10,borderWidth:1,borderColor:palette.border},
 input:{flex:1,minWidth:0,fontSize:14,color:palette.ink,paddingHorizontal:7,minHeight:44},dismiss:{alignItems:'center',justifyContent:'center',minHeight:44,minWidth:44,maxWidth:'45%'},applied:{flex:1,minWidth:0},
 service:{fontSize:13,lineHeight:18,fontWeight:'600',color:palette.blue},
 searchActions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 result:{flexDirection:'row',alignItems:'center',minHeight:68,gap:11,padding:12,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:12},
 icon:{width:42,height:42,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft},
 identity:{flex:1,minWidth:0,gap:3},name:{fontSize:16,fontWeight:'700',color:palette.ink},meta:{fontSize:12,lineHeight:17,color:palette.muted},coverage:{fontSize:13,lineHeight:18,color:palette.ink},
});
