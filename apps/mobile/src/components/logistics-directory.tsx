import {useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Link} from 'expo-router';
import {logisticsDirectoryPath,parseLogisticsDirectoryPage,type LogisticsProfile} from '../api/logistics-directory';
import {usePublicQuery} from '../hooks/public-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {BusinessDirectory} from './business-directory';
import {Switch} from './branded-switch';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';
import {WorkspaceTaskPane} from './workspace-task';

export function LogisticsPartnerDirectory({active=true,initialQuery=''}:{active?:boolean;initialQuery?:string}){
 const [knownAccount,setKnownAccount]=useState(Boolean(initialQuery));
 return <View style={styles.directory}>
  <Button secondary compact message={knownAccount?'Browse public profiles':'Find a known account'} onPress={()=>setKnownAccount(current=>!current)}/>
  <WorkspaceTaskPane active={active&&!knownAccount}><LogisticsDirectory partner active={active&&!knownAccount}/></WorkspaceTaskPane>
  <WorkspaceTaskPane active={active&&knownAccount}><BusinessDirectory active={active&&knownAccount} initialQuery={initialQuery}/></WorkspaceTaskPane>
 </View>;
}

export function LogisticsDirectory({active=true,partner=false,initialQuery='',initialAfter='',initiallyHideExamples=false}:{active?:boolean;partner?:boolean;initialQuery?:string;initialAfter?:string;initiallyHideExamples?:boolean}){
 const {t}=useLanguage();
 const account=useAccount();
 const [draft,setDraft]=useState(initialQuery);
 const [hideExamples,setHideExamples]=useState(initiallyHideExamples);
 const [search,setSearch]=useState<{term:string;cursors:string[]}>({term:initialQuery.trim(),cursors:initialAfter?[initialAfter]:[]});
 const term=draft.trim();
 const changing=term!==search.term;
 useEffect(()=>{
  if(!changing)return;
  const timer=setTimeout(()=>setSearch({term,cursors:[]}),250);
  return()=>clearTimeout(timer);
 },[term,changing]);
 const cursor=search.cursors.at(-1);
 const accountHidesExamples=account.session?.user.hideExamples===true;
 const params=new URLSearchParams({q:search.term,...(cursor?{after:cursor}:{}),...(hideExamples||accountHidesExamples?{hideExamples:'1'}:{})});
 const query=usePublicQuery(`${logisticsDirectoryPath}?${params}`,parseLogisticsDirectoryPage,active&&!changing);
 const current=changing?null:query.data;
 const next=current?.next;
 return <View style={styles.directory}>
  <Field message="Search" value={draft} placeholder={t('Name, @user or phone')} onChangeText={setDraft} maxLength={100} autoCapitalize="none" autoCorrect={false}/>
  {(!!draft||!accountHidesExamples)&&<View style={styles.searchActions}>
   {!accountHidesExamples&&<View style={styles.exampleControl}>
    <Text style={[styles.meta,styles.exampleControlLabel]}>{t('Show example profiles')}</Text>
    <Switch accessibilityLabel="Show example profiles" value={!hideExamples} onValueChange={show=>{setHideExamples(!show);setSearch(old=>({...old,cursors:[]}));}}/>
   </View>}
   {!!draft&&<Button secondary compact message="Clear search" onPress={()=>setDraft('')}/>}
  </View>}
  {!changing&&!!query.error&&<><ErrorText message={query.error}/><Button secondary message="Try again" onPress={()=>void query.reload()}/></>}
  {(changing||query.loading&&!current)&&<LoadingSkeleton layout="list" accessibilityLabel="Loading logistics providers"/>}
  {!query.error&&!query.loading&&current?.items.length===0&&<Copy message="No logistics providers found"/>}
  {current?.items.map(profile=><LogisticsResult key={profile.handle} profile={profile} partner={partner}/>)}
  {(search.cursors.length>0||Boolean(next))&&<View style={styles.pagination}>
   {search.cursors.length>0&&<Button secondary compact message="Previous" onPress={()=>setSearch(old=>({...old,cursors:old.cursors.slice(0,-1)}))}/>}
   {next?<Button secondary compact message="Next" onPress={()=>setSearch(old=>({...old,cursors:[...old.cursors,next]}))}/>:null}
  </View>}
 </View>;
}

function LogisticsResult({profile,partner}:{profile:LogisticsProfile;partner:boolean}){
 const {t}=useLanguage();
 return <Link href={{pathname:partner?'/logistics-partner':'/logistics-provider',params:{handle:profile.handle}}} push asChild>
  <Pressable accessibilityRole="link" style={({pressed})=>[styles.result,pressed&&styles.pressed]}>
   <View style={styles.icon}><AppIcon name="network" size={21} color={palette.blue}/></View>
   <View style={styles.identity}>
    <Text style={styles.name}>{profile.name}</Text>
    <Text style={styles.meta}>{[profile.city,`@${profile.handle}`].filter(Boolean).join(' · ')}</Text>
    {!!profile.coverage&&<Text numberOfLines={2} style={styles.coverage}>{profile.coverage}</Text>}
    {profile.example&&<Text style={styles.example}>{t('Example profile')}</Text>}
   </View>
   <AppIcon name="next" size={18}/>
  </Pressable>
 </Link>;
}

const styles=StyleSheet.create({
 directory:{gap:12},pagination:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:8},
 searchActions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 exampleControl:{flex:1,minWidth:144,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5},exampleControlLabel:{flex:1},
 result:{flexDirection:'row',alignItems:'center',minHeight:68,gap:11,padding:12,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:12},
 pressed:{backgroundColor:palette.blueSoft},icon:{width:42,height:42,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft},
 identity:{flex:1,minWidth:0,gap:3},name:{fontSize:16,fontWeight:'700',color:palette.ink},meta:{fontSize:12,lineHeight:17,color:palette.muted},coverage:{fontSize:13,lineHeight:18,color:palette.ink},example:{fontSize:12,lineHeight:16,color:palette.blue,fontWeight:'600'},
});
