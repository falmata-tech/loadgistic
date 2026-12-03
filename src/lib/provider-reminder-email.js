import {createSupabaseAdminClient} from './supabase-adapter.js';
import {emailDeliveryStatus,sendManagedEmail} from './email-provider.js';
import {buildEmailMessage} from './email-templates.js';

async function reminderRpc(name,input){
 const {data,error}=await createSupabaseAdminClient().rpc(name,input);
 if(error)throw Error('REMINDER_EMAIL_STORAGE_UNAVAILABLE');
 return data;
}

export async function deliverProviderReminderEmails(limit=10,{
 deliveryStatus=emailDeliveryStatus,rpc=reminderRpc,send=sendManagedEmail
}={}){
 const configuration=deliveryStatus();
 const result={configured:configuration.configured,provider:configuration.provider,attempted:0,sent:0,failed:0,skipped:0};
 if(!configuration.configured)return result;
 const claims=await rpc('claim_provider_reminder_emails',{batch_size:Math.max(1,Math.min(Number(limit)||10,25))});
 for(const claim of claims){
  const identity={actor:claim.actor_id,lease:claim.lease_id};
  const recipient=await rpc('read_provider_reminder_recipient',identity);
  if(!recipient){result.skipped++;continue;}
  const url=new URL('/app/home',process.env.APP_URL||'http://127.0.0.1:3000').toString();
  result.attempted++;
  let sent=false;
  try{
   await send(buildEmailMessage({template:'capacity-reminder',to:recipient,url}),'loadgistic/capacity-reminder/'+claim.delivery_id);
   sent=true;
  }catch{result.failed++;}
  const recorded=await rpc('finish_provider_reminder_email',{...identity,sent});
  if(!recorded)throw Error('REMINDER_EMAIL_RECORD_CHANGED');
  if(sent)result.sent++;
 }
 return result;
}
