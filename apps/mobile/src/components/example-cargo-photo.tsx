import {useState} from 'react';
import {Image,View} from 'react-native';
import {apiOrigin} from '../api/http';
import {Button,Copy} from './ui';
import {useLanguage} from '../localization/provider';
export function ExampleCargoPhoto(){
 const {t}=useLanguage(),[open,setOpen]=useState(false),[requested,setRequested]=useState(false);
 return <View style={{gap:6}}><Copy message="Current trip photo"/><Button secondary message={open?'Close photo':'View example photo'} onPress={()=>setOpen(!open)}/>
  {open&&<Image accessibilityLabel={t('Example cargo space')} source={{uri:apiOrigin+'/marketing/example-cargo-space.jpg'}} resizeMode="contain" style={{width:'100%',aspectRatio:1.5}}/>}
  {requested?<Copy message="Example request recorded. In your network, the transporter receives it."/>:<Button secondary message="Try requesting a new photo" onPress={()=>setRequested(true)}/>}
 </View>;
}
