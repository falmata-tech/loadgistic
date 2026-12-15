import {useRef,useState} from 'react';
import {View} from 'react-native';
import {Switch} from './branded-switch';
import {Copy,ErrorText} from './ui';
import {useAccount} from '../session/provider';

export function ExampleVisibilitySetting(){
 const account=useAccount(),userId=account.session?.user.id;
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const flight=useRef(false);
 async function save(hidden:boolean){
  if(!userId||flight.current)return;
  flight.current=true;setBusy(true);setFailed(false);
  try{
   const result=await account.request('/api/account/example-visibility',{hideExamples:hidden}) as {hideExamples?:boolean}|null;
   if(result?.hideExamples!==hidden)throw Error('Unconfirmed setting');
   const session=await account.reload();
   if(session?.user.id!==userId||Boolean(session.user.hideExamples)!==hidden)throw Error('Unconfirmed session');
  }catch{setFailed(true);}
  finally{flight.current=false;setBusy(false);}
 }
 return <View style={{gap:5}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
   <View style={{flex:1}}><Copy message="Hide example accounts"/><Copy message="Show real accounts in Discover, Dispatch, Featured and partner lists."/></View>
   <Switch accessibilityLabel="Hide example accounts" value={account.session?.user.hideExamples===true} disabled={busy} onValueChange={value=>void save(value)}/>
  </View>
  {failed&&<ErrorText message="Could not save this preference. Try again."/>}
 </View>;
}
