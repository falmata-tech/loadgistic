import type L from 'leaflet';
import {Circle,Tooltip} from 'react-leaflet';
import {Text} from '@/components/localization';
import {capacityLeafletPaint} from '@/lib/capacity-route-style.js';
import type {LocalOffer} from '@/lib/local-availability.js';
import {useSelectableCircle} from './offset-signal-polyline';

// Work coverage is centered on a catalog place. Only the ring is clickable,
// so it cannot cover the location marker or another route inside the area.
export function LocalOfferCircle({offer,events}:{offer:LocalOffer;events?:L.LeafletEventHandlerFnMap}){
  const target=useSelectableCircle(events);
  const center:[number,number]=[offer.lat,offer.lng],radius=offer.km*1000;
  const color=capacityLeafletPaint('current').color;
  return <>
    <Circle center={center} radius={radius} interactive={false} pathOptions={{color,weight:3,fill:false,dashArray:'10 5'}}/>
    <Circle {...target} center={center} radius={radius} className="map-local-availability" pathOptions={{color,weight:16,opacity:0,fill:false}}>
      <Tooltip className="capacity-route-tooltip current"><Text message="Local availability"/><br/>{offer.label} · {offer.km}<Text message=" km"/></Tooltip>
    </Circle>
  </>;
}
