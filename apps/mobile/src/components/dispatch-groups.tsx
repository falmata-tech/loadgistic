import {useRef,useState} from 'react';
import {FlatList,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {dispatchGroupCommand,dispatchGroupData,guidanceOptions,dispatchGuidanceLabels,type DispatchOperation,type DispatchGroup,type DispatchGroupVehicle,type DispatchGroupCommand}
 from '../../../../src/lib/business-workspaces/dispatch-groups';
import {ApiError} from '../api/response';
import {useAccountQuery} from '../hooks/account-query';
import {useLanguage} from '../localization/provider';
import {useAccount} from '../session/provider';
import {AppIcon} from './app-icon';
import {MapFilterSheet} from './map-filter-sheet';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type Choice=Pick<DispatchGroup,'id'|'name'>;
type Props={workspaceId:string;selectedId:string;onBack:()=>void;onSelect:(value:Choice|null)=>void};
type Screen='pick'|'new'|'edit'|'rename'|'delete';
const loadError='Could not load dispatch groups.';
const stale='Group changed. Refresh and try again.';

export function DispatchGroups({workspaceId,selectedId,onBack,onSelect}:Props){
 const {t}=useLanguage(),{request}=useAccount();
 const [screen,setScreen]=useState<Screen>('pick'),[groupId,setGroupId]=useState('');
 const [name,setName]=useState(''),[draft,setDraft]=useState<string[]>([]);
 const [guidance,setGuidance]=useState<DispatchOperation|null>(null),[choosing,setChoosing]=useState(false);
 const [editRevision,setEditRevision]=useState<number|null>(null);
 const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[page,setPage]=useState(1);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const base='/api/business-workspaces/'+workspaceId+'/dispatch-groups';
 const params=new URLSearchParams({page:String(page)});
 if(term)params.set('q',term);
 const query=useAccountQuery<{ok:boolean;data:unknown}>(base+'?'+params);
 const parsed=dispatchGroupData.safeParse(query.data?.data);
 const data=!query.error&&query.data?.ok&&parsed.success&&parsed.data.workspaceId===workspaceId?parsed.data:null;
 const current=data?.groups.find(group=>group.id===groupId);
 const members=current?.vehicleIds??draft;
 const target=current&&{groupId:current.id,revision:current.revision};
 const disabled=busy||query.refreshing;
 const retry=()=>{setError('');void query.reload();};
 function resetSearch(){setSearch('');setTerm('');setPage(1);}
 function list(){
  resetSearch();setGuidance(null);setChoosing(false);setDraft([]);setGroupId('');setName('');
  setEditRevision(null);setError('');setScreen('pick');
 }
 function back(){
  if(lock.current)return;
  if(choosing)setChoosing(false);
  else if(screen==='pick')onBack();
  else if(screen==='rename'||screen==='delete')setScreen('edit');
  else list();
 }
 function find(){
  if(disabled)return;
  setPage(1);setTerm(search.trim());
 }
 const save=async(command:DispatchGroupCommand)=>{
  const check=dispatchGroupCommand.safeParse(command);
  if(!check.success||lock.current||disabled||!data?.canManage)return;
  setBusy(true);lock.current=true;
  try{
   const response=await request(base,check.data) as {ok?:boolean;data?:unknown};
   const refreshed=dispatchGroupData.safeParse(response?.data);
   if(!response?.ok||!refreshed.success||refreshed.data.workspaceId!==workspaceId)throw Error();
   if(page===1&&!term)query.replaceConfirmed({ok:true,data:refreshed.data});
   else if(command.action==='ADD'||command.action==='REMOVE')await query.reload();
   if(command.action==='CREATE'){
    const group=refreshed.data.groups.find(row=>!data.groups.some(old=>old.id===row.id)&&row.name===command.name.trim());
    if(group)onSelect(group);else list();
   }else if(command.action==='DELETE'){
    list();
   }else if(command.action==='RENAME'){
    resetSearch();setScreen('edit');
   }
  }catch(problem){
   // Keep a lost response from being retried as a second group or edit.
   if(problem instanceof ApiError&&[401,403,404].includes(problem.status)){list();void query.reload();}
   else setError(problem instanceof ApiError&&problem.code==='DISPATCH_GROUP_LIMIT'?'Group limit reached.':stale);
  }finally{lock.current=false;setBusy(false);}
 };
 function toggle(id:string,active:boolean){
  if(target)void save({...target,action:active?'REMOVE':'ADD',vehicleId:id});
  else setDraft(ids=>active?ids.filter(value=>value!==id):ids.length<50&&!ids.includes(id)?[...ids,id]:ids);
 }
 const invalid=screen!=='pick'&&(!data?.canManage||!!groupId&&!current);
 const vehicles=data?.vehicles.filter(vehicle=>!term||[vehicle.vehicleNumber,vehicle.label,vehicle.transporterName].join(' ').toLowerCase().includes(term.toLowerCase()))??[];
 const renderVehicle=({item}:{item:DispatchGroupVehicle})=>{
  const checked=members.includes(item.id),off=disabled||!checked&&members.length>=50;
  return <Pressable accessibilityRole="checkbox" accessibilityState={{checked,disabled:off}} aria-checked={checked}
   disabled={off} style={[s.item,checked&&s.chosen,off&&s.disabled]} onPress={()=>toggle(item.id,checked)}>
   <View style={[s.check,checked&&s.active]}>{checked?<AppIcon name="check" size={15} color={palette.surface}/>:null}</View>
   <View style={s.flex}><Text style={s.name}>{item.label||item.vehicleNumber}</Text>
    <Text style={s.meta}>{[item.label!==item.vehicleNumber&&item.vehicleNumber,item.transporterName].filter(Boolean).join(' · ')}</Text>
   </View>
  </Pressable>;
 };
 const savedGuidance=current?.operation??'GENERAL';
 const operation=guidance??savedGuidance;
 const settings=operation===savedGuidance?{}:{operation};
 const nameField=<View style={s.controls}>
  <Field message="Group name" value={name} onChangeText={setName} maxLength={60} editable={!disabled}/>
  <Pressable accessibilityRole="button" accessibilityLabel={t('Dispatch guidance')} accessibilityValue={{text:t(dispatchGuidanceLabels[operation])}}
    disabled={disabled} style={s.item} onPress={()=>setChoosing(true)}>
   <View style={s.flex}><Text style={s.meta}>{t('Dispatch guidance')}</Text><Text style={s.name}>{t(dispatchGuidanceLabels[operation])}</Text></View>
   <AppIcon name="next" color={palette.blue}/>
  </Pressable>
 </View>;
 const create={action:'CREATE',name,vehicleIds:draft,...settings} as const;
 const rename=target&&editRevision&&{action:'RENAME' as const,groupId:target.groupId,revision:editRevision,name,...settings};
 const title=choosing?'Dispatch guidance':{pick:'Dispatch groups',new:'New group',edit:'Edit group',rename:'Group settings',delete:'Delete group'}[screen];
 return <MapFilterSheet title={title} testID="dispatch-groups" closeLabel="Close" onClose={()=>{if(!lock.current)onBack();}} onBack={back} onMap={false}>
  {query.loading?<View style={s.body}><LoadingSkeleton layout="list"/></View>
  :error||!data?<View style={s.body}><ErrorText message={error||loadError}/><Button message="Retry" secondary onPress={retry}/></View>
  :invalid?<View style={s.body}><ErrorText message="This group is unavailable."/><Button message="Dispatch groups" secondary onPress={list}/></View>
  :choosing?<ScrollView contentContainerStyle={s.body} style={s.shrink}>
    {guidanceOptions(savedGuidance).map(key=><Pressable key={key} accessibilityRole="radio" accessibilityLabel={t(dispatchGuidanceLabels[key])}
      accessibilityState={{checked:key===operation,disabled}} style={[s.item,key===operation&&s.chosen]} disabled={disabled}
      onPress={()=>{setGuidance(key===savedGuidance?null:key);setChoosing(false);}}>
     <Text style={[s.name,s.flex]}>{t(dispatchGuidanceLabels[key])}</Text>
     {key===operation?<AppIcon name="check" color={palette.blue}/>:null}
    </Pressable>)}
  </ScrollView>
  :screen==='pick'?<ScrollView contentContainerStyle={s.body} style={s.shrink}>
    {data.canManage&&data.groups.length<20?<Button compact message="New group" onPress={()=>setScreen('new')}/>:null}
    {!!selectedId&&!data.groups.some(group=>group.id===selectedId)&&<ErrorText message="This group is unavailable."/>}
    <Pressable accessibilityRole="radio" accessibilityState={{checked:!selectedId}} style={[s.item,!selectedId&&s.chosen]} onPress={()=>onSelect(null)}>
     <Text style={[s.name,s.flex]}>{t('All vehicles')}</Text>
     {!selectedId?<AppIcon name="check" color={palette.blue}/>:null}
    </Pressable>
    {data.groups.map(group=><View key={group.id} style={s.row}>
     <Pressable style={[s.flex,s.item,selectedId===group.id&&s.chosen]} accessibilityRole="radio"
       accessibilityState={{checked:group.id===selectedId}} onPress={()=>onSelect(group)}>
      <View style={s.flex}><Text style={s.name}>{group.name}</Text>
       <Text style={s.meta}>{group.vehicleIds.length?t('Vehicles')+' · '+group.vehicleIds.length:t('No vehicles in this group.')}</Text></View>
      {group.id===selectedId?<AppIcon name="check" color={palette.blue}/>:null}
     </Pressable>
     {data.canManage?<Pressable accessibilityRole="button" accessibilityLabel={t('Edit group')+' · '+group.name}
       style={s.icon} onPress={()=>{setGroupId(group.id);setScreen('edit');}}><AppIcon name="manual" color={palette.blue}/></Pressable>:null}
    </View>)}
  </ScrollView>
  :current&&(screen==='rename'||screen==='delete')?<ScrollView style={s.shrink} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
   {screen==='rename'?<>
    {nameField}
    <Button message="Save changes" busy={busy} disabled={disabled||!rename||(name.trim()===current.name&&operation===savedGuidance)||!dispatchGroupCommand.safeParse(rename).success}
     onPress={()=>{if(rename)void save(rename);}}/>
   </>:<>
    <Text style={s.name}>{current.name}</Text><Copy message="Vehicles and shipments stay in your workspace."/>
    <Button message="Delete group" busy={busy} disabled={disabled} onPress={()=>void save({action:'DELETE',groupId:current.id,revision:current.revision})}/>
   </>}
   <Button secondary compact message="Cancel" disabled={busy} onPress={back}/>
  </ScrollView>
  :<><FlatList style={s.shrink} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" data={vehicles}
     initialNumToRender={10} keyExtractor={item=>item.id} renderItem={renderVehicle}
     ListHeaderComponent={<View style={s.controls}>
      {current?<><View><Text style={s.name}>{current.name}</Text></View><View style={s.row}>
       <Button compact secondary message="Group settings" disabled={disabled} onPress={()=>{
        setName(current.name);setGuidance(null);setEditRevision(current.revision);setScreen('rename');
       }}/>
       <Button compact secondary message="Delete group" disabled={disabled} onPress={()=>setScreen('delete')}/>
      </View></>:nameField}
      {(term||page>1||data.hasMore||data.vehicles.length>6)?<View style={s.row}>
       <View style={s.flex}><Field message="Search vehicles" value={search} maxLength={80} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={find}/></View>
       <Button compact secondary message="Search" disabled={disabled} onPress={find}/>
      </View>:null}
     </View>}
     ListEmptyComponent={<Copy message="No matching vehicles."/>}
     ListFooterComponent={page>1||data.hasMore?<View style={s.row}>
      <Button compact secondary message="Previous" disabled={disabled||page<=1} onPress={()=>setPage(page-1)}/>
      <Text style={s.meta}>{page}</Text>
      <Button compact secondary message="Next" disabled={disabled||!data.hasMore} onPress={()=>setPage(page+1)}/>
     </View>:null}/>
    <View style={[s.row,s.footer]}>
     <Text style={s.meta}>{members.length} / 50</Text>
     {current?<Button message="Show vehicles" disabled={disabled} compact onPress={()=>onSelect(current)}/>:
      <Button compact message="Create group" busy={busy} disabled={disabled||!dispatchGroupCommand.safeParse(create).success} onPress={()=>void save(create)}/>}
    </View></>}
 </MapFilterSheet>;
}
const s=StyleSheet.create({
 body:{padding:12,gap:8},shrink:{flexShrink:1},flex:{flex:1,minWidth:0},controls:{gap:10},
 row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap',justifyContent:'space-between'},
 item:{minHeight:48,padding:10,borderColor:palette.border,borderWidth:1,borderRadius:10,flexDirection:'row',gap:8,alignItems:'center'},
 chosen:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
 icon:{minWidth:44,minHeight:44,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:palette.canvas},
 name:{fontSize:15,fontWeight:'700',color:palette.ink},
 meta:{fontSize:13,lineHeight:18,color:palette.muted},
 disabled:{opacity:.55},check:{alignItems:'center',justifyContent:'center',width:22,height:22,borderWidth:1,borderColor:palette.controlBorder,borderRadius:6},
 active:{backgroundColor:palette.blue,borderColor:palette.blue},
 footer:{borderTopColor:palette.border,borderTopWidth:1,paddingHorizontal:12,paddingVertical:9},
});
