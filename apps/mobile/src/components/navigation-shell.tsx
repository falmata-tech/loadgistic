import {useContext,useEffect,useRef,useState,type PropsWithChildren} from 'react';
import {Image,Keyboard,Modal,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,type ImageStyle} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useGlobalSearchParams,usePathname,type Href} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {useAccount} from '../session/provider';
import {useLanguage} from '../localization/provider';
import {languages} from '../localization/controller';
import {aboutDestination,activeDestination,hasWorkspace,isWorkspace,navigationTarget,phoneDestinations,workspaceDestinations,type Destination} from '../navigation/destinations';
import {AppIcon,type IconName} from './app-icon';
import {Button,ErrorText,palette} from './ui';
import {ExternalButton} from './public-details';
import {ChatUpdatesButton,useChatUpdates} from '../session/chat-alert-provider';
import {blockChatReading} from '../session/chat-visibility';
import {BackgroundNoticeLayout} from './background-notice-layout';
import {ProfileSignInProvider} from './profile-sign-in';
import {ChooseUsername} from './choose-username';
import {navigationHeaderEdges} from '../location/background-notice';
import {readPartnerInvite} from '../navigation/partner-invite-storage';
import {logisticsDirectoryFilters,logisticsDirectoryHref} from '../../../../src/lib/logistics-directory-links';

const resources:Destination[]=[aboutDestination,{href:'/privacy',label:'Privacy',icon:'shield'}];
const utilityPaths=new Set(['/support','/account-settings','/business-account']);

// These screens own the next step, including any invitation or tracking context.
const taskEntryPaths=new Set(['/account','/signup','/review-access','/partner-invite','/visitor-tracking','/visitor-shipment','/link-unavailable','/delete-account']);

function WorkspaceBrand(){
 const {width,fontScale}=useWindowDimensions();
 return width<360*Math.max(1,fontScale)
  ?<Image source={require('../../assets/loadgistic-icon.png')} style={styles.brandIcon}/>
  :<Wordmark/>;
}
function Wordmark(){return <Image source={require('../../assets/loadgistic-wordmark-on-white.png')} style={styles.wordmarkLogo as ImageStyle}/>;}

