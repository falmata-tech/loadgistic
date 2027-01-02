import {Text,useTranslation} from '@/components/localization';
import {currentRouteSchedule} from '@/lib/capacity-space-estimate.js';
import {useTripTimeReached} from '@/lib/use-trip-time-reached';
import type {LocalOffer} from '@/lib/local-availability.js';

export function LocalOfferSummary({offer}:{offer:LocalOffer}){
  const {locale}=useTranslation();
  const expired=useTripTimeReached(offer.until);
  const time=currentRouteSchedule(null,offer.until,locale).arrival;
  return <>
    <p>{offer.label} · {offer.km}<Text message=" km"/></p>
    <p className="meta">{expired?<Text message="Availability ended"/>:<Text message="Available until {time} EAT" values={{time}}/>}</p>
  </>;
}
