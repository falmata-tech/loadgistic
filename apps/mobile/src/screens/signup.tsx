import {nativeNetworkDestination} from '../navigation/network-return';
import {Redirect,router,useLocalSearchParams} from 'expo-router';
import {useAccount} from '../session/provider';
import {AuthEntry} from './account';
import {Button,Copy,LoadingSkeleton,Page,Title,palette} from '../components/ui';
import {AppIcon} from '../components/app-icon';
import {AppLink} from '../components/app-link';
import {signupBenefits} from '../../../../src/lib/platform-copy.js';
import {useLanguage} from '../localization/provider';
import {Text,View} from 'react-native';

function AccountChoice({icon,title,description,action,onPress,secondary=false}:{icon:'truck'|'network';title:string;description:string;action:string;onPress:()=>void;secondary?:boolean}){
 return <View style={{gap:10,padding:12,borderWidth:1,borderColor:palette.border,borderRadius:10,backgroundColor:palette.surface}}>
   <View style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}>
     <View style={{width:34,height:34,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:palette.blueSoft}}><AppIcon name={icon} color={palette.blue} size={20}/></View>
     <View style={{flex:1,gap:3}}><Text accessibilityRole="header" style={{fontSize:16,lineHeight:21,fontWeight:'700',color:palette.ink}}>{title}</Text><Text style={{fontSize:13,lineHeight:19,color:palette.muted}}>{description}</Text></View>
   </View>
   <Button compact secondary={secondary} label={action} onPress={onPress}/>
 </View>;
}

export default function Signup(){
 const account=useAccount(),{setup,from,continue:continuation}=useLocalSearchParams<{setup?:string;from?:string;continue?:string}>();
 const {t}=useLanguage();
 if(account.busy)return <Page><LoadingSkeleton layout="detail"/></Page>;
 if(!account.session)return <AuthEntry mode="SIGNUP"/>;
 const target=from==='capacity'&&continuation?nativeNetworkDestination(account.session,continuation):'';
 if(target)return <Redirect href={target}/>;
 if(account.session.state==='ONBOARDING'&&setup==='business')return <Redirect href="/workspaces?start=business"/>;
 if(account.session.state==='ONBOARDING'&&account.session.user.businessInvitations?.length)return <Redirect href="/workspaces"/>;
 if(account.session.state==='ONBOARDING')return <Page><Title message="Choose your account"/><Copy message="Your email is verified. Choose how you will use Loadgistic."/>
  <View style={{gap:8}}>
   <AccountChoice icon="truck" title={t('Transporter')} description={t(signupBenefits.provider[1])} action={t('Continue as a transporter')} onPress={()=>router.replace('/account?setup=provider')}/>
   <AccountChoice icon="network" title={t('Logistics provider')} description={t(signupBenefits.business[0])} action={t('Continue as a logistics provider')} onPress={()=>router.replace('/account?setup=business')} secondary/>
  </View>
  <AppLink href="/about" message="See how Loadgistic works" style={{minHeight:44,paddingVertical:12,color:palette.blue}}/>
 </Page>;
 return <Redirect href="/"/>;
}
