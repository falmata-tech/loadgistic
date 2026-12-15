import {useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {capacityProviderHandles,MAX_CAPACITY_PROVIDERS} from '../../../../src/lib/capacity-filter-values.js';
import {dispatchProviderOptions,type DispatchProviderOption} from '../../../../src/lib/dispatch-provider-options';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {Button,Copy,ErrorText,Field,LoadingSkeleton,palette} from './ui';

type ProviderRead={key:string;items:DispatchProviderOption[]|null};

export function DispatchProviderFilter({workspaceId,request,value,onChange}:{workspaceId:string;request:(path:string)=>Promise<unknown>;value:string;onChange:(value:string)=>void}){
 const {t}=useLanguage(),[read,setRead]=useState<ProviderRead|null>(null);
 const [version,retry]=useState(0),[search,setSearch]=useState('');
 const requestKey=`${workspaceId}:${version}`;
 const state=read?.key!==requestKey?'busy':read.items?'ready':'error';
 const options=read?.key===requestKey&&read.items?read.items:[];
 const selected=capacityProviderHandles(value),needle=search.trim().toLowerCase().replace(/^@/,'');
 const shown=options.filter(option=>`${option.name} ${option.handle}`.toLowerCase().includes(needle));
 useEffect(()=>{
  let active=true;
  request(`/api/business-workspaces/${workspaceId}/capacity/providers`).then(dispatchProviderOptions).then(items=>{
   if(active)setRead({key:requestKey,items});
  }).catch(()=>{if(active)setRead({key:requestKey,items:null});});
  return()=>{active=false;};
 },[request,requestKey,workspaceId]);
 if(state==='busy')return <LoadingSkeleton layout="list" accessibilityLabel={t('Loading transport providers…')}/>;
 if(state==='error')return <><ErrorText message={t('Could not load transport providers.')}/><Button secondary message="Try again" onPress={()=>retry(n=>n+1)}/></>;
 return <View style={{gap:8}}>
  {options.length?<>
   {options.length>6?<Field message="Search transporters" value={search} onChangeText={setSearch}/>:null}
   <Pressable accessibilityRole="button" accessibilityState={{selected:!selected.length}} onPress={()=>onChange('')} style={{minHeight:44,padding:10,borderRadius:8,borderWidth:1,borderColor:selected.length?palette.border:palette.blue,backgroundColor:selected.length?'#fff':palette.blueSoft,justifyContent:'center'}}><Text style={{color:palette.ink,fontWeight:'700'}}>{t('All transport providers')}</Text></Pressable>
   {shown.map(option=>{
    const checked=selected.includes(option.handle),disabled=!checked&&selected.length===MAX_CAPACITY_PROVIDERS;
    return <Pressable key={option.handle} accessibilityRole="checkbox" accessibilityLabel={`${option.name}, @${option.handle}`} accessibilityState={{checked,disabled}} disabled={disabled}
     onPress={()=>onChange(capacityProviderHandles(checked?selected.filter(handle=>handle!==option.handle):[...selected,option.handle]).join(','))}
     style={{minHeight:48,padding:10,borderWidth:1,borderRadius:8,borderColor:checked?palette.blue:palette.border,backgroundColor:checked?palette.blueSoft:'#fff',flexDirection:'row',alignItems:'center',gap:10,opacity:disabled ? .55 : 1}}>
     <View style={{width:22,height:22,borderRadius:5,borderWidth:1,borderColor:checked?palette.blue:palette.border,backgroundColor:checked?palette.blue:'#fff',alignItems:'center',justifyContent:'center'}}>{checked?<AppIcon name="check" size={16} color="#fff"/>:null}</View>
     <View style={{flex:1}}><Text style={{color:palette.ink,fontWeight:'700'}}>{option.name}</Text><Text style={{color:palette.muted}}>@{option.handle}</Text></View>
    </Pressable>;
   })}
   {!shown.length?<Copy message="No matching transport providers."/>:null}
  </>:<Copy message="No transport providers share vehicles with this workspace yet."/>}
  {selected.some(handle=>!options.some(option=>option.handle===handle))?<><Copy message="Some selected transport providers are no longer available."/><Button secondary message="Clear unavailable selections" onPress={()=>onChange(selected.filter(handle=>options.some(option=>option.handle===handle)).join(','))}/></>:null}
 </View>;
}
