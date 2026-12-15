import {Redirect,useLocalSearchParams} from 'expo-router';
import {networkPartnersIntent} from '../../../../src/lib/network-return-intent.js';
import {withNetworkReturn} from '../navigation/network-return';
import {useAccount} from '../session/provider';
import {Page,LoadingSkeleton} from '../components/ui';

export default function Directory(){
 const {q}=useLocalSearchParams<{q?:string}>(),account=useAccount();
 if(account.busy)return <Page><LoadingSkeleton layout="map"/></Page>;
 if(account.session?.state!=='ACTIVE'){
  const target=networkPartnersIntent('private',q?'find':'connections',q)||networkPartnersIntent('private','connections','');
  return <Redirect href={withNetworkReturn(account.session?'/workspaces?start=business':'/account?from=capacity',target)}/>;
 }
 if(!['CUSTOMER','TRANSPORTER','DRIVER'].includes(account.session.user.role))return <Redirect href={withNetworkReturn('/workspaces',networkPartnersIntent('private',q?'find':'connections',q))}/>;
 return <Redirect href={q&&typeof q==='string'?'/network?'+new URLSearchParams({q:q.slice(0,120)}):'/network'}/>;
}
