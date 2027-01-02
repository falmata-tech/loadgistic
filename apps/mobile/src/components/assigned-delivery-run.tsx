import {useState} from 'react';
import {router} from 'expo-router';
import {ScrollView} from 'react-native';
import {TRACKING_REFRESH_INTERVAL_MS,TRACKING_SESSION_REFRESH_INTERVAL_MS} from '../../../../src/lib/tracking-refresh-policy.js';
import {readRuns,runPath} from '../api/delivery-runs';
import {useAccountQuery} from '../hooks/account-query';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {useLanguage} from '../localization/provider';
import {DeliveryRunDetail} from './delivery-run-detail';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,Copy} from './ui';

export function AssignedDeliveryRun({shipmentId,disabled,fromHome=false}:{shipmentId:string;disabled:boolean;fromHome?:boolean}){
 const {t}=useLanguage();
 const [open,setOpen]=useState(false);
 const query=useAccountQuery(runPath({shipmentId}));
 // A dispatcher can add a stop, dissolve a run or issue recovery instructions
 // without changing the shipment's status while the driver is viewing it.
 useForegroundRefresh(query.refresh,!disabled,open?TRACKING_SESSION_REFRESH_INTERVAL_MS:TRACKING_REFRESH_INTERVAL_MS);
 const run=readRuns(query.data,{shipmentId})?.manifests[0];
 if(query.error||!run)return null;
 return <>
  <Button compact secondary label={t('Delivery run')+' · '+run.title} disabled={disabled} onPress={()=>{setOpen(true);void query.refresh();}}/>
  {open?<MapFilterSheet title="Delivery run" closeLabel="Close" testID="assigned-run" onMap={false} icon="route" onClose={()=>setOpen(false)}>
   <ScrollView style={{flexShrink:1}} contentContainerStyle={{padding:12,gap:8}}>
    <Copy>{run.title} · {run.stops[0].vehicleLabel}</Copy>
    <DeliveryRunDetail key={run.id} run={run} current={shipmentId} onOpen={stop=>{
     setOpen(false);
     if(stop.shipmentId===shipmentId)return;
     // Keep Home one step back even after moving through several stops.
     if(fromHome)router.replace({pathname:'/shipment-detail',params:{id:stop.shipmentId,from:'driver-home'}});
     else router.push({pathname:'/shipment-detail',params:{id:stop.shipmentId}});
    }}/>
   </ScrollView>
  </MapFilterSheet>:null}
 </>;
}
