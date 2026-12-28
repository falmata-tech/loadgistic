import {nativePushMessage,nativePushOutcome} from './native-push-policy.js';

// Ports are bounded RPC operations and fixed-provider HTTP, never client snapshots.
async function limited(values,limit,run){
 let next=0;
 const results=[];
 await Promise.all(Array.from({length:Math.min(limit,values.length)},async()=>{
  while(next<values.length){
   const index=next++;
   results[index]=await run(values[index]);
  }
 }));
 return results;
}

export async function processNativePushBatch({workerId,store,provider,translate=(_locale,text)=>text}){
 const stats={claimed:0,sent:0,receipts:0,cancelled:0,failed:0};
 const claimed=await store.claim(workerId,40);
 stats.claimed=claimed.length;

 // Preserve claim order. Expo send tickets are positional, receipts are keyed.
 const prepared=await limited(claimed,4,async claim=>{
  let row;
  try{row=await store.context(claim.id,workerId);}
  catch{stats.failed++;return null;}
  if(!row){stats.cancelled++;return null;}
  // A failed scope check already cancelled the row. Malformed context still
  // has a lease, so retry only that claim through the existing bounded policy.
  if(row.id===claim.id&&row.state===claim.state){
   if(row.state==='CHECKING'&&row.ticketId===claim.ticketId&&
      typeof row.ticketId==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(row.ticketId)){
    return {id:claim.id,ticket:row.ticketId};
   }
   if(row.state==='SENDING'){
    try{return {id:claim.id,message:nativePushMessage(row,text=>translate(row.locale,text))};}
    catch{/* Never include an invalid message in the provider batch. */}
   }
  }
  return {id:claim.id,invalid:true};
 });
 const sends=prepared.filter(item=>item?.message);
 const receipts=prepared.filter(item=>item?.ticket);
 const invalid=prepared.filter(item=>item?.invalid);

 async function complete(rows,request){
  if(!rows.length)return;
  let results;
  try{results=await request(rows);}catch{/* Retry this channel only. */}
  await limited(rows,4,async item=>{
   const result=results?.get(item.id)||{code:'RETRY'};
   try{
    const saved=await store.finish(item.id,workerId,result);
    if(!saved){stats.cancelled++;return;}
    if(result.code==='ACCEPTED')stats.sent++;
    else if(result.code==='DELIVERED')stats.receipts++;
    else if(item.invalid||!['RETRY','NO_RECEIPT'].includes(result.code))stats.failed++;
   }catch{stats.failed++;}
  });
 }

 // Persist accepted sends without waiting on an unrelated receipt lookup.
 await Promise.all([
  complete(sends,async rows=>{
   const tickets=await provider.send(rows.map(item=>item.message));
   if(!Array.isArray(tickets)||tickets.length!==rows.length)return;
   return new Map(rows.map((item,index)=>[item.id,nativePushOutcome(tickets[index])]));
  }),
  complete(receipts,async rows=>{
   const result=await provider.receipts(rows.map(item=>item.ticket));
   return new Map(rows.map(item=>[item.id,nativePushOutcome(result[item.ticket],true)]));
  }),
  complete(invalid,()=>null),
 ]);
 return stats;
}
