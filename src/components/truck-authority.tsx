import {fleetPublicationLabel} from '@/lib/fleet-roster.js';
import {DisplayDate} from '@/components/display-date';
import Link from 'next/link';
import {BadgeCheck,Check,FileText,KeyRound,ShieldCheck,Truck} from 'lucide-react';
import {Text,Localized} from './localization';
import {DisclosureSummary} from './disclosure-summary';
import disclosure from './document-disclosure.module.css';
import styles from './truck-authority.module.css';

export type TruckAuthority={ownership?:{verified?:boolean;reviewedAt?:string|null;expiresOn?:string|null};permission?:{verified?:boolean;reviewedAt?:string|null;expiresOn?:string|null};operatingLicence?:{verified?:boolean;reviewedAt?:string|null;expiresOn?:string|null;holderBasis?:'OWNED'|'FINANCED'|null};qualifiesProvider?:boolean;externallyShareable?:boolean};
export type ProviderAuthoritySummary={total:number;ownershipVerified:number;operatingLicenceVerified:number;permissionVerified:number;notYetVerified:number;financedVerified:number};
export function ProviderTruckSummary({summary}:{summary?:ProviderAuthoritySummary|null}){
 if(!summary)return null;
 return <Localized as="div" copy={["aria-label"]} className={styles.summary} aria-label="Vehicle verification"><strong><Truck aria-hidden="true"/><Text message={summary.total===1?'{count} vehicle':'{count} vehicles'} values={{count:summary.total}}/></strong><div className={styles.badges}>{summary.ownershipVerified>0?<span className={`${styles.badge} ${styles.ownership}`}><KeyRound aria-hidden="true"/><Text message="{count} ownership verified" values={{count:summary.ownershipVerified}}/></span>:null}{summary.operatingLicenceVerified>0?<span className={`${styles.badge} ${styles.licence}`}><BadgeCheck aria-hidden="true"/><Text message="{count} operating licence reviewed" values={{count:summary.operatingLicenceVerified}}/></span>:null}{summary.permissionVerified>0?<span className={`${styles.badge} ${styles.permission}`}><ShieldCheck aria-hidden="true"/><Text message="{count} permissions to use verified" values={{count:summary.permissionVerified}}/></span>:null}{summary.notYetVerified>0?<span className={`${styles.badge} ${styles.pending}`}><Text message="{count} not yet verified" values={{count:summary.notYetVerified}}/></span>:null}</div></Localized>;
}
export function TruckAuthorityBadges({authority}:{authority?:TruckAuthority|null}){
 const badges=[
  {key:'ownership',message:'Ownership verified',icon:KeyRound,evidence:authority?.ownership},
  {key:'permission',message:'Permission to use verified',icon:ShieldCheck,evidence:authority?.permission},
  {key:'licence',message:authority?.operatingLicence?.holderBasis==='FINANCED'?'Financed · licence reviewed':'Operating licence reviewed',icon:BadgeCheck,evidence:authority?.operatingLicence}
 ].filter(badge=>badge.evidence?.verified===true);
 return <Localized as="div" copy={["aria-label"]} className={styles.badges} aria-label="Vehicle verification">
  {badges.length?badges.map(({key,message,icon:Icon,evidence})=>{
   const className=`${styles.badge} ${styles[key]}`;
   const icons=<><Icon aria-hidden="true"/><Check aria-hidden="true"/></>;
   if(!evidence?.reviewedAt&&!evidence?.expiresOn)return <span key={key} className={className}>{icons}<Text message={message}/></span>;
   return <details key={key} className={className}>
    <DisclosureSummary className={disclosure.trigger} leading={icons}><Text message={message}/></DisclosureSummary>
    <div className={styles.details}>
     {evidence.reviewedAt?<span><Text message="Reviewed "/><DisplayDate value={evidence.reviewedAt}/></span>:null}
     {evidence.expiresOn?<span><Text message="Expires "/><DisplayDate value={evidence.expiresOn}/></span>:null}
    </div>
   </details>;
  }):<span className={`${styles.badge} ${styles.pending}`}><FileText aria-hidden="true"/><Text message="Vehicle authority not verified"/></span>}
 </Localized>;
}
export function VehicleSharingNotice({hidden,documentsHref}:{hidden:boolean;documentsHref?:string}){
 if(!hidden)return null;
 return <div className="permission-note"><ShieldCheck aria-hidden="true"/><div><p><Text message="This vehicle stays private until ownership or permission to use it is verified."/></p>{documentsHref?<Link className="button secondary small" href={documentsHref}><Text message="Vehicle documents"/></Link>:null}</div></div>;
}
export function TruckPublicationControl({vehicleId,state,returnTo,externallyShareable}:{vehicleId:string;state?:string|null;returnTo?:string;externallyShareable?:boolean}){
 const live=state==='LIVE';
 return <Localized as="section" copy={["aria-label"]} className="card stack" aria-label="Vehicle publication"><div className="page-header compact-header"><div><h2><Truck aria-hidden="true"/><Text message={fleetPublicationLabel(state,externallyShareable)}/></h2><p className="meta"><Text message={live?'Vehicle visibility follows its verification and sharing settings.':'This vehicle is saved privately. Take it live to report capacity.'}/></p></div><form action={`/api/fleet/vehicles/${vehicleId}/publication`} method="post"><input type="hidden" name="state" value={live?'DRAFT':'LIVE'}/><input type="hidden" name="returnTo" value={returnTo||`/app/fleet/${vehicleId}`}/><button className={`button ${live?'secondary':'success'}`}><Text message={live?'Move to draft':'Go live'}/></button></form></div></Localized>;
}
