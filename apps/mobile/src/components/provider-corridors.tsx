import {RouteStops} from './route-stops';
import {useRef,useState} from 'react';
import {View} from 'react-native';
import {corridorPath,type CorridorWorkspace,type ProviderCorridor} from '../../../../src/lib/provider-corridors';
import {useAccountQuery} from '../hooks/account-query';
import {useAccount} from '../session/provider';
import {ApiError} from '../api/response';
import {useLanguage} from '../localization/provider';
import {Button,Card,Copy,Title,ErrorText} from './ui';
import {Cities} from './cities';
import {emptyPlace,type Place} from './place-picker';
import {Switch} from './branded-switch';

export function ProviderCorridors({vehicle}:{vehicle?:string}){
 const {t}=useLanguage(),{request}=useAccount(),{data,error,reloadConfirmed}=useAccountQuery<CorridorWorkspace>(corridorPath);
 const [edit,setEdit]=useState<ProviderCorridor|'new'|null>(null),[points,setPoints]=useState<Place[]>([]),[ids,setIds]=useState<string[]|null>(null);
 const [confirm,setConfirm]=useState(''),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false),[checkRequired,setCheckRequired]=useState(false),lock=useRef(false);
 const acknowledged=useRef(false),[checked,setChecked]=useState(false);
 const readbackMessage='Refresh to check your saved preferred route before trying again.';
 function open(r:ProviderCorridor|'new'){if(lock.current||checkRequired)return;setEdit(r);setPoints(r==='new'?[emptyPlace(),emptyPlace()]:r.points.map(p=>({placeRef:p.place_ref,label:p.label,coordinate:[p.lng,p.lat]})));setIds(r==='new'?(vehicle&&data?.vehicles.some(v=>v.id===vehicle)?[vehicle]:null):r.vehicles);setConfirm('');if(!checkRequired)setProblem('');}
 async function save(remove?:ProviderCorridor){
  if(lock.current||checkRequired)return;lock.current=true;setBusy(true);setProblem('');setChecked(false);
  const r=remove||edit;
  try{
   const response=await request(corridorPath,{action:remove?'REMOVE':edit==='new'?'ADD':'EDIT',...(r&&r!=='new'?{id:r.id,revision:r.revision}:{}),...(remove?{}:{points:points.map(({placeRef})=>({placeRef})),vehicles:ids})}) as {id?:string};
   if(typeof response?.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(response.id)||r&&r!=='new'&&response.id!==r.id)throw Error();
   acknowledged.current=true;
   if(!await reloadConfirmed())throw Error();
   acknowledged.current=false;setCheckRequired(false);setEdit(null);setConfirm('');
  }catch(e){
   if(acknowledged.current||!(e instanceof ApiError)||[0,408].includes(e.status)||e.status>=500){setCheckRequired(true);setProblem(acknowledged.current?'Your change is saved. Refresh to load the updated details.':readbackMessage);}
   else setProblem(e.message);
  }finally{lock.current=false;setBusy(false);}
 }
 async function refresh(){
  if(lock.current)return;
  lock.current=true;setBusy(true);
  try{if(await reloadConfirmed()){if(acknowledged.current){acknowledged.current=false;setEdit(null);setProblem('');setCheckRequired(false);}else if(checkRequired){setChecked(true);setProblem('');}else setProblem('');}}catch{setProblem(readbackMessage);}
  finally{lock.current=false;setBusy(false);}
 }
 return <Card><Title message="Preferred routes"/><ErrorText message={problem||error}/>{Boolean(error||problem)&&<Button secondary message="Refresh" busy={busy} onPress={()=>void refresh()}/>}{checkRequired&&checked&&<View testID="preferred-route-readback" style={{gap:6}}><Copy message="The latest preferred routes are loaded."/>{data?.corridors.length?data.corridors.map(r=><View key={r.id} style={{gap:3}}><RouteStops compact kind="regular" stops={r.points.map(p=>p.label)}/><Copy>{r.vehicles?r.vehicles.map(id=>data.vehicles.find(v=>v.id===id)?.label||t('Unavailable vehicle')).join(' · '):t('All vehicles')}</Copy></View>):<Copy message="None"/>}</View>}{checkRequired&&checked&&<Button secondary message="Resume draft" disabled={busy} onPress={()=>{setCheckRequired(false);setChecked(false);setProblem('');}}/>}
  {!error&&!problem&&!edit&&(!data||busy)&&<Copy message="Loading…"/>}
  {data&&!edit&&!busy&&<>{data.corridors.map(r=><View key={r.id} style={{gap:3}}><RouteStops compact kind="regular" stops={r.points.map(p=>p.label)}/><Copy>{r.vehicles?r.vehicles.map(id=>data.vehicles.find(v=>v.id===id)?.label||t('Unavailable vehicle')).join(' · '):t('All vehicles')}</Copy><Button secondary message="Edit" onPress={()=>open(r)}/><Button secondary disabled={busy||checkRequired} message={confirm===r.id?'Confirm removal':'Remove'} onPress={()=>confirm===r.id?void save(r):setConfirm(r.id)}/></View>)}<Button secondary message="Add preferred route" onPress={()=>open('new')}/></>}
  {data&&edit&&<><Cities items={points} onChange={setPoints} minimum={2} label="Route city" busy={busy||checkRequired}/><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Switch accessibilityLabel={t('All vehicles')} disabled={busy||checkRequired} value={ids===null} onValueChange={on=>setIds(on?null:[])}/><Copy message="All vehicles"/></View>{ids!==null&&data.vehicles.map(v=><View key={v.id} style={{flexDirection:'row',alignItems:'center',gap:8}}><Switch accessibilityLabel={v.label} disabled={busy||checkRequired} value={ids.includes(v.id)} onValueChange={on=>setIds(on?[...ids,v.id]:ids.filter(id=>id!==v.id))}/><Copy>{v.label}</Copy></View>)}<Button message="Save preferred route" disabled={busy||checkRequired||points.some(p=>!p.placeRef)||ids?.length===0} onPress={()=>void save()}/><Button secondary message="Cancel" disabled={busy||checkRequired} onPress={()=>setEdit(null)}/></>}
 </Card>;
}
