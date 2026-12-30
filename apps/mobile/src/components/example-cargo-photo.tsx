import {useState} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {router} from 'expo-router';
import {apiOrigin} from '../api/http';
import {Button} from './ui';
import {useLanguage} from '../localization/provider';

export function ExampleCargoPhoto({onOpenSignIn}:{onOpenSignIn?:()=>void}){
 const {t}=useLanguage(),[open,setOpen]=useState(false);
 return <View role="group" accessibilityLabel={t('Current trip photo')} style={styles.section}>
  <View style={styles.actions}>
   <Button secondary compact message={open?'Close photo':'View photo'} onPress={()=>setOpen(!open)}/>
   {onOpenSignIn&&<Button secondary compact message="Request a new photo" onPress={()=>{onOpenSignIn();router.push('/account?from=capacity');}}/>}
  </View>
  {open&&<Image accessibilityLabel={t('Cargo space')} source={{uri:apiOrigin+'/marketing/example-cargo-space.jpg'}} resizeMode="contain" style={styles.photo}/>}
 </View>;
}

const styles=StyleSheet.create({
 section:{alignSelf:'stretch',gap:6},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap:6},photo:{width:'100%',aspectRatio:1.5},
});
