'use client';

import React from 'react';
import {CircleMarker,MapContainer,useMapEvents} from 'react-leaflet';
import {BaseMapTiles} from './base-map-tiles';
import {useTranslation} from './localization';
import type {StopMapProps} from './tracking-stop-map';
import styles from './tracking-stops.module.css';

type Props=StopMapProps&{onFail:(failed:boolean)=>void};

function StopMapControls({onPick,onFail}:Pick<Props,'onPick'|'onFail'>){
  const {t}=useTranslation();
  const editable=Boolean(onPick);
  const hint=t(editable?'Tap the map to place the pin.':'View on map');
  const map=useMapEvents({
    click(event){onPick?.(event.latlng);},
    keydown(event){
      if(onPick&&event.originalEvent.key==='Enter'&&event.originalEvent.target===map.getContainer()){
        event.originalEvent.preventDefault();
        onPick(map.getCenter());
      }
    }
  });
  React.useEffect(()=>{
    const container=map.getContainer();
    container.setAttribute('aria-label',hint);
    if(editable)container.setAttribute('aria-keyshortcuts','Enter');
    // A cached map can mount before its dialog opens, at 0 × 0. Keep the
    // current geographic center as it gains size, including after a user pan.
    const observer=new ResizeObserver(()=>map.invalidateSize({animate:false,pan:true}));
    observer.observe(container);
    const tilesLoaded=()=>onFail(false);
    const tileFailure=()=>{if(!container.querySelector('.leaflet-tile-loaded'))onFail(true);};
    map.eachLayer(layer=>layer.on('tileload',tilesLoaded).on('tileerror',tileFailure));
    return ()=>{
      observer.disconnect();
      map.eachLayer(layer=>layer.off('tileload',tilesLoaded).off('tileerror',tileFailure));
    };
  },[map,onFail,editable,hint]);
  return null;
}

export default function TrackingStopMapLeaflet({center,pin,onPick,onFail}:Props){
  const focus=pin||center;
  return <MapContainer className={styles.map} center={[focus.lat,focus.lng]} zoom={pin?16:13}
    minZoom={8} maxZoom={18} scrollWheelZoom={false} doubleClickZoom={!onPick}>
    <BaseMapTiles/>
    <StopMapControls onPick={onPick} onFail={onFail}/>
    {/* A gate pin sits on the tapped coordinate. City labels elsewhere use offset callouts. */}
    {pin&&<CircleMarker center={[pin.lat,pin.lng]} radius={9} interactive={false}
      pathOptions={{color:'#fff',weight:3,fillColor:'#155eef',fillOpacity:1}}/>}
  </MapContainer>;
}
