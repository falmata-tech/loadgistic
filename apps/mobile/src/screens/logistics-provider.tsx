import {OfferingSummary} from '../components/logistics-choices';
import {ExampleBadge} from '../components/example-badge';
import {useRef,useState} from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {StyleSheet,Text,View} from 'react-native';
import {networkProviderIntent} from '../../../../src/lib/network-return-intent.js';
import {logisticsDirectoryPath,logisticsHandle,parseLogisticsConnection,parseLogisticsDirectoryPage,parseMemberLogisticsDirectoryPage,type LogisticsConnection} from '../api/logistics-directory';
import {AppIcon} from '../components/app-icon';
import {ActionLink} from '../components/action-link';
import {ProfileSignIn} from '../components/profile-sign-in';
import {ExternalButton} from '../components/public-details';
import {Button,Card,Copy,ErrorText,LoadingSkeleton,Page,palette,Title} from '../components/ui';
import {WorkspaceFact} from '../components/workspace-task';
import {useAccountQuery} from '../hooks/account-query';
import {usePublicQuery} from '../hooks/public-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';

export default function LogisticsProvider(){
 const {handle}=useLocalSearchParams<{handle?:string}>();
 return logisticsHandle(handle)?<Profile key={handle} handle={handle}/>:<Page><Title message="Logistics provider unavailable"/></Page>;
}

function Profile({handle}:{handle:string}){
 const {role}=useLocalSearchParams<{role?:string}>();
 const directory='/for-transporters?view=directory'+(role==='owner'||role==='driver'?'&role='+role:'');
 const account=useAccount();
 const {t}=useLanguage();
 const params=new URLSearchParams({handle});
 const publicParams=new URLSearchParams(params);
 publicParams.set('structured','1');
 if(account.session?.user.hideExamples===true)publicParams.set('hideExamples','1');
 const viewer=account.session?{id:account.session.user.id,request:account.request}:undefined;
 if(viewer)publicParams.set('includeBasic','1');
 const query=usePublicQuery(`${logisticsDirectoryPath}?${publicParams}`,viewer?parseMemberLogisticsDirectoryPage:parseLogisticsDirectoryPage,!account.busy,viewer);
 const profile=query.data?.items.find(item=>item.handle===handle&&(viewer?!(item.example&&account.session?.user.hideExamples):item.example));
 const session=account.session;
 const canManageNetwork=session?.state==='ACTIVE'&&session.user.ownsProviderAccount&&!session.user.review&&['TRANSPORTER','DRIVER'].includes(session.user.role);
 if(!query.loading&&!session&&!profile&&(!query.error||query.status===404))return <Page><Card>
  <Copy message="Sign in to view this profile."/>
  <ProfileSignIn><Button message="Sign in" onPress={()=>router.push({pathname:'/account',params:{from:'partner-discovery',continue:networkProviderIntent(handle)}})}/></ProfileSignIn>
 </Card></Page>;
 if(query.error&&query.status!==404)return <Page><Title message="Logistics provider unavailable"/><ErrorText message={query.error}/><Button secondary message="Try again" onPress={()=>void query.reload()}/></Page>;
 if(!query.loading&&!profile)return <Page><Card>
  <Title message="Logistics provider unavailable"/>
  <Copy message="This profile is no longer listed."/>
  <ActionLink href={directory} icon="network" message="Discover logistics providers"/>
 </Card></Page>;
 return <Page>
  <Card>
   <View style={styles.header}>
    <View style={styles.icon}><AppIcon name="network" size={26} color={palette.blue}/></View>
    <View style={styles.identity}>
     {profile?.example?<ExampleBadge kind="profile"/>:profile?.city?<Text style={styles.kind}>{t('Logistics provider')}</Text>:null}
     {profile&&<Title>{profile.name}</Title>}
     <Text style={styles.handle}>@{handle}</Text>
    </View>
   </View>
   {!profile?<LoadingSkeleton layout="detail" accessibilityLabel="Loading logistics provider"/>:<>
    {!!profile.city&&<WorkspaceFact message="Based in" value={profile.city}/>}
    {!account.busy&&(canManageNetwork?<Connection key={session.user.id} path={`${logisticsDirectoryPath}/connection?${params}`}/>:!session?<Button message="Add to Network" onPress={()=>router.push({pathname:'/account',params:{from:'partner-discovery'}})}/>:null)}
    <OfferingSummary value={profile}/>
    {!!profile.coverage&&<WorkspaceFact message="Coverage notes" value={profile.coverage}/>}
    {!!profile.bio&&<WorkspaceFact message="About the business" value={profile.bio}/>}
    {!profile.example&&!!profile.phone&&<ExternalButton label={t('Call logistics provider')} url={`tel:${profile.phone}`}/>}
   </>}
  </Card>
 </Page>;
}

function Connection({path}:{path:string}){
 const account=useAccount();
 const query=useAccountQuery<unknown>(path);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 let current:LogisticsConnection|undefined;
 try{if(query.data)current=parseLogisticsConnection(query.data);}catch{current=undefined;}
 async function save(){
  if(lock.current||!current?.canRequest||query.refreshing||query.error||error)return;
  lock.current=true;setBusy(true);
  try{
   const result=parseLogisticsConnection(await account.request(path,{}));
   if(!result.status)throw Error('Could not confirm this change. Refresh before retrying.');
   query.replaceConfirmed(result);
  }catch(problem){setError(problem instanceof Error?problem.message:'Could not confirm this change. Refresh before retrying.');}
  finally{lock.current=false;setBusy(false);}
 }
 if(query.loading)return <LoadingSkeleton layout="list"/>;
 const issue=error||query.error||(!current?'Could not load connections. Try again.':'');
 if(issue)return <View style={styles.identity}><ErrorText message={issue}/><Button secondary message="Refresh" busy={query.refreshing} onPress={()=>void query.reloadConfirmed().then(confirmed=>{if(confirmed)setError('');})}/></View>;
 if(current?.status)return <Copy message={current.status==='ACCEPTED'?'Connected':'Connection pending'}/>;
 return current?.canRequest?<Button message="Add to Network" busy={busy} disabled={query.refreshing} onPress={()=>void save()}/>:<Copy message="You can’t send a connection request to this team."/>;
}

const styles=StyleSheet.create({
 header:{flexDirection:'row',alignItems:'center',gap:12},
 icon:{width:50,height:50,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:palette.blueSoft},
 identity:{flex:1,minWidth:0,gap:4},kind:{fontSize:13,fontWeight:'700',color:palette.blue},
 handle:{fontSize:13,color:palette.muted},
});
