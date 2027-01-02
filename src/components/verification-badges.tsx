import {DisplayDate} from '@/components/display-date';

import {Text} from '@/components/localization';
import { BadgeCheck, Building2, CalendarClock, Check, FileCheck2, IdCard, KeyRound, MapPinned, Minus, Shield, ShieldCheck, Star } from 'lucide-react';
import {DisclosureSummary} from './disclosure-summary';
import disclosure from './document-disclosure.module.css';

const labels: Record<string,string> = {
  IDENTITY: 'National ID',
  BUSINESS_LICENSE: 'Business licence',
  BUSINESS_ADDRESS: 'Business address',
  DRIVER_IDENTITY: 'Driving licence',
  VEHICLE_OWNERSHIP: 'Vehicle ownership',
  VEHICLE_AUTHORIZATION: 'Permission to use vehicle',
  VEHICLE_OPERATING_LICENSE: 'Vehicle operating licence',
  VEHICLE_AUTHORITY: 'Vehicle document',
  TRUCK_AUTHORIZATION: 'Permission to use vehicle'
};

const icons:Record<string,typeof Shield>={
  IDENTITY:IdCard,
  BUSINESS_LICENSE:Building2,
  BUSINESS_ADDRESS:MapPinned,
  DRIVER_IDENTITY:BadgeCheck,
  VEHICLE_OWNERSHIP:KeyRound,
  VEHICLE_AUTHORIZATION:ShieldCheck,
  VEHICLE_OPERATING_LICENSE:FileCheck2,
  VEHICLE_AUTHORITY:KeyRound,
  TRUCK_AUTHORIZATION:ShieldCheck
};
const compactLabels:Record<string,string>={VEHICLE_OWNERSHIP:'Ownership',VEHICLE_AUTHORIZATION:'Permission',VEHICLE_OPERATING_LICENSE:'Operating licence'};

export type VerificationBadge={type:string;verified:boolean;expired?:boolean;reviewedAt?:string|null;expiresOn?:string|null;vehicleLabel?:string|null};

export function VerificationBadges({badges,compact=false,rows=false,label,reviewCount=0,averageRating=null}:{badges?:VerificationBadge[];compact?:boolean;rows?:boolean;label?:string;reviewCount?:number;averageRating?:number|null}) {
  if (!badges?.length&&!reviewCount) return null;
  return <div className={`verification-group${rows?' rows':''}`}>
    {label?<strong className="verification-group-label"><Text message={label}/></strong>:null}
    <div className={`verification-badges ${compact?'compact':''}`}>
    {(badges||[]).map((badge)=>{
      const Icon=icons[badge.type]||Shield;
      const state=badge.verified?'verified':badge.expired?'expired':'unverified';
      const stateLabel=badge.verified?(rows?'Verified':'Loadgistic reviewed'):badge.expired?'Expired':'Not verified';
      const name=(rows&&compact&&compactLabels[badge.type])||labels[badge.type]||badge.type.replaceAll('_',' ');
      return <details className={`verification-badge ${state} badge-${badge.type.toLowerCase().replaceAll('_','-')} ${disclosure.badge}`} key={`${badge.type}:${badge.vehicleLabel||''}`}>
        <DisclosureSummary className={disclosure.trigger} leading={<Icon aria-hidden="true"/>}
          trailing={<small>{badge.verified?<Check aria-hidden="true"/>:rows?<Minus aria-hidden="true"/>:null}<Text message={stateLabel}/></small>}>
          <Text message={name}/>
        </DisclosureSummary>
        <div className="verification-badge-details">
          {badge.vehicleLabel?<span>{badge.vehicleLabel}</span>:null}
          {badge.reviewedAt?<span><Text message="Reviewed "/><DisplayDate value={badge.reviewedAt}/></span>:null}
          {badge.expiresOn?<span><CalendarClock aria-hidden="true"/><Text message="Expires "/><DisplayDate value={badge.expiresOn}/></span>:null}
          <span>{badge.verified?<Text message="Review applies to this document category only."/>:<Text message="No current reviewed documents. Ask the transporter."/>}</span>
        </div>
      </details>;
    })}
    {reviewCount?<span className="verification-badge verified reputation"><Star aria-hidden="true"/><span>{averageRating} / 5</span><small>{reviewCount}<Text message=" published "/>{reviewCount===1?<Text message="review"/>:<Text message="reviews"/>}</small></span>:null}
    </div>
  </div>;
}
