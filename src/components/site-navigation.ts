import {ClipboardCheck, FileText, Headphones, Home, Info, LockKeyhole, MapPinned, Network, Truck, UserRound, Users} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {marketingLocalePage} from '../lib/i18n/marketing-routing.js';

export type SiteNavigationUser={
 id:string;role:string;platformRole?:string;name:string;username?:string;active?:boolean;accountName?:string;exampleAccount?:boolean;
 canManageFleet?:boolean;drivesTruck?:boolean;hasDriverTasks?:boolean;
 capacityAllowed?:boolean;trackingAllowed?:boolean;usernameChosen?:boolean;partnerWorkspaceId?:string;
 canManageSupport?:boolean;
 canManageCustomers?:boolean;canManageOperations?:boolean;canManageTrust?:boolean;
};
export type SiteDestination={key:string;href:string;label:string;icon:LucideIcon};
export const publicDestinations:SiteDestination[]=[
 {key:'capacity',href:'/',label:'Transport Network',icon:MapPinned},
];
export const aboutDestination:SiteDestination={key:'about',href:'/about',label:'About',icon:Info};
export const visitorDestinations:SiteDestination[]=[
 {...publicDestinations[0],label:'Logistics Teams'},
 {key:'for-transporters',href:'/for-transporters',label:'Transporters',icon:Truck}
];
export const resourceDestinations:SiteDestination[]=[
 aboutDestination,
 {key:'privacy',href:'/privacy',label:'Privacy',icon:LockKeyhole},
 {key:'terms',href:'/terms',label:'Terms',icon:FileText},
];
function personalCustomer(user:SiteNavigationUser){return user.active===true&&['SHIPPER','RECEIVER'].includes(user.role)&&(user.platformRole||user.role)===user.role;}
export function accountHref(user:SiteNavigationUser|null){
 if(!user)return '/login';
 if(user.role==='CUSTOMER')return '/app/business/account';
 if(user.role==='ADMIN')return '/admin';
 if(user.role==='SUPPORT')return '/support';
 return '/app/more';
}
export function memberDestinations(user:SiteNavigationUser|null):SiteDestination[]{
 if(!user)return [];
 if(personalCustomer(user))return [
  {key:'my-tracking',href:'/app/tracking',label:'Tracking',icon:ClipboardCheck},
  {key:'support',href:'/app/support',label:'Support',icon:Headphones},
  {key:'account',href:accountHref(user),label:'Account',icon:UserRound}
 ];
 if(user.role==='CUSTOMER')return [
  {key:'directory',href:'/app/network',label:'Manage partners',icon:Network},
  ...(user.trackingAllowed?[{key:'my-tracking',href:'/app/business/tracking',label:'Tracking',icon:ClipboardCheck}]:[]),
  {key:'support',href:'/app/support',label:'Support',icon:Headphones},
  {key:'account',href:accountHref(user),label:'Account',icon:UserRound}
 ];
 if(['DRIVER','TRANSPORTER'].includes(user.role))return [
  {key:'my-work',href:'/app/home',label:'Home',icon:Home},
  ...(user.drivesTruck&&user.canManageFleet?[{key:'my-vehicles',href:'/app/home/vehicles',label:'Manage vehicles',icon:Truck}]:[]),
  {key:'directory',href:'/app/network',label:'Manage partners',icon:Network},
  {key:'my-tracking',href:'/app/provider-shipments',label:'Tracking',icon:ClipboardCheck},
  {key:'support',href:'/app/support',label:'Support',icon:Headphones},
  {key:'account',href:accountHref(user),label:'Account',icon:UserRound}
 ];
 if(user.role==='ADMIN')return [
  {key:'admin',href:'/admin',label:'Admin',icon:Home},
  {key:'accounts',href:'/admin/operations',label:'Accounts',icon:Users},
  {key:'reviews',href:'/admin/reviews',label:'Reviews',icon:ClipboardCheck},
  {key:'support',href:'/admin/support',label:'Support',icon:Headphones}
 ];
 if(user.role==='SUPPORT')return [
  ...(user.canManageSupport?[{key:'support',href:'/support',label:'Support',icon:Headphones}]:[]),
  ...(user.canManageCustomers||user.canManageOperations?[{key:'accounts',href:'/admin/operations',label:user.canManageCustomers?'Accounts':'Platform Records',icon:user.canManageCustomers?Users:Truck}]:[]),
  ...(user.canManageTrust?[{key:'reviews',href:'/admin/reviews',label:'Reviews',icon:ClipboardCheck}]:[])
 ];
 return [];
}
export function phonePrimaryDestinations(user:SiteNavigationUser|null):SiteDestination[]{
 if(!user)return visitorDestinations;
 const items=memberDestinations(user);
 if(personalCustomer(user))return [publicDestinations[0],items[0]];
 if(['DRIVER','TRANSPORTER'].includes(user.role))return [items.find(item=>item.key==='my-work'),items.find(item=>item.key==='directory'),items.find(item=>item.key==='my-tracking')].filter(Boolean) as SiteDestination[];
 if(user.role==='CUSTOMER')return [publicDestinations[0],items.find(item=>item.key==='directory'),items.find(item=>item.key==='my-tracking')].filter(Boolean) as SiteDestination[];
 if(user.role==='ADMIN'||user.role==='SUPPORT'){
  const priority=user.role==='ADMIN'?['admin','accounts','reviews']:['support','accounts','reviews'];
  return priority.flatMap(key=>items.filter(item=>item.key===key)).slice(0,3);
 }
 return [publicDestinations[0],items[0]].filter(Boolean) as SiteDestination[];
}
// Desktop and More share sections. A staff support queue is daily work,
// whereas customer support belongs beside the member's account.
export function siteNavigationGroups(user:SiteNavigationUser|null){
 const member=memberDestinations(user);
 const staff=user?.role==='ADMIN'||user?.role==='SUPPORT';
 const utility=(item:SiteDestination)=>item.key==='account'||(item.key==='support'&&!staff);
 const work=user?member.filter(item=>!utility(item)):visitorDestinations;
 const account=member.filter(utility);
 const audience=user?.role==='CUSTOMER'||(user&&personalCustomer(user));
 return {
  work:audience?[...publicDestinations,...work]:work,
  account:staff?publicDestinations:account,
  resources:resourceDestinations
 };
}

