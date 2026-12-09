import {useRef,useState} from 'react';
import {useBlockedProviders} from '../hooks/content-blocks';
import {Card,Title,Copy,Button,ErrorText} from './ui';
export function BlockedProviders({onBusyChange,embedded=false}:{onBusyChange?:(busy:boolean)=>void;embedded?:boolean}={}){
 const prefs=useBlockedProviders(),[error,setError]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false);
 async function unblock(handle:string){if(lock.current)return;lock.current=true;setBusy(true);onBusyChange?.(true);setError('');try{await prefs.set(handle,false);}catch{setError('Your preference could not be saved. Try again.');}finally{lock.current=false;setBusy(false);onBusyChange?.(false);}}
 return <Card>{!embedded&&<Title message="Blocked transporters"/>}<Copy message="Blocks apply to this device. Unblocking restores matching profiles and vehicles."/><ErrorText message={error}/>{!prefs.blocked.length?<Copy message="No blocked transporters."/>:prefs.blocked.map(handle=><Card key={handle}><Copy>@{handle}</Copy><Button secondary message="Unblock transporter" busy={busy} onPress={()=>void unblock(handle)}/></Card>)}</Card>;
}
