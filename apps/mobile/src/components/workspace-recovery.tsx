import {useState} from 'react';
import {Button,Card,ErrorText,Page} from './ui';

// Stay on the requested workspace until the saved sign-in can be validated.
// The shell keeps its normal Sign in action if storage is unavailable.
export function WorkspaceRecovery({retry}:{retry:()=>Promise<unknown>}){
 const [busy,setBusy]=useState(false);
 return <Page><Card>
  <ErrorText message="Could not reconnect. Please try again."/>
  <Button message="Try saved sign-in again" busy={busy} onPress={()=>{
   setBusy(true);
   void retry().finally(()=>setBusy(false));
  }}/>
 </Card></Page>;
}
