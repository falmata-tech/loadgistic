import {formatWeekdayDate} from './date-calendar.js';
import {transactionalMailCopy as mailCopy} from './i18n/transactional-mail-copy.js';

function text(value){return String(value??'').trim();}
function escapeHtml(value){return text(value).replace(/[&<>"']/g,character=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[character]);}
function joinedCopy(key){return mailCopy(key).map(({value})=>value).join(' / ');}
function labelledCopy(key){return mailCopy(key).map(({locale,value})=>'<span lang="'+locale+'">'+escapeHtml(value)+'</span>').join(' / ');}
function line(label,value){return value?label+': '+value:null;}
function fact(label,value){return '<p><strong>'+label+':</strong> '+escapeHtml(value)+'</p>';}
function blocks(copy){
  return copy.map(({locale,value})=>'<p lang="'+locale+'" style="margin:0 0 12px">'+escapeHtml(value)+'</p>');
}
function emailHtml(title,paragraphs){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0;background:#f3f5f7;font-family:Arial,sans-serif;color:#0b1d3a;line-height:1.5"><div style="max-width:620px;margin:24px auto;padding:24px;border:1px solid #d7dfeb;border-radius:14px;background:#fff"><img src="https://loadgistic.com/brand/loadgistic-wordmark-on-white.png" alt="Loadgistic" width="174" height="45" style="display:block;max-width:100%;height:auto;margin:0 0 20px"/><h1 style="margin:0 0 16px;font-size:24px">'+escapeHtml(title)+'</h1>'+paragraphs.join('')+'</div></body></html>';
}
function actionLink(key,value){
  return '<p><a href="'+escapeHtml(value)+'" style="color:#155eef;font-weight:700">'+labelledCopy(key)+'</a></p>';
}
const journeyStatuses=new Set(['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','COMPLETED','CANCELLED','ISSUE']);
function timelineLabel(event){
  const status=journeyStatuses.has(event.status)?joinedCopy(event.status):text(event.status);
  const stamp=formatWeekdayDate(event.created_at,'en',{time:true,timeZone:'UTC'});
  return [status,stamp&&stamp+' UTC',text(event.note)].filter(Boolean).join(' · ');
}

function trackingMessage(payload){
  const started=payload.template==='tracking-started';
  const shipment=payload.shipment||{};
  const access=started?payload.tracking:payload.account;
  const title=started?'Your Loadgistic tracking access':'Your Loadgistic delivery record';
  const transporters=mailCopy('transporter');
  const copy=started
    ?mailCopy('trackingStarted',index=>({name:text(shipment.providerName)||transporters[index].value}))
    :mailCopy('trackingComplete');
  const facts=[['trackingId',shipment.code],['from',shipment.origin],['to',shipment.destination],['cargo',shipment.cargoSummary]]
    .filter(([,value])=>Boolean(value));
  const timeline=!started&&Array.isArray(shipment.events)?shipment.events.map(timelineLabel):[];
  const action=started?'tracking':'shipments';
  const lines=copy.map(({value})=>value);
  lines.push('',...facts.map(([label,value])=>line(joinedCopy(label),value)));
  if(timeline.length)lines.push(joinedCopy('timeline')+':',...timeline.map(item=>'- '+item));
  lines.push('',joinedCopy(action),text(access?.url));
  const html=[...blocks(copy),...facts.map(([label,value])=>fact(labelledCopy(label),value))];
  if(timeline.length)html.push('<h2 style="font-size:18px">'+labelledCopy('timeline')+'</h2><ul>'+timeline.map(item=>'<li>'+escapeHtml(item)+'</li>').join('')+'</ul>');
  html.push(actionLink(action,access?.url));
  return {...payload,subject:title,text:lines.join('\n'),html:emailHtml(title,html)};
}

function accessMessage(payload){
  const tracking=payload.template==='tracking-access-code';
  const title=tracking?'Your Loadgistic tracking sign-in code':'Your Loadgistic support recovery code';
  const copy=mailCopy(tracking?'trackingCode':'supportCode');
  const action=tracking?'tracking':'help';
  const lines=[...copy.map(({value})=>value),'',joinedCopy('code'),text(payload.access?.code),joinedCopy(action),text(payload.access?.url)];
  return {
    ...payload,subject:title,text:lines.join('\n'),
    html:emailHtml(title,[fact(labelledCopy('code'),payload.access?.code),...blocks(copy),actionLink(action,payload.access?.url)])
  };
}

function noteMessage(payload,title,key,action,values){
  const copy=mailCopy(key,values);
  return {...payload,subject:title,
    text:[...copy.map(({value})=>value),joinedCopy(action),text(payload.url)].join('\n\n'),
    html:emailHtml(title,[...blocks(copy),actionLink(action,payload.url)])};
}

export function buildEmailMessage(payload){
  if(payload?.template==='android-testing-request'){
    const subject='Loadgistic Android closed-testing request';
    const instruction='If approved, add this Gmail address to the closed testing list in Play Console, then email the tester the opt-in link.';
    return {...payload,subject,text:[line('Tester Gmail',payload.applicant),instruction].join('\n\n'),
      html:emailHtml(subject,[fact('Tester Gmail',payload.applicant),'<p>'+escapeHtml(instruction)+'</p>'])};
  }
  if(payload?.template==='capacity-reminder')return noteMessage(payload,'Your private network needs a capacity update','capacityReminder','openApp');
  if(payload?.template==='fleet-driver-invitation')return noteMessage(payload,'You’re invited to join a fleet on Loadgistic','fleetInvite','invitation',()=>({name:text(payload.organizationName)}));
  if(payload?.template==='business-team-invitation')return noteMessage(payload,'You’re invited to a business on Loadgistic','businessInvite','invitation',()=>({name:text(payload.organizationName)}));
  if(['tracking-started','tracking-completed'].includes(payload?.template))return trackingMessage(payload);
  if(['tracking-access-code','assisted-matching-access'].includes(payload?.template))return accessMessage(payload);
  throw new Error('UNKNOWN_EMAIL_TEMPLATE');
}
