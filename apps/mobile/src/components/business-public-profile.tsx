import {useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {OfferingSummary,LogisticsChoices} from './logistics-choices';
import {samePublication,offering} from '../../../../src/lib/logistics-directory-links';
import {logisticsProfileSettings,saveStructuredLogisticsProfile,type LogisticsOffering} from '../../../../src/lib/logistics-public-profile/contract';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {ConfirmationButton} from './confirmation-button';
import {Button,Card,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';
import {WorkspaceFact,WorkspaceTaskHeader} from './workspace-task';

type Profile=ReturnType<typeof logisticsProfileSettings.parse>;
type Draft=LogisticsOffering&{bio:string;phone:string;coverage:string;version:number};
const loadError='Could not load the profile. Try again.';
const unconfirmed='The saved change could not be confirmed. Refresh before trying again.';
const publicationRequirement='Verify your business documents and set an office city to publish more details.';
const draftFrom=(profile:Profile):Draft=>({...offering(profile),bio:profile.bio,phone:profile.phone||'',coverage:profile.coverage,version:profile.version});
const scopeLost=(error:unknown)=>error instanceof ApiError&&[401,403,404,410].includes(error.status);

export function BusinessPublicProfile({workspaceId,name,handle,city,onBack,onSaved}:{workspaceId:string;name:string;handle:string;city:string|null;onBack:()=>void;onSaved:(expectedVersion:number,savedVersion:number)=>void}){
 const account=useAccount(),{t}=useLanguage(),path=`/api/business-workspaces/${workspaceId}/public-profile?structured=1`;
 const query=useAccountQuery<unknown>(path),parsed=logisticsProfileSettings.safeParse(query.data);
 const profile=parsed.success?parsed.data:null;
 const lock=useRef(false);
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[denied,setDenied]=useState(false);
 const [notice,setNotice]=useState(''),[error,setError]=useState(''),[needsReadback,setNeedsReadback]=useState(false);
 const live=profile?.published&&profile.eligible;
 const status=live?'Published':profile?.published?'Publication paused':'Basic listing';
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
  const command=saveStructuredLogisticsProfile.safeParse({...offering(fields),published,bio:fields.bio.replace(/\s*[\r\n]+\s*/g,' '),coverage:fields.coverage,phone:fields.phone.trim()||null,expectedRevision:fields.version});
  if(!command.success){setError('Check the phone number and profile details.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const saved=logisticsProfileSettings.parse(await account.request(path,command.data));
   const current=logisticsProfileSettings.parse(await account.request(path));
   if(!samePublication(saved,command.data)||saved.version<fields.version||saved.version!==current.version||!samePublication(saved,current))throw Error(unconfirmed);
   query.replaceConfirmed(current);setDraft(null);onSaved(fields.version,current.version);
   setNotice(published?(profile.published?'Changes saved.':'Details published.'):profile.published?'Details hidden.':'Draft saved.');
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
  <WorkspaceTaskHeader title={t(draft?'Edit profile':'Directory profile')} subtitle={'@'+handle} backMessage={draft?'Directory profile':'Workspace details'} hardwareBack disabled={controlsLocked} onBack={back}/>
  {query.loading&&!profile?<LoadingSkeleton accessibilityLabel="Loading profile"/>:null}
  {profileUnavailable?<Card><ErrorText message={denied?'You do not have access to this workspace.':loadError}/>{!denied?<Button message="Refresh" secondary busy={busy} onPress={()=>void refresh()}/>:null}</Card>:null}
  {profile&&!denied?<Card>
   {error?<ErrorText message={error}/>:null}
   {notice&&!live?<Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>{t(notice)}</Text>:null}
   {needsReadback?<Button message="Refresh" secondary busy={busy} onPress={()=>void refresh()}/>:null}
   {draft?<View style={styles.details}>
    <Field message="Business bio" value={draft.bio} onChangeText={bio=>setDraft({...draft,bio})} maxLength={280} multiline style={styles.bioInput} editable={!controlsLocked}/>
    <LogisticsChoices owner initial={offering(draft)} disabled={controlsLocked} apply={choices=>setDraft({...draft,...choices})}/>
    <Field message="Coverage notes" value={draft.coverage} onChangeText={coverage=>setDraft({...draft,coverage})} maxLength={120} editable={!controlsLocked}/>
    <Field message="Business phone" value={draft.phone} onChangeText={phone=>setDraft({...draft,phone})} maxLength={30} keyboardType="phone-pad" placeholder={t("With country code (+)")} accessibilityHint={t("Include the country code, starting with +.")} autoComplete="off" editable={!controlsLocked}/>
    {!profile.eligible?<Copy>{t(publicationRequirement)}</Copy>:profile.published
     ?<Copy message="Only signed-in members can see the details you publish."/>
     :<Copy message="Publish your profile to share your city, services and any phone number you add."/>}
    {!profile.published&&profile.eligible?<View style={styles.actions}>
     <View style={styles.action}><Button compact secondary message="Save draft" disabled={controlsLocked} onPress={()=>void save(false,draft)}/></View>
     <View style={styles.action}><Button compact message="Publish details" disabled={controlsLocked} onPress={()=>void save(true,draft)}/></View>
    </View>:<Button message={profile.published?'Save changes':'Save draft'} disabled={controlsLocked||profile.published&&!profile.eligible} onPress={()=>void save(profile.published,draft)}/>}
   </View>:<>
    <View style={styles.identity}>
     <Text accessibilityRole="header" style={styles.name}>{name}</Text>
     {!live?<Copy message="Signed-in members can find your business by name or @username."/>:null}
    </View>
    <View style={styles.details}>
     {live&&notice?<Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.live}>{t(notice)}</Text>:<Text style={live?styles.live:styles.state}>{t(status)}</Text>}
     {city?<Copy>{city}</Copy>:null}
     {profile.bio?<Copy>{profile.bio}</Copy>:null}
     {profile.coverage?<WorkspaceFact message="Coverage notes" value={profile.coverage}/>:null}
     {profile.phone?<WorkspaceFact message="Business phone" value={profile.phone}/>:null}
    </View>
    {!profile.eligible?<Copy>{t(publicationRequirement)}</Copy>:null}
    <View style={styles.actions}>
     <View style={styles.action}><Button compact secondary message="Edit profile" disabled={controlsLocked||profile.published&&!profile.eligible} onPress={()=>{setDraft(draftFrom(profile));setError('');setNotice('');}}/></View>
     {live?<View style={styles.action}><Button compact secondary message="View profile" disabled={controlsLocked} onPress={()=>router.push({pathname:'/logistics-partner',params:{handle}})}/></View>:null}
    </View>
    {profile.published?<ConfirmationButton message="Hide details" title="Hide details" detail="Your business name and @username will stay visible. Your other details and phone number will be hidden." cancel="Cancel" confirm="Hide details" disabled={controlsLocked} onConfirm={()=>void save(false,draftFrom(profile))}/>:null}
    <OfferingSummary value={profile}/>
    {!profile.eligible&&!needsReadback?<Button secondary message="Refresh" disabled={busy} onPress={()=>void refresh()}/>:null}
   </>}
  </Card>:null}
 </>;
}

const styles=StyleSheet.create({
 identity:{gap:4,paddingBottom:12,borderBottomWidth:1,borderBottomColor:palette.borderSoft},
 details:{gap:8},
 name:{fontSize:18,lineHeight:24,color:palette.ink,fontWeight:'700'},
 state:{fontSize:14,fontWeight:'700',color:palette.muted},
 live:{fontSize:14,fontWeight:'700',color:palette.blue},
 notice:{backgroundColor:palette.blueSoft,color:palette.ink,borderRadius:8,padding:10},
 bioInput:{minHeight:64,textAlignVertical:'top'},
 actions:{flexDirection:'row',gap:8},action:{flex:1,minWidth:0},
});
