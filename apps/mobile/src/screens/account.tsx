import {nativeNetworkDestination,withNetworkReturn} from '../navigation/network-return';
import {customerAppLinkDestination,customerAppLinkHref,customerAppLinkTask} from '../navigation/customer-app-link';
import type {AccountSession} from '../session/contract';
import FleetScreen from './fleet';
import {DriverHome} from './driver-home';
import {hasPersonalTrackingAccount,hasProviderHome,providerMarketContext,workspaceCapabilities,workspaceHome} from '../navigation/destinations';
import {providerHomeTab,providerHomeTabs} from '../../../../src/lib/provider-workspace.js';
import {PublicCapacityHome} from './capacity';
import {ActionLink} from '../components/action-link';
import {useLanguage} from '../localization/provider';
import { AppLink } from '../components/app-link';
import { ProfileSetup } from '../components/profile-setup';
import {Redirect,router,useLocalSearchParams,usePathname} from 'expo-router';
import {ChooseUsername} from '../components/choose-username';
import BusinessWorkspaces,{businessHome} from './business-workspaces';
import { statusLabel } from '../api/tracking';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {Switch} from '../components/branded-switch';
import {AppIcon} from '../components/app-icon';
import { useAccountQuery } from '../hooks/account-query';
import { useAccount } from '../session/provider';
import { Page, Title, Copy, Card, Field, Button, ErrorText, LoadingSkeleton, palette } from '../components/ui';
import {signupBenefits} from '../../../../src/lib/platform-copy.js';
import {isNumericEmailOtp,normalizeManagedAuthEmail} from '../../../../src/lib/auth-flow.js';
import {TRANSPORTER_KINDS,transporterKindLabel} from '../../../../src/lib/transporter-kind.js';
import {TRANSPORTER_SIGNUP_GUIDANCE} from '../../../../src/lib/transporter-signup-choices.js';
import {networkAuthContinuation} from '../../../../src/lib/network-return-intent.js';
import {logisticsHandle} from '../api/logistics-directory';
type AuthMode = 'LOGIN'|'SIGNUP';
type SignupAudience = 'PROVIDER'|'BUSINESS';
type AuthHandoff = {token:string;mode:AuthMode;audience:SignupAudience;from?:string;continuation?:string};
const message = (error: unknown) => error instanceof Error ? error.message : 'Please try again.';
function loginContinuation(session:AccountSession,from:unknown,continuation?:unknown){
 if(from==='app-link')return customerAppLinkDestination(session,continuation);
 const target=continuation&&from==='capacity'?nativeNetworkDestination(session,continuation):'';
 if(target)return target;
 if((from==='workspaces'||from==='business-setup')&&(session.state!=='JOIN_FLEET'||session.user.businessWorkspaceEligible))return from==='business-setup'?'/workspaces?start=business':'/workspaces';
 if(session.state!=='ACTIVE')return '';
 if(from==='partner-discovery'&&['TRANSPORTER','DRIVER'].includes(session.user.role)){
  if(!continuation)return '/for-transporters?view=directory';
  const target=networkAuthContinuation('EXISTING',from,continuation);
  const handle=new URLSearchParams(target.slice(2)).get('partnerQuery')?.slice(1);
  if(logisticsHandle(handle))return `/logistics-partner?${new URLSearchParams({handle})}`;
 }
 if(from==='partner-invite')return '/partner-invite';
 if(from==='support')return '/support';
 if(from==='capacity'&&session.user.role==='CUSTOMER'&&session.user.selectedBusinessWorkspace?.permissions.capacity)return '/?view=private';
 if(from==='tracking'&&(session.user.selectedBusinessWorkspace?.permissions.tracking||hasPersonalTrackingAccount(session)))return '/business-tracking';
 return '';
}
function completedSignInDestination(session:AccountSession,mode:AuthMode,audience:SignupAudience,from:unknown,continuation:unknown){
 const target=mode==='SIGNUP'&&audience==='PROVIDER'&&from==='capacity'?'':loginContinuation(session,from,continuation);
 if(target)return target;
 if(from==='app-link'&&customerAppLinkTask(continuation)&&(session.state==='JOIN_FLEET'||session.state==='ACTIVE'))return customerAppLinkHref('/account',continuation);
 const businessSetup=mode==='SIGNUP'?audience==='BUSINESS':from==='capacity';
 if(businessSetup&&(session.state==='ONBOARDING'||session.state==='JOIN_FLEET'&&session.user.businessWorkspaceEligible)){
  return session.user.businessInvitations?.length?'/workspaces':'/workspaces?start=business';
 }
 if(session.state==='ONBOARDING')return mode==='SIGNUP'?'/account?setup=provider':'/signup';
 return session.user.role==='CUSTOMER'?businessHome(session.user.selectedBusinessWorkspace):workspaceHome(session);
}
export default function AccountScreen() {
  const account = useAccount();
  const params=useLocalSearchParams<{from?:string;continue?:string;setup?:string;tab?:string;q?:string;provider?:string;truck?:string}>(),{setup,tab}=params;
  const [committed,setCommitted]=useState<{actorId:string;kind:'ONBOARDING'|'JOIN_FLEET'}|null>(null);
  if (account.busy) return <Page><LoadingSkeleton layout="detail" accessibilityLabel="Restoring your account" /></Page>;
  if (!account.session) return <AuthEntry mode="LOGIN" />;
  const continuation=loginContinuation(account.session,params.from,params.continue);if(continuation)return <Redirect href={continuation}/>;
  if ((account.session.state === 'ONBOARDING'||account.session.user.role==='CUSTOMER')&&setup==='provider') return account.session.user.usernameChosen===false?<ChooseUsername key={account.session.user.id} actorId={account.session.user.id}/>:<Onboarding key={account.session.user.id} committed={committed?.actorId===account.session.user.id&&committed.kind==='ONBOARDING'} onCommitted={()=>setCommitted({actorId:account.session!.user.id,kind:'ONBOARDING'})}/>;
  if ((account.session.state==='ONBOARDING'||account.session.state==='JOIN_FLEET'&&account.session.user.businessWorkspaceEligible)&&setup==='business') return <BusinessWorkspaces startBusiness/>;
  if (account.session.state === 'ONBOARDING'&&params.from==='capacity')return <Redirect href={account.session.user.businessInvitations?.length?'/workspaces':'/workspaces?start=business'}/>;
  if (account.session.state === 'ONBOARDING') return <Redirect href="/signup"/>;
  if (account.session.state === 'JOIN_FLEET') return account.session.user.usernameChosen===false?<ChooseUsername key={account.session.user.id} actorId={account.session.user.id}/>:<Invitations key={account.session.user.id} committed={committed?.actorId===account.session.user.id&&committed.kind==='JOIN_FLEET'} onCommitted={()=>setCommitted({actorId:account.session!.user.id,kind:'JOIN_FLEET'})}/>;
  if(account.session.state==='ACTIVE'&&['DRIVER','TRANSPORTER'].includes(account.session.user.role)&&account.session.user.usernameChosen===false)return <ChooseUsername key={account.session.user.id} actorId={account.session.user.id}/>;
  if(hasPersonalTrackingAccount(account.session))return <Redirect href="/business-tracking"/>;
  if(account.session.user.role==='CUSTOMER')return <Redirect href={businessHome(account.session.user.selectedBusinessWorkspace)}/>;
  const capabilities=workspaceCapabilities(account.session);
  if (hasProviderHome(account.session)) return <ProviderHomeScreen key={account.session.user.id} requested={tab} capabilities={capabilities} market={providerMarketContext(params)}/>;
  return <Dashboard />;
}
function ProviderHomeScreen({requested,capabilities,market}:{requested?:string;capabilities:ReturnType<typeof workspaceCapabilities>;market:ReturnType<typeof providerMarketContext>}){
 const tabs=providerHomeTabs(capabilities);
 const view=providerHomeTab(capabilities,requested);
 const [visited,setVisited]=useState<string[]>(()=>[view]);
 if(!visited.includes(view))setVisited([...visited,view]);
 if(view==='network')return <Redirect href="/network"/>;
 const homeViews=[...tabs.map(tab=>tab.id),'market'];
 const back=view==='market'?tabs[0]:undefined;
 return <View testID={`provider-home-${view}`} style={{flex:1,backgroundColor:'#fff'}}>
  {back?<View style={{alignItems:'flex-start',paddingHorizontal:10,paddingVertical:6}}><Button secondary message={back.id==='capacity'?'My capacity':'Manage vehicles'} onPress={()=>router.setParams({tab:back.id})}/></View>:null}
  {homeViews.map(id=>visited.includes(id)?<HomePane key={id} active={view===id}>
   {id==='capacity'?<DriverHome active={view===id}/>:id==='vehicles'?<FleetScreen embeddedHome active={view===id}/>:<PublicCapacityHome key={JSON.stringify(market)} {...market} active={view===id}/>}
  </HomePane>:null)}
 </View>;
}
function HomePane({active,children}:{active:boolean;children:React.ReactNode}){
 return <View style={{flex:1,display:active?'flex':'none'}} aria-hidden={!active} accessibilityElementsHidden={!active} importantForAccessibility={active?'auto':'no-hide-descendants'}>{children}</View>;
}
export function AuthEntry({mode}:{mode:AuthMode}) {
 const {t}=useLanguage();
  const account = useAccount();
  const path=usePathname();
  const {setup,from:routeFrom,continue:routeContinuation}=useLocalSearchParams<{setup?:string;from?:string;continue?:string}>();
  const requestedAudience:SignupAudience|undefined=setup==='business'||routeFrom==='workspaces'?'BUSINESS':setup==='provider'?'PROVIDER':undefined;
  const [selection,setSelection]=useState({setup,routeFrom,routeContinuation,audience:requestedAudience??'PROVIDER'});
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [handoff, setHandoff] = useState<AuthHandoff|null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const applyRoute=mode==='SIGNUP'&&!busy&&!handoff&&
   (selection.setup!==setup||selection.routeFrom!==routeFrom||selection.routeContinuation!==routeContinuation);
  const audience=applyRoute&&requestedAudience?requestedAudience:selection.audience;
  if(applyRoute)setSelection({setup,routeFrom,routeContinuation,audience});
  const from=handoff?handoff.from:routeFrom;
  const continuation=handoff?handoff.continuation:routeContinuation;
  const lock=useRef(false);
  const attempt = async (run:()=>Promise<void>) => {
   if(lock.current)return;
   lock.current=true;
   setBusy(true);
   setError('');
   try{await run();}catch(error){setError(message(error));}
   finally{lock.current=false;setBusy(false);}
  };
  const submit = () => attempt(async()=>{
   if(!handoff){
    const address=normalizeManagedAuthEmail(email);
    if(!address){setError('Enter a valid email address.');return;}
    const destination={mode,audience,from,continuation};
    const token=await account.requestCode(address);
    setEmail(address);
    setHandoff({token,...destination});
    return;
   }
   if(!isNumericEmailOtp(code)){setError('Enter the six-digit email code.');return;}
   const next=await account.verifyCode(handoff.token,code.trim());
   if(!next)throw new Error('Sign-in could not be confirmed. Please try again.');
   const target=completedSignInDestination(next,handoff.mode,handoff.audience,handoff.from,handoff.continuation);
   if(target!==path)router.replace(target);
  });
  const accountError=mode==='SIGNUP'&&account.restoreRequiresSignIn&&!account.cleanupRequired?'':account.error;
  const signIn=mode==='LOGIN';
  const addingTransporter=from==='capacity'&&typeof continuation==='string'&&continuation.startsWith('/?view=private&partners=find');
  const recipient=handoff?<Copy>{t('Enter the code sent to {email}.',{email})}</Copy>:null;
  const entry=<>
    {signIn?<View style={{flexDirection:'row',alignItems:'flex-start',gap:12}}>
      <View style={{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:palette.blueSoft}}><AppIcon name={handoff?'key':'shield'} color={palette.blue} size={22}/></View>
      <View style={{flex:1,minWidth:0,gap:4}}>
        <Title message={handoff?'Enter your code':'Sign in'}/>
        {recipient||<Copy message={from==='workspaces'?'Sign in to view your invitations.':addingTransporter?'Sign in to add transporters to your network.':from==='capacity'?'Sign in to see vehicles your transport partners share with you.':'Enter your email to sign in securely.'}/>}
      </View>
    </View>:<><Title message={handoff?'Enter your code':'Create an account'}/>{recipient||<Copy message={from==='workspaces'?'Verify your email to view your invitations.':'Choose your account type, then verify your email.'}/>}</>}
    <ErrorText message={error || accountError} />
    {account.cleanupRequired && <Button secondary message="Retry sign-out" busy={busy} onPress={()=>void attempt(account.signOut)} />}
    {account.restoreRetryable&&!account.cleanupRequired&&!handoff&&<Button secondary message="Try saved sign-in again" busy={account.busy||busy} onPress={()=>void attempt(async()=>{await account.reload();})}/>}
    {mode==='SIGNUP'&&!handoff?<View accessibilityRole="radiogroup" accessibilityLabel={t('Account type')} style={{gap:8}}>{([
      ['BUSINESS','Plan freight with your transporters','Logistics team','network',signupBenefits.business[0]],
      ['PROVIDER','Manage vehicles and share capacity','Transporter','truck',signupBenefits.provider[2]],
    ] as const).map(([value,label,detail,icon,benefit])=>{
      const selected=audience===value;
      return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={t(label)} accessibilityHint={t(detail)} aria-checked={selected} accessibilityState={{checked:selected,disabled:busy}} disabled={busy} onPress={()=>setSelection(current=>({...current,audience:value}))} style={{flexDirection:'row',alignItems:'center',gap:9,minHeight:60,padding:10,borderWidth:1,borderColor:selected?palette.blue:palette.border,borderRadius:10,backgroundColor:selected?palette.blueSoft:palette.surface}}>
        <View style={{width:34,height:34,alignSelf:'flex-start',alignItems:'center',justifyContent:'center',backgroundColor:selected?palette.surface:palette.blueSoft,borderRadius:8}}><AppIcon name={icon} color={palette.blue} size={20}/></View>
        <View style={{flex:1,gap:3}}><Text style={{color:palette.ink,fontSize:15,lineHeight:20,fontWeight:'700'}}>{t(label)}</Text><Text style={{color:palette.muted,fontSize:12,lineHeight:16}}>{t(detail)}</Text>{selected?<Text style={{color:palette.ink,fontSize:12,lineHeight:17}}>{t(benefit)}</Text>:null}</View>
        {selected?<AppIcon name="check" color={palette.blue} size={18}/>:<View style={{width:18,height:18,borderRadius:9,borderWidth:1.5,borderColor:palette.controlBorder}}/>}
      </Pressable>;
    })}</View>:null}
    {!handoff ? <Field message="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy} onSubmitEditing={submit} /> : <><Field message="Sign-in code" accessibilityHint={t('Enter the six-digit email code.')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} editable={!busy} onSubmitEditing={submit} /><Copy message="Codes expire after ten minutes and can be used once."/></>}
    <Button label={t(handoff ? 'Sign in' : 'Send code')} onPress={submit} busy={busy} />
    {mode==='SIGNUP'&&!handoff?<AppLink href="/about" message="See how Loadgistic works" style={{minHeight:44,paddingVertical:12,color:palette.blue}}/>:null}
    {!!handoff && <Button secondary compact={signIn} message="Use another email or resend" onPress={() => { setHandoff(null); setCode(''); setError(''); }} busy={busy} />}
    {!handoff?<Text style={{color:palette.muted,fontSize:13,lineHeight:19}}>{t('No password needed.')}</Text>:null}
      <View style={{flexDirection:'row',gap:4,flexWrap:'wrap',alignItems:'center',borderTopWidth:1,borderColor:palette.borderSoft}}>
        <Copy message={signIn?"Don't have an account?":"Already have an account?"}/>
        <AppLink href={withNetworkReturn(signIn
          ?from==='workspaces'?'/signup?from=workspaces&setup=business':from==='capacity'?'/signup?from=capacity&setup=business':'/signup'
          :from==='workspaces'?'/account?from=workspaces':from==='capacity'?'/account?from=capacity':'/account',continuation)}
          message={signIn?'Sign up':'Sign in'} style={{minHeight:44,paddingVertical:12,color:palette.blue,fontWeight:'700'}}/>
      </View>
    <AppLink href={withNetworkReturn(from==='workspaces'?'/review-access?from=workspaces':continuation&&from==='capacity'?'/review-access?from=capacity':'/review-access',continuation)} message="Review access" style={{color:palette.muted,fontSize:13,paddingVertical:12,minHeight:44}}/>
  </>;
  return <Page compact><View style={{width:'100%',maxWidth:480,alignSelf:'center',padding:14,gap:12,borderWidth:1,borderColor:palette.borderSoft,borderRadius:14,backgroundColor:palette.surface}}>{entry}</View></Page>;
}
function SignOut() { const account = useAccount(); const [error, setError] = useState(''); return <><ErrorText message={error} /><Button secondary message="Sign out" onPress={() => { void account.signOut().then(()=>router.replace('/')).catch(error => setError(message(error))); }} /></>; }
function Onboarding({committed,onCommitted}:{committed:boolean;onCommitted:()=>void}) {
  const {t}=useLanguage();
  const account = useAccount(),lock=useRef(false);
  const [transporterType,setTransporterType]=useState('');
  const [fleetHandle,setFleetHandle]=useState('');
  const [firstName, setFirstName] = useState(''), [lastName, setLastName] = useState(''), [accountName, setAccountName] = useState(''), [phone, setPhone] = useState(''), [drivesTruck,setDrivesTruck]=useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const fleet=transporterType==='FLEET_TRANSPORTER';
  const personalHandle=account.session!.user.username;
  const handle=fleet?fleetHandle:personalHandle;
  const signupReady=Boolean(transporterType)&&(!fleet||/^[a-z0-9][a-z0-9_-]{1,63}$/.test(fleetHandle)&&fleetHandle!==personalHandle);
  const submit = async () => {
    if(lock.current||!committed&&!signupReady)return;
    lock.current=true;
    setBusy(true);
    setError('');
    try {
      if(!committed){
        await account.request('/api/mobile/onboarding', {firstName,lastName,accountName,handle,phone,applicationType:'TRANSPORT_PROVIDER',transporterType,drivesTruck:!fleet||drivesTruck});
        onCommitted();
      }
      const refreshed=await account.reload();
      if(refreshed?.state==='ACTIVE')router.replace('/account');
    } catch (error) { setError(message(error)); }
    finally { lock.current=false;setBusy(false); }
  };
  if(committed)return <Page><Title message="Set up your transporter account"/><Copy message="Your account is saved. Try again to open your workspace."/><ErrorText message={error||account.error}/><Button message="Try again" busy={busy} onPress={submit}/><SignOut/></Page>;
  return <Page><Title message="Set up your transporter account"/><ErrorText message={error} />
    <View accessibilityRole="radiogroup" accessibilityLabel={t('Choose your transporter type.')} style={{gap:8}}>
      <Copy message="Choose your transporter type."/>
      {TRANSPORTER_KINDS.map(type=>{
        const checked=transporterType===type;
        const guidance=t(TRANSPORTER_SIGNUP_GUIDANCE[type as keyof typeof TRANSPORTER_SIGNUP_GUIDANCE]);
        return <Pressable key={type} accessibilityRole="radio" accessibilityLabel={t(transporterKindLabel(type))} accessibilityHint={guidance} accessibilityState={{checked,disabled:busy}} disabled={busy} onPress={()=>setTransporterType(type)} style={{flexDirection:'row',alignItems:'flex-start',gap:10,padding:10,borderWidth:1,borderColor:checked?palette.blue:palette.border,borderRadius:10,backgroundColor:checked?palette.blueSoft:palette.surface}}>
          {checked?<AppIcon name="check" color={palette.blue} size={18}/>:<View style={{width:18,height:18,borderRadius:9,borderWidth:1.5,borderColor:palette.controlBorder}}/>}
          <View style={{flex:1,gap:3}}>
            <Text style={{color:palette.ink,fontSize:15,lineHeight:20,fontWeight:'700'}}>{t(transporterKindLabel(type))}</Text>
            <Text style={{color:palette.muted,fontSize:13,lineHeight:18}}>{guidance}</Text>
          </View>
        </Pressable>;
      })}
    </View>
    <Field message="Account name" value={accountName} onChangeText={setAccountName} autoComplete="nickname" maxLength={140} editable={!busy}/><Copy message="Use your name or a name for your transport work."/>
    {fleet?<View style={{gap:3}}><Field message="Transporter profile username" value={fleetHandle} onChangeText={value=>setFleetHandle(value.replace(/^@/,'').toLowerCase())} autoCapitalize="none" autoCorrect={false} maxLength={64} editable={!busy}/><Copy message="Choose a separate username for your fleet."/></View>:account.session?.user.usernameChosen?<View style={{gap:3}}><Copy message="Transporter profile username"/><Text style={{fontWeight:'600',color:palette.ink}}>{'@'+account.session.user.username}</Text></View>:null}
    <Text style={{fontSize:17,fontWeight:'700',color:'#0b1d3a'}}>{t('Account manager')}</Text><Copy message="Only your first name is shown as Account manager."/>
    <Field message="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" maxLength={100} editable={!busy} />
    <Field message="Last / father name" value={lastName} onChangeText={setLastName} autoComplete="family-name" maxLength={100} editable={!busy} /><Copy message="Your last or father’s name stays private."/>
    <Field message="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={32} editable={!busy} />
    {fleet?<View style={{flexDirection:'row',alignItems:'center',gap:12}}><Switch accessibilityLabel={t('I drive a vehicle')} value={drivesTruck} onValueChange={setDrivesTruck} disabled={busy}/><View style={{flex:1}}><Copy message="I drive a vehicle"/><Copy message="Keep my driving controls on Home."/></View></View>:null}
    <Button message="Create account" onPress={submit} busy={busy} disabled={!signupReady}/><SignOut />
  </Page>;
}
type Invitation = { id: string; organization_name: string; driver_name: string; can_accept: boolean };
function Invitations({committed,onCommitted}:{committed:boolean;onCommitted:()=>void}) {
 const {t}=useLanguage();
  const account = useAccount(),lock=useRef(false); const request = account.request; const [items, setItems] = useState<Invitation[]>([]), [busy, setBusy] = useState(false),[loading,setLoading]=useState(true), [error, setError] = useState('');
  useEffect(() => { let mounted = true;if(committed)return;request('/api/mobile/invitations').then(value => { if (mounted) setItems((value as { invitations: Invitation[] }).invitations); }).catch(error => { if (mounted) setError(message(error)); }).finally(()=>{if(mounted)setLoading(false);}); return () => { mounted = false; }; }, [request,committed]);
  const accept = async (id?: string) => { if(lock.current)return;lock.current=true;setBusy(true); setError(''); try { if(!committed){await account.request('/api/mobile/invitations', { invitationId: id });onCommitted();}await account.reload(); } catch (error) { setError(message(error)); } finally { lock.current=false;setBusy(false); } };
  if(committed)return <Page><Title message="Join your fleet"/><Copy message="Your fleet membership is saved. Try again to open your workspace."/><ErrorText message={error||account.error}/><Button message="Try again" busy={busy} onPress={()=>{void accept();}}/><SignOut/></Page>;
  return <Page><Title message={"Join your fleet"}/><ErrorText message={error} />{loading&&!items.length&&<LoadingSkeleton layout="list"/>}{items.map(item => <Card key={item.id}><Title>{item.organization_name}</Title><Copy>{t('Fleet driver invitation for {name}',{name:item.driver_name})}</Copy>{item.can_accept && <Button message="Join fleet" busy={busy} onPress={() => accept(item.id)} />}</Card>)}{!busy&&!loading&&!error && !items.length && <Copy message={"No pending invitation. Ask your fleet owner to invite this email."}/>}<SignOut /></Page>;
}
type DashboardData = { profilePublished: boolean | null; counts: { label: string; value: number }[]; recent: { id: string; code: string; origin: string; destination: string; summary: string; status: string }[] };
function Dashboard() {
  const {t}=useLanguage();
  const account = useAccount(), session = account.session!;
  const { data, error, reload } = useAccountQuery<DashboardData>('/api/mobile/dashboard');
  return <Page><Title>{session.user.providerAccountName || session.user.organizationName || session.user.businessName || session.user.name}</Title><Copy>{t(session.user.role === 'DRIVER' ? 'Your driving workspace' : 'Your transport workspace')}</Copy><ErrorText message={error} />
    {!session.access?.granted ? <Card><Title message={"Workspace access is limited"}/><Copy message={"This account is not linked to a transport workspace."}/><ActionLink href="/support" message="Support" icon="help"/></Card> : <>
      {!data && !error && <LoadingSkeleton accessibilityLabel="Loading your dashboard" />}
      {!!error && <Button message="Try again" onPress={() => { void reload(); }} />}
      <ProfileSetup published={data?.profilePublished} /><ActionLink href="/manage-capacity" message="Vehicle capacity" icon="location"/>
      <ActionLink href="/shipments" message="Tracking" icon="route"/>
      {session.user.operatingModel!=='COMPANY_DRIVER'&&<ActionLink href="/fleet" message="Vehicles and drivers" icon="truck"/>}
      <ActionLink href="/network?view=vehicles" message="Who can see my vehicles" icon="network"/>
      {session.user.role!=='DRIVER'&&<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{data?.counts.map(item => <View key={item.label} style={{ width: '48%' }}><Card><Copy>{t(item.label)}</Copy><Title>{item.value}</Title></Card></View>)}</View>}
      <Title message={"Recent tracking"}/>{data?.recent.length === 0 && <Copy message={"No tracking activity yet."}/>}
      {data?.recent.map(item => <Card key={item.id}><Text>{item.code}</Text><Copy>{item.origin} → {item.destination}</Copy><Copy>{item.summary}</Copy><Copy>{t(statusLabel(item.status))}</Copy><AppLink href={{ pathname: '/shipment-detail', params: { id: item.id } }} style={{ color: '#155eef', paddingVertical: 12 }} message={"Open shipment"}/></Card>)}
    </>}
  </Page>;
}
