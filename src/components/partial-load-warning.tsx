import {Text} from './localization';
import {partialLoadOwnerMessage,partialLoadOwnerSummary,partialLoadTrustMessage} from '@/lib/partial-load-owners.js';

export function PartialLoadWarning({value,example=false,reporter=false}:{value?:string|null;example?:boolean;reporter?:boolean}){
 if(reporter){
  const summary=partialLoadOwnerSummary(value,example);
  return summary?<small className="meta"><Text message={summary}/></small>:null;
 }
 const message=partialLoadOwnerMessage(value,example);
 return message?<div className="alert"><Text message={message}/> <Text message={partialLoadTrustMessage}/></div>:null;
}
