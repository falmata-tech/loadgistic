import {useEffect,useState} from 'react';
import {router} from 'expo-router';
import {Text} from 'react-native';
import type {DemoDispatchProvider} from '../../../../src/lib/demo-dispatch-providers.js';
import {networkPartnersIntent} from '../../../../src/lib/network-return-intent.js';
import {apiOrigin} from '../api/http';
import {loadCapacity,type CapacitySignal} from '../api/public-capacity';
import {useLanguage} from '../localization/provider';
import {withNetworkReturn} from '../navigation/network-return';
import {Choices} from './choices';
import {TransporterPreviewSheet} from './transporter-preview-sheet';
import {Button,Copy,LoadingSkeleton,palette} from './ui';
import {WorkspaceAction,WorkspaceFact} from './workspace-task';

type Props={partner:DemoDispatchProvider;close:()=>void};

const durations=[{id:'1',label:'1 day'},{id:'7',label:'7 days'},{id:'30',label:'30 days'}];
const vehicleTitle=(item:CapacitySignal)=>[item.platformNumber,item.truck].filter(Boolean).join(' · ');

// Read the same public vehicles as Show vehicles on map. The proposal exists
// only while this sheet is open and never calls the agreement endpoint.
export function PartnerReservationPreview({partner,close}:Props){
 const {t}=useLanguage();
 const [items,setItems]=useState<CapacitySignal[]|null>(null);
 const [attempt,retry]=useState(0),[failed,setFailed]=useState(false);
 const [selected,select]=useState(''),[choosing,choose]=useState(false);
 const [duration,setDuration]=useState('7');
 useEffect(()=>{
  const controller=new AbortController();
  const timeout=setTimeout(()=>{controller.abort();setFailed(true);},20000);
  let roster:CapacitySignal[]=[];
  void loadCapacity(apiOrigin,'',controller.signal,rows=>{roster=rows;},fetch,{provider:partner.handle})
   .then(()=>{
    if(controller.signal.aborted)return;
    setItems(roster.filter(row=>row.handle===partner.handle&&row.accountIsDemo===true));
   }).catch(()=>{if(!controller.signal.aborted)setFailed(true);})
   .finally(()=>clearTimeout(timeout));
  return ()=>{clearTimeout(timeout);controller.abort();};
 },[attempt,partner.handle]);
 const current=items?.find(row=>row.id===selected)??items?.[0];
 function signIn(){
  close();
  router.push(withNetworkReturn('/account?from=capacity',networkPartnersIntent('private','connections','','')));
 }
 return <TransporterPreviewSheet title={t(choosing?'Vehicle':'Dedicated vehicles')} subtitle={partner.name}
  close={close} back={choosing?()=>choose(false):undefined}>
  {failed?<Button secondary message="Retry" onPress={()=>{setFailed(false);retry(value=>value+1);}}/>:
   !items?<LoadingSkeleton layout="list"/>:
   !current?<Copy message="No shared vehicles yet."/>:
   choosing?<Choices value={current.id} options={items.map(row=>({id:row.id,label:vehicleTitle(row)}))}
    onChange={id=>{select(id);choose(false);}}/>:<>
    {items.length>1?<WorkspaceAction icon="truck" label={vehicleTitle(current)} detail={current.driver} onPress={()=>choose(true)}/>:
     <WorkspaceFact message="Vehicle" value={[vehicleTitle(current),current.driver].filter(Boolean).join(' · ')}/>}
    <Text style={{fontSize:15,fontWeight:'700',color:palette.ink}}>{t('Reserve a vehicle')}</Text>
    <Choices compact value={duration} options={durations.map(day=>({...day,label:t(day.label)}))} onChange={setDuration}/>
    <Copy message="Starts on acceptance. Offer expires after 48 hours."/>
    <Button message="Sign in to send request" onPress={signIn}/>
   </>}
 </TransporterPreviewSheet>;
}
