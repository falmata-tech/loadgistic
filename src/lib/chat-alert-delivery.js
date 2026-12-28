import {chatAlertChanges} from './chat-read-policy.js';
// Bounded, session-only delivery memory. It contains IDs/counters, never messages.
// A reload establishes a baseline rather than sounding for old work.
export function createChatAlertTracker(){
 let previous=null,watermark=0;const delivered=new Set(),known=new Set();
 return {reset(){previous=null;watermark=0;delivered.clear();known.clear();},next(snapshot){
  const changes=chatAlertChanges(previous,snapshot).filter(change=>known.has(change.item.kind+':'+change.item.id)||Date.parse(change.item.updatedAt)>watermark);previous=snapshot;
  for(const item of snapshot.items){known.add(item.kind+':'+item.id);watermark=Math.max(watermark,Date.parse(item.updatedAt)||0);if(known.size>200)known.delete(known.values().next().value);}
  return changes.filter(change=>{const {item,event}=change,key=[item.kind,item.id,event,item.assignmentVersion,event==='MESSAGE'?item.incomingSequence:event==='ENDED'?item.endedAt:''].join(':');
   if(delivered.has(key))return false;delivered.add(key);if(delivered.size>200)delivered.delete(delivered.values().next().value);return true;
  });
 }};
}
export function chatAlertCopy(change){
 const {item,event}=change;
 if(event==='QUEUED')return item.kind==='SUPPORT'?'New support chat waiting':'New transport request waiting';
 if(event==='ASSIGNED')return item.side==='TEAM'?'A chat was assigned to you':'A team member is assigned';
 if(event==='JOINED')return 'A team member joined your chat';
 if(event==='ENDED')return 'Chat ended · follow-up is still available';
 if(event==='RESOLVED')return item.kind==='SUPPORT'?'Conversation closed':'Your request was resolved';
 return 'New unread message';
}

/** The open thread already shows its status and any messages in view. */
export function chatAlertPresenceSequence(change){
 if(change.event==='MESSAGE')return change.item.incomingSequence;
 if(change.event==='RESOLVED'&&change.item.kind==='SUPPORT')return 0;
 return null;
}

// The authorized feed is newest first and limited to 25 unread cases. A case
// appearing when an older page moves up is not a new interruption.
export function createContinuityAlertTracker(client){
 const path=client==='expo-web'?'/tracking-update?sessionId=':'/app/tracking/';
 const seen=new Set();
 let newest=null;
 return {
  reset(){seen.clear();newest=null;},
  next(feed,delivery,body){
   if(!feed||!delivery)return;
   void delivery.reconcile('continuity',feed.items.map(item=>path+item.sessionId));
   const prior=newest;
   newest=prior??0;
   for(const item of feed.items){
    const opened=Date.parse(item.openedAt);
    newest=Math.max(newest,opened);
    if(seen.has(item.caseId))continue;
    seen.add(item.caseId);
    if(seen.size>200)seen.delete(seen.values().next().value);
    if(prior!==null&&opened>=prior){
     void delivery.deliver({eventKey:'continuity:'+item.caseId,body,href:path+item.sessionId});
    }
   }
  }
 };
}
