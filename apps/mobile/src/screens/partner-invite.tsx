import {useEffect,useRef,useState} from 'react';
import {Platform,View} from 'react-native';
import {router,useLocalSearchParams,type Href} from 'expo-router';
import {canRetryPartnerInvitePreview,partnerInviteFeedback,partnerInviteFromFragment,partnerInviteNetworkDestination,partnerInviteToken} from '../../../../src/lib/partner-invite.js';
import {partnerInvitesEndpoint,type InviteCompletion,type InvitePreview,type InviteResult,type InviteSender} from '../../../../src/lib/partner-invite-contract';
import {partnerApiPath} from '../../../../src/lib/partner-workspace.js';
import {useAccount} from '../session/provider';
import {apiRequest} from '../api/http';
import {useLanguage} from '../localization/provider';
import {clearPartnerInvite,readPartnerInvite,savePartnerInvite} from '../navigation/partner-invite-storage';
import {Button,Card,Copy,ErrorText,LoadingSpinner,Page,Title} from '../components/ui';
import {AppLink} from '../components/app-link';
import {ActionLink} from '../components/action-link';

export default function PartnerInvite(){
 const {invite:linkToken}=useLocalSearchParams<{invite?:string}>(),account=useAccount(),{t}=useLanguage();
 const [invite,setInvite]=useState(null as {token:string;preview:InvitePreview}|null),[error,setError]=useState(''),[busy,setBusy]=useState(false),
  [loading,setLoading]=useState(true),[sender,setSender]=useState(''),[workspaceId,setWorkspaceId]=useState(''),[result,setResult]=useState(null as InviteCompletion|null);
 const [previewAttempt,setPreviewAttempt]=useState(0),[previewRetry,setPreviewRetry]=useState(false);
 const lock=useRef(false),generation=useRef(0),session=account.session;
 const workspaces=(session?.user.businessWorkspaces||[]).filter(item=>item.permissions.team);
 const workspace=workspaces.find(item=>item.id===workspaceId)||(workspaces.length===1?workspaces[0]:undefined);
 const providerAvailable=session?.state==='ACTIVE'&&(session.user.providerWorkspaceAvailable===true||session.user.ownsProviderAccount===true);
 useEffect(()=>{
  let controller:AbortController|undefined;
  function load(){
   controller?.abort();generation.current+=1;
   const current=new AbortController();controller=current;
   setInvite(null);setResult(null);setSender('');setWorkspaceId('');setError('');setPreviewRetry(false);setLoading(true);
   void(async()=>{
    let token='';
    try{
     const fragment=Platform.OS==='web'?window.location.hash:'';
     const fromLink=fragment?partnerInviteFromFragment(fragment):partnerInviteToken(linkToken);
     token=fromLink;
     if(fromLink){
      await savePartnerInvite(fromLink);
      if(fragment&&!current.signal.aborted&&fragment===window.location.hash){
       window.history.replaceState(window.history.state,'',window.location.pathname);
      }
     }
     if(!token&&!fragment)token=await readPartnerInvite();
     if(!token)throw new Error('Open the full invitation link from the sender.');
     if(current.signal.aborted)return;
     const preview=await apiRequest(partnerInvitesEndpoint,{body:{action:'PREVIEW',token},signal:current.signal}) as InvitePreview;
     if(!preview||!['BUSINESS','PROVIDER'].includes(preview.audience)||typeof preview.expiresAt!=='string'||!Number.isFinite(Date.parse(preview.expiresAt)))throw TypeError();
     if(!current.signal.aborted)setInvite({token,preview});
    }catch(problem){if(!current.signal.aborted){setError(partnerInviteFeedback(problem,'Could not load invitations. Try again.'));setPreviewRetry(Boolean(token)&&canRetryPartnerInvitePreview(problem));}}
    finally{if(!current.signal.aborted)setLoading(false);}
   })();
  }
  load();
  if(Platform.OS==='web')window.addEventListener('hashchange',load);
  return ()=>{
   controller?.abort();generation.current+=1;
   if(Platform.OS==='web')window.removeEventListener('hashchange',load);
  };
 },[linkToken,previewAttempt]);

 async function action(confirm:boolean){
  if(!invite||lock.current)return;
  const attempt=generation.current;
  lock.current=true;setBusy(true);setError('');
  try{
   const binding=invite.preview.audience==='BUSINESS'?workspace:undefined;
   const path=partnerApiPath(partnerInvitesEndpoint,binding);
   const response=await account.request(path,{action:confirm?'CLAIM':'PREPARE',token:invite.token});
   if(attempt!==generation.current)return;
   if(confirm){
    const outcome=response as InviteResult;
    if(!outcome||!['PENDING','ACCEPTED'].includes(outcome.status))throw TypeError();
    setResult({outcome,workspace:binding});await clearPartnerInvite();
   }else{
    const {senderName}=response as InviteSender;
    if(typeof senderName!=='string'||!senderName.trim())throw TypeError();
    setSender(senderName);
   }
  }catch(problem){if(attempt===generation.current)setError(partnerInviteFeedback(problem,'Could not save the invitation. Try again.'));}
  finally{lock.current=false;setBusy(false);}
 }
 const audience=invite?.preview.audience;
 if(loading||account.busy)return <Page><LoadingSpinner accessibilityLabel={t('Loading…')}/></Page>;
 if(result){
  const destination=result.workspace?partnerInviteNetworkDestination(result.workspace.id,session?.user.selectedBusinessWorkspace?.id):null;
  return <Page><Title message="Partner invitation"/><Card><Copy message={result.outcome.status==='ACCEPTED'?'Connected':'Request sent'}/>
   {result.workspace&&<Copy>{result.workspace.name}</Copy>}
   <ActionLink href={(destination?.href||'/network') as Href} icon="network" message={destination?.switchWorkspace?'Switch workspace':'Open Network'}/></Card></Page>;
 }
 return <Page><Title message="Partner invitation"/><Card>
  <ErrorText message={error?t(error):''}/>
  {previewRetry&&<Button message="Retry" onPress={()=>setPreviewAttempt(attempt=>attempt+1)}/>}
  {invite&&<>
   <Copy message={audience==='BUSINESS'?'A transporter invited you to connect.':'A shipper or broker invited you to connect.'}/>
   {!session?<><AppLink href="/account?from=partner-invite" message="Sign in"/><AppLink href={audience==='BUSINESS'?'/signup?setup=business':'/signup?setup=provider'} message="Sign up"/></>:
    audience==='BUSINESS'&&!workspaces.length?<AppLink href="/workspaces?start=business" message="Set up a business account"/>:
    audience==='PROVIDER'&&!providerAvailable?<AppLink href="/workspaces" message="Set up your transporter workspace"/>:<>
     {audience==='BUSINESS'&&<View style={{gap:8}}><Copy message="Business workspace"/>{workspaces.map(item=>
      <Button key={item.id} label={item.name} disabled={busy} secondary={workspace?.id!==item.id} onPress={()=>{setWorkspaceId(item.id);setSender('');setError('');}}/>)}</View>}
     {!!sender&&<Copy>{t('Invitation from {name}',{name:sender})}</Copy>}
     <Button message={!sender?'Review invitation':audience==='BUSINESS'?'Send connection request':'Accept connection'} busy={busy} disabled={audience==='BUSINESS'&&!workspace} onPress={()=>void action(Boolean(sender))}/>
     {audience==='BUSINESS'&&<AppLink href="/workspaces" message="Your workspaces"/>}
    </>}
  </>}
  <Button message="Dismiss invitation" secondary disabled={busy} onPress={()=>void clearPartnerInvite().then(()=>router.replace('/'))}/>
 </Card></Page>;
}
