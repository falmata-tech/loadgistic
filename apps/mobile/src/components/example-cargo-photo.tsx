import {useState} from 'react';
import {Image,View} from 'react-native';
import {router} from 'expo-router';
import {apiOrigin} from '../api/http';
import {Button,Copy} from './ui';
import {useLanguage} from '../localization/provider';

export function ExampleCargoPhoto({onOpenSignup}:{onOpenSignup:()=>void}){
 const {t}=useLanguage(),[open,setOpen]=useState(false);
 return <View style={{gap:6}}><Copy message="Current trip photo"/><Button secondary message={open?'Close photo':'View photo'} onPress={()=>setOpen(!open)}/>
  {open&&<Image accessibilityLabel={t('Cargo space')} source={{uri:apiOrigin+'/marketing/example-cargo-space.jpg'}} resizeMode="contain" style={{width:'100%',aspectRatio:1.5}}/>}
  <Button secondary message="Request a new photo" onPress={()=>{onOpenSignup();router.push('/signup?from=capacity&setup=business');}}/>
 </View>;
}
