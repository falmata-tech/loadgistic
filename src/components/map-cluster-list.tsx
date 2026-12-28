'use client';
import React from 'react';
import {createPortal} from 'react-dom';
import {List} from 'lucide-react';
import L from 'leaflet';
import {useMap} from 'react-leaflet';
import {useTranslation} from './localization';
import styles from './map-cluster-list.module.css';

export function MapClusterList({control,label,open}:{control:{left:number;top:number};label:string;open:()=>void}){
 const {t}=useTranslation(),map=useMap();
 const button=React.useRef(null as HTMLButtonElement|null);
 React.useEffect(()=>{
  const node=button.current;
  if(!node)return;
  L.DomEvent.disableClickPropagation(node);
  return()=>{L.DomEvent.off(node);};
 },[]);
 return createPortal(<button ref={button} type="button" style={control}
  data-cluster-list="" className={styles.list} title={t('View list')} aria-label={t('View list')}
  aria-description={label} onClick={open}><List size={19} aria-hidden="true"/></button>,map.getContainer());
}
