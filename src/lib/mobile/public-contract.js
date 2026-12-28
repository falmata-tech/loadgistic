import {publicTruckAuthority,publicProviderAuthoritySummary} from '../public-truck-authority.js';
import {transporterKind} from '../transporter-kind.js';
// Project from already-public repository records. Never spread source records.
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
const text=value=>typeof value==='string'?value:'';
const number=value=>Number.isFinite(Number(value))?Number(value):0;
export function publicWebsite(value){try{const url=new URL(text(value));return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.toString():'';}catch{return '';}}
export function publicAsset(value){const path=text(value);return /^\/(?:marketing\/[A-Za-z0-9/_-]+\.(?:png|jpg|jpeg|webp)|vehicle-configurations\/[a-z0-9-]+\.(?:png|jpg)|api\/public\/(?:providers\/[a-z0-9_-]+\/image(?:\?v=[A-Za-z0-9%_.:-]+)?|driver-portraits\/[a-f0-9-]{36}))$/i.test(path)?path:'';}
const phone=value=>{
 const input=text(value);
 if(/[\x00-\x1f\x7f]/.test(input))return '';
 const compatible=/^\+?[0-9 ()-]{6,30}$/.test(input);
 const common=input.length<=32&&/^[0-9+() .-]+$/.test(input)&&input.replace(/\D/g,'').length>=7;
 return compatible||common?input:'';
};
const email=value=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(text(value))?value:'';
export const publicBadges=value=>list(value).map(raw=>{const row=object(raw);return {type:text(row.type),reviewed:row.verified===true&&row.expired!==true,expired:row.expired===true,reviewedAt:text(row.reviewedAt),expiresOn:text(row.expiresOn)};});
export function nativePublicProvider(value){
 if(!value)return null;
 const row=object(value),fleet=object(row.fleet_page),company=row.provider_kind==='FLEET_TRANSPORTER'||Boolean(row.provider_organization_id);
 return {...(row.directory_history?{directoryHistory:{brokers:number(row.directory_history.brokers),deliveries:number(row.directory_history.deliveries)}}:{}),accountName:text(row.account_name||row.name),managerName:text(row.manager_name),name:text(row.account_name||row.name),handle:text(row.handle),kind:text(row.provider_kind_label),operatingModel:transporterKind(row.provider_kind||(company?'FLEET_TRANSPORTER':null)),exampleAccount:row.account_is_demo===true,isCompany:company,headline:company?text(row.headline):'',about:company?text(row.about):'',services:'',city:company?text(row.city):'',image:publicAsset(row.profile_image_url),
 contacts:row.account_is_demo===true?{phone:'',whatsapp:'',email:'',website:''}:{phone:phone(row.contact_phone),whatsapp:company?phone(row.contact_whatsapp):'',email:company?email(row.contact_email):'',website:company?publicWebsite(row.contact_website):''},
 youtubeId:/^[A-Za-z0-9_-]{11}$/.test(text(row.cover_video_id))?row.cover_video_id:row.cover_video_id===undefined&&company&&/^[A-Za-z0-9_-]{11}$/.test(text(row.youtube_video_id))?row.youtube_video_id:'',
 badges:publicBadges(row.verification_badges),regular:null,...(row.authoritySummary?{authoritySummary:publicProviderAuthoritySummary(row.authoritySummary)}:{}),
 reviewCount:number(row.review_count),averageRating:row.average_rating==null?null:number(row.average_rating),reviews:[],
 fleet:{page:number(fleet.page),pages:number(fleet.pageCount),total:number(fleet.total)},
 trucks:list(row.trucks).map(raw=>{
   const truck=object(raw);
   return {...(truck.authority?{authority:publicTruckAuthority(truck.authority)}:{}),number:text(truck.platform_number),
     name:[text(truck.make),text(truck.model)].filter(Boolean).join(' '),configuration:text(truck.cargo_configuration),
     truckBadges:publicBadges(truck.truck_verification_badges),driver:'',portrait:'',driverKind:'',phone:'',driverBadges:[],regular:null,capacity:null};
 })};
}