export function NavigationShell({children}:PropsWithChildren){
 const account=useAccount(),language=useLanguage(),{t}=language,path=usePathname();
 const {view,origin,tab,role,...directoryParams}=useGlobalSearchParams<{role?:string;view?:string;origin?:string;tab?:string;q?:string;after?:string;examples?:string}>();
 const [profileSignIn,setProfileSignIn]=useState<symbol|null>(null);
 const privatePreview=!account.session&&path==='/'&&view==='private';
 const signInHref=privatePreview?'/account?from=capacity':'/account';
 const showGuestActions=!account.session&&!account.busy&&!account.cleanupRequired&&!profileSignIn&&!taskEntryPaths.has(path);
 const signUpHref=path==='/'?(privatePreview?'/signup?from=capacity&setup=business':'/signup?setup=business'):path==='/for-transporters'?'/signup?setup=provider':null;
 const updates=useChatUpdates();
 const noticeAbove=useContext(BackgroundNoticeLayout);
 const [menuState,setMenuState]=useState<{kind:'all'|'language';actorId:string|null}|null>(null),[keyboard,setKeyboard]=useState(false),[signingOut,setSigningOut]=useState(false),[error,setError]=useState('');
 const [invitePending,setInvitePending]=useState(false);
 const inviteActor=account.session?.user.id;
 useEffect(()=>{let active=true;if(inviteActor&&path!=='/partner-invite')void readPartnerInvite().then(token=>{if(active)setInvitePending(!!token);});return()=>{active=false;};},[inviteActor,path]);
 const menu=menuState?.actorId===(account.session?.user.id||null)?menuState?.kind:null;
 const setMenu=(kind:'all'|'language'|null)=>setMenuState(kind?{kind,actorId:account.session?.user.id||null}:null);
 const overlay=useRef({});useEffect(()=>{const source=overlay.current;blockChatReading(source,menu!==null);return()=>blockChatReading(source,false);},[menu]);
 const workspace=isWorkspace(path,account.session)||['/account','/workspaces'].includes(path),active=activeDestination(path,workspace,account.session);
 const member=hasWorkspace(account.session),signedIn=Boolean(account.session),privateDestinations=member?workspaceDestinations(account.session):[];
 const providerMember=member&&['TRANSPORTER','DRIVER'].includes(account.session?.user.role||'');
 const homeHref=providerMember?'/account':'/';
 const accountHref=account.session?.user.role==='CUSTOMER'?'/business-account':'/account-settings';
 const destinations=phoneDestinations(account.session);
 const bottomPaths=new Set(destinations.map(item=>item.href));
 const extras=privateDestinations.filter(item=>!bottomPaths.has(item.href));
 const workItems=extras.filter(item=>!utilityPaths.has(item.href));
 const utilityItems=extras.filter(item=>utilityPaths.has(item.href));
 const selectedDestination=path==='/account'&&tab==='vehicles'&&workItems.some(item=>item.href==='/account?tab=vehicles')?'/account?tab=vehicles':active;
 const moreSelected=[...extras,...resources].some(item=>item.href===selectedDestination);
 const primary=destinations.some(item=>item.href===path);
 const contextualBack=path==='/practice'||path==='/transporter'&&['directory','capacity','tracking','partners'].includes(origin||'');
 useEffect(()=>{const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboard(true)),hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboard(false));return()=>{show.remove();hide.remove();};},[]);
 function open(kind:'all'|'language'){Keyboard.dismiss();setError('');setMenu(kind);}
 function navigate(href:string){
  if(href==='#menu'){open('all');return;}
  setMenu(null);Keyboard.dismiss();
  const target=navigationTarget(path,href,account.session,tab);
  if(!target)return;
  const homeView=/^\/account\?tab=(capacity|vehicles)$/.exec(target)?.[1];
  if(path==='/account'&&homeView)router.setParams({tab:homeView});
  else router.navigate(target as Href);
 }
 function goBack(){
  if(router.canGoBack()){router.back();return;}
  if(path==='/logistics-provider'){
   const filters=logisticsDirectoryHref('',logisticsDirectoryFilters(directoryParams));
   navigate('/for-transporters?view=directory'+(role==='owner'||role==='driver'?'&role='+role:'')+(filters?'&'+filters.slice(1):''));
   return;
  }
  navigate(path==='/logistics-partner'||(providerMember&&path==='/for-transporters')?'/network':homeHref);
 }
 async function signOut(){if(signingOut)return;setSigningOut(true);setError('');try{await account.signOut();setMenu(null);router.replace('/');}catch{setError(t('Sign-out could not finish. Please try again.'));}finally{setSigningOut(false);}}
 if(account.session?.user.usernameChosen===false&&account.session.state==='ACTIVE'&&['TRANSPORTER','DRIVER'].includes(account.session.user.role)&&!['/account','/signup','/workspaces','/about','/transporter','/privacy','/delete-account','/visitor-tracking','/visitor-shipment','/link-unavailable'].includes(path)){
  return <SafeAreaView style={styles.root}><StatusBar style="dark"/><ChooseUsername key={account.session.user.id} actorId={account.session.user.id}/></SafeAreaView>;
 }
 return <View style={styles.root}><StatusBar style="dark"/>
  <SafeAreaView edges={navigationHeaderEdges(noticeAbove)} style={styles.headerSafe}><View style={styles.header}>
   {!primary&&!contextualBack&&<IconButton icon="back" label={t('Back')} onPress={goBack} />}
   <Pressable accessibilityRole="button" accessibilityLabel={t('Loadgistic home')} onPress={()=>navigate(homeHref)} style={styles.brand}>
    {showGuestActions&&signUpHref?<WorkspaceBrand/>:<Wordmark/>}
   </Pressable>
   {member&&<ChatUpdatesButton/>}
   <IconButton icon="language" label={t('Language')} onPress={()=>open('language')}/>
   {signedIn?<IconButton icon="user" label={t('Account')} onPress={()=>navigate(accountHref)}/>:showGuestActions&&<>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Sign in')} onPress={()=>navigate(signInHref)} style={({pressed})=>[styles.authAction,pressed&&styles.pressed]}>
     <Text style={styles.authLabel}>{t('Sign in')}</Text>
    </Pressable>
    {signUpHref&&<Pressable accessibilityRole="button" accessibilityLabel={t('Sign up')} onPress={()=>navigate(signUpHref)} style={({pressed})=>[styles.authAction,styles.active,pressed&&styles.signUpPressed]}>
     <Text style={[styles.authLabel,styles.activeText]}>{t('Sign up')}</Text>
    </Pressable>}
   </>}
  </View></SafeAreaView>
  {!!inviteActor&&invitePending&&path!=='/partner-invite'&&<View style={{paddingHorizontal:10,paddingBottom:4}}><Button secondary message="Resume partner invitation" onPress={()=>router.push('/partner-invite' as Href)}/></View>}
  <View style={styles.content}><ProfileSignInProvider value={setProfileSignIn}>{children}</ProfileSignInProvider></View>
  {!keyboard&&<SafeAreaView edges={['bottom','left','right']} style={styles.bottomSafe}><View style={styles.tabs} accessibilityRole="tablist">{destinations.map(item=>{
   const selected=selectedDestination===item.href||(item.href==='#menu'&&moreSelected);
   return <Pressable key={item.href} accessibilityRole="tab" accessibilityLabel={t(item.label)} aria-selected={selected} accessibilityState={{selected}} onPress={()=>navigate(item.href)}
    style={({pressed})=>[styles.tab,pressed&&styles.pressed,selected&&styles.selectedTab]}>
    <AppIcon name={item.icon} size={21} color={selected?palette.blue:palette.muted}/><Text style={[styles.tabText,selected&&styles.selectedTabText]}>{t(item.label)}</Text>
   </Pressable>;
  })}</View></SafeAreaView>}
  <Modal visible={menu!==null} transparent animationType="fade" onRequestClose={()=>setMenu(null)}><View style={styles.modal}>
   <Pressable style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no" onPress={()=>setMenu(null)}/>
   <SafeAreaView style={styles.sheet} edges={['top','bottom','left','right']}><View style={styles.menuHeading}><Text style={styles.heading}>{t(menu==='language'?'Language':'Menu')}</Text><IconButton icon="close" label={t('Close menu')} onPress={()=>setMenu(null)}/></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.menuContent}>
     {menu==='all'?<>
      {!member&&(signedIn||showGuestActions)&&<MenuItem item={{href:signInHref,label:signedIn?'Finish account setup':'Sign in',icon:'user'}} active={path==='/account'} onPress={()=>navigate(signInHref)}/>}
      {workItems.map(item=><MenuItem key={item.href} item={item} active={selectedDestination===item.href} onPress={()=>navigate(item.href)}/>)}
      {workItems.length>0&&<MenuDivider/>}
      {utilityItems.map(item=><MenuItem key={item.href} item={item} active={selectedDestination===item.href} onPress={()=>navigate(item.href)}/>)}
      {member&&<MenuRow icon="bell" label={updates.unreadCount>0?t('Updates · {count} new or waiting',{count:updates.unreadCount}):t('Updates')} onPress={()=>{setMenu(null);updates.open();}}/>}
      <MenuRow icon="language" label={t('Language')} onPress={()=>open('language')}/>
      <MenuDivider/>
      {resources.map(item=><MenuItem key={item.href} item={item} active={selectedDestination===item.href} onPress={()=>navigate(item.href)}/>)}
      <ExternalButton label={t('Terms')} url="https://loadgistic.com/terms" failureMessage="Could not open Terms. Please try again."
       renderButton={onPress=><MenuRow icon="document" label={t('Terms')} external onPress={onPress}/>}/>
      {account.session&&<><MenuDivider/><ErrorText message={error}/><Pressable accessibilityRole="button" accessibilityLabel={t('Sign out')} accessibilityState={{disabled:signingOut,busy:signingOut}} disabled={signingOut} onPress={()=>{void signOut();}} style={({pressed})=>[styles.row,pressed&&styles.pressed]}><AppIcon name="logout" size={20} color={palette.muted}/><Text style={styles.rowText}>{t('Sign out')}</Text></Pressable></>}
     </>:<><ErrorText message={language.error}/>{languages.map(item=><Pressable key={item.code} accessibilityRole="radio" aria-checked={item.code===language.locale} accessibilityState={{checked:item.code===language.locale,disabled:language.busy}} disabled={language.busy} onPress={()=>{void language.select(item.code);}} style={[styles.row,item.code===language.locale&&styles.active]}><AppIcon name="language" color={item.code===language.locale?'#fff':palette.muted}/><Text style={[styles.rowText,item.code===language.locale&&styles.activeText]}>{item.name}</Text>{item.code===language.locale&&<AppIcon name="check" color="#fff"/>}</Pressable>)}</>}
    </ScrollView>
   </SafeAreaView>
  </View></Modal>
 </View>;
}
function IconButton({icon,label,onPress}:{icon:IconName;label:string;onPress:()=>void}){return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[styles.iconButton,pressed&&styles.pressed]}><AppIcon name={icon} color={palette.ink}/></Pressable>;}
function MenuDivider(){return <View style={styles.divider} accessible={false}/>;}
function MenuItem({item,active,onPress}:{item:Destination;active:boolean;onPress:()=>void}){
 const {t}=useLanguage();
 return <MenuRow icon={item.icon} label={t(item.label)} active={active} onPress={onPress}/>;
}
function MenuRow({icon,label,active=false,external=false,onPress}:{
 icon:IconName;label:string;active?:boolean;external?:boolean;onPress:()=>void;
}){
 const color=active?palette.blue:palette.muted;
 return <Pressable accessibilityRole="button" accessibilityState={{selected:active}} onPress={onPress}
  style={({pressed})=>[styles.row,pressed&&styles.pressed,active&&styles.selectedTab]}>
  <AppIcon name={icon} size={20} color={color}/>
  <Text style={[styles.rowText,active&&styles.selectedTabText]}>{label}</Text>
  <AppIcon name={external?'external':'next'} size={17} color={color}/>
 </Pressable>;
}
const styles=StyleSheet.create({
 root:{flex:1,backgroundColor:palette.canvas},content:{flex:1},
 headerSafe:{backgroundColor:palette.surface,borderBottomWidth:1,borderColor:palette.border},
 header:{minHeight:56,paddingHorizontal:12,paddingVertical:3,flexDirection:'row',alignItems:'center',gap:4},
 brand:{flexGrow:1,flexShrink:1,flexBasis:0,minWidth:44,minHeight:48,flexDirection:'row',alignItems:'center'},
 brandIcon:{width:36,height:36,resizeMode:'contain',borderRadius:8},
 wordmarkLogo:{width:138,maxWidth:'100%',height:36,resizeMode:'contain'},
 iconButton:{minWidth:44,minHeight:48,justifyContent:'center',alignItems:'center',borderRadius:8},
 authAction:{minWidth:44,minHeight:44,flexShrink:1,paddingHorizontal:10,paddingVertical:6,justifyContent:'center',borderWidth:1,borderColor:palette.controlBorder,borderRadius:8},
 authLabel:{color:palette.ink,fontSize:13,fontWeight:'800',textAlign:'center'},
 signUpPressed:{backgroundColor:palette.bluePressed,borderColor:palette.bluePressed},
 bottomSafe:{backgroundColor:palette.surface,borderTopWidth:1,borderColor:palette.border},
 tabs:{flexDirection:'row',gap:4,padding:5},
 tab:{flex:1,minWidth:0,minHeight:50,paddingVertical:5,paddingHorizontal:3,gap:2,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'transparent',borderRadius:8},
 tabText:{fontSize:11,fontWeight:'700',color:palette.muted,textAlign:'center'},
 selectedTab:{backgroundColor:palette.blueSoft,borderColor:palette.controlBorder},
 selectedTabText:{color:palette.blue,fontWeight:'800'},
 pressed:{backgroundColor:palette.canvas},
 active:{backgroundColor:palette.blue,borderColor:palette.blue},
 activeText:{color:palette.surface,fontWeight:'800'},
 modal:{flex:1,backgroundColor:'rgba(11,29,58,.32)',alignItems:'flex-end'},
 sheet:{width:'91%',maxWidth:390,flexGrow:1,flexShrink:1,flexBasis:0,backgroundColor:palette.surface},
 menuHeading:{flexShrink:0,minHeight:54,flexDirection:'row',paddingHorizontal:18,alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:palette.border},
 heading:{fontSize:19,fontWeight:'800',color:palette.ink},
 menuContent:{padding:10,gap:2,paddingBottom:14},
 row:{minHeight:46,borderRadius:8,borderWidth:1,borderColor:'transparent',paddingHorizontal:10,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:12},
 rowText:{fontSize:15,fontWeight:'600',color:palette.ink,flex:1,minWidth:0},
 divider:{height:1,backgroundColor:palette.border,marginHorizontal:10,marginVertical:6},
});