export function activeSiteDestination(pathname:string,user:SiteNavigationUser|null){
 const path=marketingLocalePage(pathname)?.path??pathname;
 const destinations=[...visitorDestinations,...resourceDestinations,...memberDestinations(user)];
 if((path==='/app/home/vehicles'||path.startsWith('/app/home/vehicles/')||path==='/app/fleet'||path.startsWith('/app/fleet/'))&&destinations.some(item=>item.key==='my-vehicles'))return 'my-vehicles';
 if(['DRIVER','TRANSPORTER'].includes(user?.role||'')&&(path==='/app/home'||path.startsWith('/app/home/')||path==='/app/fleet'||path.startsWith('/app/fleet/')))return 'my-work';
 if(['DRIVER','TRANSPORTER'].includes(user?.role||'')&&(path==='/for-transporters/logistics-providers'||path.startsWith('/for-transporters/logistics-providers/')))return 'directory';
 if(path==='/install')return 'install';
 if(user?.role==='ADMIN'||user?.role==='SUPPORT'){
  const has=(key:string)=>destinations.some(item=>item.key===key);
  if((path==='/admin/devices'||path==='/admin/privacy')&&has('accounts'))return 'accounts';
  if(path==='/admin/attention'&&user.role==='SUPPORT'){
   if(has('support'))return 'support';
   if(has('reviews'))return 'reviews';
   if(has('accounts'))return 'accounts';
  }
 }
 if(path==='/')return 'capacity';
 if(path==='/shared-capacity'||path==='/app/shared-capacity')return 'capacity';
 if(path.startsWith('/providers/')||path.startsWith('/@'))return 'capacity';
 return destinations.filter(item=>item.href!=='/'&&(path===item.href||path.startsWith(`${item.href}/`)))
  .sort((a,b)=>b.href.length-a.href.length)[0]?.key||'';
}
