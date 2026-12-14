import {useRef,useState} from 'react';
import {Redirect,router} from 'expo-router';
import {StyleSheet,Text,View} from 'react-native';
import {confirmPracticePreference,practiceDeparture,practiceSections,type PracticeFact} from '../../../../src/lib/practice-workspace.js';
import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {hasWorkspace,workspaceCapabilities} from '../navigation/destinations';
import {practicePreferencePath} from '../components/practice-entry';
import {Button,Card,Copy,ErrorText,LoadingSkeleton,Page,palette} from '../components/ui';
import {WorkspaceTaskHeader} from '../components/workspace-task';

function Fact({fact,now}:{fact:PracticeFact;now:number}){
 const {t,locale}=useLanguage();
 return <View style={styles.fact}>
  <Text style={styles.label}>{t(fact.label)}</Text>
  <Text style={styles.value}>{fact.percentage!==undefined?`${fact.percentage}%`:fact.count??(fact.message?t(fact.message):fact.name)}</Text>
  {fact.radius!==undefined?<Copy>{t('Within {radius} km',{radius:fact.radius})}</Copy>:null}
  {fact.departure?<Copy>{formatWeekdayDate(practiceDeparture(now),locale,{time:true,timeZone:'Africa/Addis_Ababa'})} EAT</Copy>:null}
 </View>;
}

export default function PracticeScreen(){
 const account=useAccount(),session=account.session;
 if(account.busy)return <Page><LoadingSkeleton layout="detail"/></Page>;
 if(!session||!hasWorkspace(session))return <Redirect href="/account"/>;
 const capabilities=workspaceCapabilities(session),workspace=session.user.selectedBusinessWorkspace;
 return <Practice key={`${session.user.id}:${workspace?.id||session.user.role}`} profile={{role:session.user.role,fleet:capabilities.canManageFleet,drives:capabilities.drivesTruck,broker:workspace?.kind==='BROKER',operatingModel:session.user.operatingModel}}/>;
}

function Practice({profile}:{profile:Parameters<typeof practiceSections>[0]}){
 const account=useAccount(),{t}=useLanguage();
 const query=useAccountQuery<{hidden:boolean}>(practicePreferencePath);
 const [now]=useState(Date.now),[sectionIndex,setSectionIndex]=useState(0),[saving,setSaving]=useState(false),[failed,setFailed]=useState(false);
 const flight=useRef(false);
 const hidden=!query.error?query.data?.hidden:undefined;
 const sections=practiceSections(profile),section=sections[sectionIndex];
 function leave(){
  if(router.canGoBack())router.back();
  else router.replace(profile.role==='CUSTOMER'?'/business-account':profile.role==='SHIPPER'||profile.role==='RECEIVER'?'/business-tracking':'/account-settings');
 }
 async function save(next:boolean){
  if(flight.current)return;
  flight.current=true;setSaving(true);setFailed(false);
  try{
   await confirmPracticePreference(next,
    async()=>await account.request(practicePreferencePath,{hidden:next}) as {hidden?:boolean}|null,
    async()=>await account.request(practicePreferencePath) as {hidden?:boolean}|null);
   if(!await query.reloadConfirmed())throw Error('Practice preference unconfirmed');
   setSectionIndex(0);
  }catch{setFailed(true);}
  finally{flight.current=false;setSaving(false);}
 }
 return <Page>
  <WorkspaceTaskHeader title={t('Practice workspace')} backMessage="Back to workspace" onBack={leave}/>
  {query.loading?<LoadingSkeleton layout="detail"/>:typeof hidden!=='boolean'?<>
   <ErrorText message="Practice could not be loaded. Try again."/>
   <Button secondary message="Try again" onPress={()=>void query.reload()}/>
  </>:<Card>
   <Copy message={hidden?'Your practice examples are hidden.':'These practice examples are private. They cannot be published or used for real shipments.'}/>
   <Button compact secondary busy={saving} message={hidden?'Show practice examples':'Hide practice examples'} onPress={()=>void save(!hidden)}/>
  </Card>}
  {failed?<ErrorText message="Your practice preference could not be saved. Try again."/>:null}
  {hidden===false&&section?<>
   {sections.length>1?<View style={styles.choices} accessibilityRole="tablist">{sections.map((item,index)=><Button key={item.title} compact secondary={sectionIndex!==index} label={t(item.title)} onPress={()=>setSectionIndex(index)}/>)}</View>:null}
   <Text accessibilityRole="header" style={styles.heading}>{t(section.title)}</Text>
   {section.records.map(record=><Card key={record.title}>
    <Text accessibilityRole="header" style={styles.recordTitle}>{record.title}</Text>
    {record.configuration?<Copy>{t(record.configuration)}</Copy>:null}
    <View style={styles.facts}>{record.facts.map(fact=><Fact key={fact.label} fact={fact} now={now}/>)}</View>
    {record.events?.map(event=><Copy key={event}>{t(event)}</Copy>)}
   </Card>)}
  </>:null}
 </Page>;
}

const styles=StyleSheet.create({
 choices:{flexDirection:'row',flexWrap:'wrap',gap:8},heading:{fontSize:18,fontWeight:'800',color:palette.ink},
 recordTitle:{fontSize:17,fontWeight:'800',color:palette.ink},facts:{flexDirection:'row',flexWrap:'wrap',gap:10},
 fact:{flexBasis:112,flexGrow:1,borderTopWidth:1,borderColor:palette.borderSoft,paddingTop:8,gap:4},
 label:{fontSize:12,color:palette.muted},value:{fontSize:15,fontWeight:'700',color:palette.ink}
});
