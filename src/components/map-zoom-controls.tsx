'use client';

import React from 'react';
import {ZoomControl,useMap} from 'react-leaflet';
import {useTranslation} from './localization';

export function MapZoomControls({position}:{position:'topleft'|'bottomright'}){
 const {locale,t}=useTranslation();
 const map=useMap();
 React.useEffect(()=>{
  const container=map.getContainer();
  const onKeyDown=(event:KeyboardEvent)=>{
   const target=event.target;
   if(event.key!==' '||!(target instanceof HTMLAnchorElement)||!target.matches('.leaflet-control-zoom a'))return;
   event.preventDefault();
   if(target.getAttribute('aria-disabled')!=='true')target.click();
  };
  container.addEventListener('keydown',onKeyDown);
  return()=>container.removeEventListener('keydown',onKeyDown);
 },[map]);
 return <ZoomControl key={locale} position={position} zoomInTitle={t('Zoom in')} zoomOutTitle={t('Zoom out')}/>;
}
