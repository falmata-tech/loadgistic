// Display-only scenarios. These objects have no model IDs, coordinates, links,
// contact details or authority and never pass through operational APIs.
/** @typedef {{label:string,name?:string,message?:string,radius?:number,percentage?:number,count?:number,departure?:string}} PracticeFact */
/** @typedef {{title:string,configuration?:string,facts:PracticeFact[],events?:string[]}} PracticeRecord */
/** @typedef {{title:string,records:PracticeRecord[]}} PracticeSection */
const outbound='Addis Ababa → Adama → Dire Dawa';
const inbound='Dire Dawa → Awash → Addis Ababa';
const share='Highland Fleet';
const driver='Mekdes Bekele';

const truck={title:'Isuzu F-Series',configuration:'Medium Box Truck',facts:[
 {label:'Driver',name:driver},
 {label:'Current route',name:outbound},
 {label:'Available space',percentage:35},
 {label:'Current Location',name:'Adama',radius:20},
 {label:'Planned route',name:inbound,departure:'tomorrow'},
 {label:'Estimated space available',percentage:60},
 {label:'Preferred route',name:outbound}
]};
const van={title:'Toyota Hiace',configuration:'Cargo van',facts:[
 {label:'Driver',name:'Sami Ahmed'},
 {label:'Current route',name:'Holeta → Addis Ababa'},
 {label:'Available space',percentage:100},
 {label:'Current Location',name:'Holeta',radius:10},
 {label:'Preferred route',name:'Holeta → Addis Ababa → Sebeta'}
]};
const session={title:'Adama → Dire Dawa',facts:[
 {label:'Cargo',message:'Packaged food'},
 {label:'Transport Provider',name:share},
 {label:'Vehicle',name:truck.title},
 {label:'Tracking method',message:'Shipment updates only'},
 {label:'Latest update',message:'En route'},
 {label:'Pickup',name:'Adama'},
 {label:'Delivery',name:'Dire Dawa'}
],events:['Tracking started','Loading','En route']};

/** @param {{role:string,fleet?:boolean,drives?:boolean,workspaceKind?:string|null,operatingModel?:string|null}} profile @returns {PracticeSection[]} */
export function practiceSections(profile){
 if(profile.role==='SHIPPER'||profile.role==='RECEIVER'||profile.role==='CUSTOMER'&&profile.workspaceKind==='RECEIVER'){
  return [{title:'Tracking',records:[session]}];
 }
 if(profile.role==='CUSTOMER')return [
  {title:'Manage partners',records:[{title:share,facts:[{label:'Account type',message:'Multi Fleet Operator'},{label:'Based in',name:'Addis Ababa'},{label:'Shared vehicles',count:2}]}]},
  {title:'Dispatch Vehicles',records:[truck,van]},
  {title:'Tracking',records:[session]},
  ...(profile.workspaceKind==='BROKER'?[{title:'Saved lanes',records:[{title:outbound,facts:[{label:'Preferred route',name:outbound}]}]}]:[])
 ];
 if(!['DRIVER','TRANSPORTER'].includes(profile.role))return [];
 const drives=profile.drives??profile.role==='DRIVER';
 return [
  ...(profile.fleet?[{title:'Manage vehicles',records:profile.operatingModel==='FLEET_TRANSPORTER'?[truck,van]:[truck]}]:[]),
  ...(drives?[{title:'My capacity',records:[truck]}]:[]),
  {title:'Tracking',records:[session]}
 ];
}

// Planning is fixed to tomorrow's local operating day in East Africa Time.
/** @param {number} now */
export function practiceDeparture(now){
 const eastAfrica=new Date(now+3*60*60*1000);
 return new Date(Date.UTC(eastAfrica.getUTCFullYear(),eastAfrica.getUTCMonth(),eastAfrica.getUTCDate()+1,6)).toISOString();
}

/** @param {boolean} hidden @param {()=>Promise<{hidden?:unknown}|null>} write @param {()=>Promise<{hidden?:unknown}|null>} read */
export async function confirmPracticePreference(hidden,write,read){
 let saved;
 try{
  saved=await write();
 }catch(error){
  const status=error instanceof Error&&'status' in error?error.status:undefined;
  if(typeof status==='number'&&status>=400&&status<500&&![408,409].includes(status))throw error;
  // A disconnected response can still follow a committed write. Read the
  // stored preference once before letting the user try again.
 }
 if(saved?.hidden===hidden)return hidden;
 const current=await read();
 if(current?.hidden!==hidden)throw Error('Practice preference unconfirmed');
 return hidden;
}
