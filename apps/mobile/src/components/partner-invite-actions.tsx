import {Clipboard,Platform,Share,TextInput,View} from 'react-native';
import {useEffect,useRef,useState} from 'react';
import {partnerApiPath,type PartnerWorkspace} from '../../../../src/lib/partner-workspace.js';
import {partnerInvitesEndpoint,type PartnerInvite} from '../../../../src/lib/partner-invite-contract';
import {partnerInviteFeedback,partnerInviteShareUntil} from '../../../../src/lib/partner-invite.js';
import {useAccount} from '../session/provider';
import {useAccountQuery} from '../hooks/account-query';
import {apiOrigin} from '../api/http';
import {useLanguage} from '../localization/provider';
import {formatDeviceDate} from '../localization/device-date';
import {Button,Card,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

export function PartnerInviteActions({workspace}:{workspace?:PartnerWorkspace}){
 const {t,locale}=useLanguage(),{request}=useAccount();
 const [open,setOpen]=useState(false),[email,setEmail]=useState(''),[link,setLink]=useState(null as {id:string;url:string}|null),
  [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const lock=useRef(false),path=partnerApiPath(partnerInvitesEndpoint,workspace);
 const invitations=useAccountQuery<{items:PartnerInvite[]}>(path);
 const until=partnerInviteShareUntil(invitations.data?.items,link?.id);
 useEffect(()=>{
  if(!until)return;
  const timer=setTimeout(()=>setLink(null),Math.max(0,until-Date.now()));
  return()=>clearTimeout(timer);
 },[until]);
 const labels={PENDING:'Pending',USED:'Used',REVOKED:'Revoked',EXPIRED:'Expired'} as const;
 async function update(body:Record<string,string>){
  if(lock.current||!invitations.data)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const {invite,href}=await request(path,body) as {invite:PartnerInvite;href?:string};
   if(href){setLink({id:invite.id,url:new URL(href,apiOrigin).href});setEmail('');}
   else{setNotice(t('Invitation revoked'));setLink(current=>current?.id===invite.id?null:current);}
   await invitations.reload();
  }catch(problem){setError(t(partnerInviteFeedback(problem,'Could not save the invitation. Try again.')));}
  finally{lock.current=false;setBusy(false);}
 }
 async function share(copy:boolean){
  if(!link||lock.current||invitations.refreshing)return;
  if(!partnerInviteShareUntil(invitations.data?.items,link.id)){setLink(null);return;}
  setNotice('');setError('');
  try{
   if(!copy){
    if(Platform.OS==='web'&&navigator.share){await navigator.share({url:link.url});return;}
    if(Platform.OS!=='web'){await Share.share({message:link.url});return;}
   }
   if(Platform.OS==='web')await navigator.clipboard.writeText(link.url);
   else Clipboard.setString(link.url);
   setNotice(t('Invitation link copied'));
  }catch(problem){if(!(problem instanceof Error&&problem.name==='AbortError'))setNotice(t('Select and copy the link below.'));}
 }
 if(invitations.loading)return <LoadingSkeleton layout="list"/>;
 if(!invitations.data){
  const ineligible=invitations.error==='Choose an eligible account to continue.';
  return ineligible?<Copy message="This account cannot create partner invitations."/>:<View style={{gap:8}}><ErrorText message={invitations.error}/><Button secondary message="Retry" onPress={()=>void invitations.reload()}/></View>;
 }
 return <View style={{gap:8}}>
  <Button secondary message={workspace?'Invite a transporter':'Invite a logistics team'} onPress={()=>setOpen(!open)}/>
  {open&&<Card>
   <Field message="Partner’s email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={254}/>
   <Button message="Create invite link" busy={busy} disabled={!email.trim()} onPress={()=>void update({action:'CREATE',email})}/>
   {link&&until>0&&!busy&&!invitations.error&&!invitations.refreshing&&<>
    <Copy message="Only the invited email can use this link. Creating a new link for that email replaces the old one."/>
    <Button secondary message="Share link" onPress={()=>void share(false)}/><Button secondary message="Copy link" onPress={()=>void share(true)}/>
    <TextInput accessibilityLabel={t('Invitation link')} value={link.url} editable={false} selectTextOnFocus style={{color:palette.ink,borderWidth:1,borderColor:palette.border,padding:10,borderRadius:8}}/>
   </>}
   {!!notice&&<Copy>{notice}</Copy>}<ErrorText message={error||invitations.error}/>
   {invitations.data.items.map(item=><View key={item.id} style={{gap:6}}><Copy>{item.recipientHint} · {t(labels[item.status])}</Copy>{item.status==='PENDING'&&<>
    <Copy>{t('Expires {date}.',{date:formatDeviceDate(item.expiresAt,locale)})}</Copy>
    <Button secondary message="Revoke invitation" disabled={busy} onPress={()=>void update({action:'REVOKE',id:item.id})}/>
   </>}</View>)}
  </Card>}
 </View>;
}
