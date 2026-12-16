import {useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {logisticsProfileSettings,saveLogisticsProfile} from '../../../../src/lib/logistics-public-profile/contract';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {ConfirmationButton} from './confirmation-button';
import {Button,Card,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';
import {WorkspaceFact,WorkspaceTaskHeader} from './workspace-task';

type Profile=ReturnType<typeof logisticsProfileSettings.parse>;
type Publication=Pick<Profile,'published'|'bio'|'phone'|'coverage'>;
type Draft={bio:string;phone:string;coverage:string;version:number};
const loadError='Could not load the public profile. Try again.';
const unconfirmed='The saved change could not be confirmed. Refresh before trying again.';
const publicationRequirement='Verify your business documents and set an office city to publish your profile.';
const samePublication=(first:Publication,second:Publication)=>first.published===second.published&&first.bio===second.bio&&first.phone===second.phone&&first.coverage===second.coverage;
const draftFrom=(profile:Profile):Draft=>({bio:profile.bio,phone:profile.phone||'',coverage:profile.coverage,version:profile.version});
const scopeLost=(error:unknown)=>error instanceof ApiError&&[401,403,404,410].includes(error.status);

export function BusinessPublicProfile({workspaceId,name,handle,city,onBack,onSaved}:{workspaceId:string;name:string;handle:string;city:string|null;onBack:()=>void;onSaved:(expectedVersion:number,savedVersion:number)=>void}){
 const account=useAccount(),{t}=useLanguage(),path=`/api/business-workspaces/${workspaceId}/public-profile`;
 const query=useAccountQuery<unknown>(path),parsed=logisticsProfileSettings.safeParse(query.data);
 const profile=parsed.success?parsed.data:null;
 const lock=useRef(false);
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[denied,setDenied]=useState(false);
 const [notice,setNotice]=useState(''),[error,setError]=useState(''),[needsReadback,setNeedsReadback]=useState(false);
 const live=profile?.published&&profile.eligible;
 const status=live?'Published':profile?.published?'Publication paused':'Draft';
 const back=()=>{
  if(lock.current||needsReadback)return;
  if(draft){setDraft(null);setError('');setNotice('');}
  else onBack();
 };

 async function refresh(){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const current=logisticsProfileSettings.parse(await account.request(path));
   if(draft&&draft.version!==current.version){setDraft(null);setNotice('Review the latest profile details before editing again.');}
   query.replaceConfirmed(current);setNeedsReadback(false);
  }catch(problem){
   if(scopeLost(problem)){setDenied(true);setNeedsReadback(false);}
   else setError(loadError);
  }finally{lock.current=false;setBusy(false);}
 }

 async function save(published:boolean,fields:Draft){
  if(lock.current||needsReadback||!profile||published&&!profile.eligible)return;
  const command=saveLogisticsProfile.safeParse({published,bio:fields.bio.replace(/\s*[\r\n]+\s*/g,' '),coverage:fields.coverage,phone:fields.phone.trim()||null,expectedRevision:fields.version});
  if(!command.success){setError('Check the phone number and profile details.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const saved=logisticsProfileSettings.parse(await account.request(path,command.data));
   const current=logisticsProfileSettings.parse(await account.request(path));
   if(!samePublication(saved,command.data)||saved.version<fields.version||saved.version!==current.version||!samePublication(saved,current))throw Error(unconfirmed);
   query.replaceConfirmed(current);setDraft(null);onSaved(fields.version,current.version);
   setNotice(published?(profile.published?'Changes saved.':'Profile published.'):profile.published?'Profile unpublished.':'Draft saved.');
  }catch(problem){
   if(scopeLost(problem)){setDenied(true);return;}
   if(problem instanceof ApiError&&problem.code==='LOGISTICS_PROFILE_INVALID_INPUT'){setError('Check the phone number and profile details.');return;}
   if(problem instanceof ApiError&&problem.code==='LOGISTICS_PROFILE_INELIGIBLE')setError(publicationRequirement);
   else if(problem instanceof ApiError&&problem.code==='LOGISTICS_PROFILE_REVISION_CONFLICT')setError('This business changed. Refresh before saving.');
   else setError(unconfirmed);
   setNeedsReadback(true);
  }finally{lock.current=false;setBusy(false);}
 }

 const controlsLocked=busy||needsReadback;
 const profileUnavailable=denied||!profile&&!query.loading;
 return <>
  <WorkspaceTaskHeader title={t(draft?'Edit profile':'Public directory profile')} subtitle={'@'+handle} backMessage={draft?'Public directory profile':'Workspace details'} hardwareBack disabled={controlsLocked} onBack={back}/>
  {query.loading&&!profile?<LoadingSkeleton accessibilityLabel="Loading public profile"/>:null}
  {profileUnavailable?<Card><ErrorText message={denied?'You do not have access to this workspace.':loadError}/>{!denied?<Button message="Refresh" secondary busy={busy} onPress={()=>void refresh()}/>:null}</Card>:null}
  {profile&&!denied?<Card>
   {error?<ErrorText message={error}/>:null}
   {notice?<Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>{t(notice)}</Text>:null}
   {needsReadback?<Button message="Refresh" secondary busy={busy} onPress={()=>void refresh()}/>:null}
   {draft?<>
    <Field message="Business bio" value={draft.bio} onChangeText={bio=>setDraft({...draft,bio})} maxLength={280} multiline style={styles.bioInput} editable={!controlsLocked}/>
    <Field message="Service corridors" value={draft.coverage} onChangeText={coverage=>setDraft({...draft,coverage})} maxLength={120} editable={!controlsLocked}/>
    <Field message="Public business phone" value={draft.phone} onChangeText={phone=>setDraft({...draft,phone})} maxLength={30} keyboardType="phone-pad" autoComplete="off" editable={!controlsLocked}/>
    <Copy message="Include the country code, starting with +."/>
    {profile.eligible||profile.published?<Copy message="Anyone can see these details once you publish."/>:<Copy>{t(publicationRequirement)}</Copy>}
    {!profile.published&&profile.eligible?<View style={styles.actions}>
     <View style={styles.action}><Button compact secondary message="Save draft" disabled={controlsLocked} onPress={()=>void save(false,draft)}/></View>
     <View style={styles.action}><Button compact message="Publish profile" disabled={controlsLocked} onPress={()=>void save(true,draft)}/></View>
    </View>:<Button message={profile.published?'Save changes':'Save draft'} disabled={controlsLocked||profile.published&&!profile.eligible} onPress={()=>void save(profile.published,draft)}/>}
   </>:<>
    <View style={styles.identity}>
     <Text accessibilityRole="header" style={styles.name}>{name}</Text>
     {city?<Copy>{city}</Copy>:null}
     <Text style={live?styles.live:styles.state}>{t(status)}</Text>
    </View>
    {profile.bio?<Copy>{profile.bio}</Copy>:null}
    {profile.coverage?<WorkspaceFact message="Service corridors" value={profile.coverage}/>:null}
    {profile.phone?<WorkspaceFact message="Public business phone" value={profile.phone}/>:null}
    {!profile.eligible?<Copy>{t(publicationRequirement)}</Copy>:null}
    <Button secondary message="Edit profile" disabled={controlsLocked||profile.published&&!profile.eligible} onPress={()=>{setDraft(draftFrom(profile));setError('');setNotice('');}}/>
    {live?<Button secondary message="View public profile" disabled={controlsLocked} onPress={()=>router.push({pathname:'/logistics-provider',params:{handle}})}/>:null}
    {profile.published?<ConfirmationButton message="Unpublish profile" title="Unpublish profile" detail="Your profile will be removed from the public directory. You can publish it again later." cancel="Cancel" confirm="Unpublish profile" disabled={controlsLocked} onConfirm={()=>void save(false,draftFrom(profile))}/>:null}
    {!profile.eligible&&!needsReadback?<Button secondary message="Refresh" disabled={busy} onPress={()=>void refresh()}/>:null}
   </>}
  </Card>:null}
 </>;
}

const styles=StyleSheet.create({
 identity:{gap:4,paddingBottom:12,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 name:{fontSize:18,lineHeight:24,color:palette.ink,fontWeight:'700'},
 state:{fontSize:14,fontWeight:'700',color:palette.muted},
 live:{fontSize:14,fontWeight:'700',color:palette.blue},
 notice:{backgroundColor:palette.blueSoft,color:palette.ink,borderRadius:8,padding:10},
 bioInput:{minHeight:74,textAlignVertical:'top'},
 actions:{flexDirection:'row',gap:8},action:{flex:1,minWidth:0},
});
