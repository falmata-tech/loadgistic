import {Text} from './localization';
import {partialLoadOwnerMessage,partialLoadTrustMessage} from '@/lib/partial-load-owners.js';

export function PartialLoadWarning({value,example=false}:{value?:string|null;example?:boolean}){
 const message=partialLoadOwnerMessage(value,example);
 return message?<div className="alert"><Text message={message}/> <Text message={partialLoadTrustMessage}/></div>:null;
}
