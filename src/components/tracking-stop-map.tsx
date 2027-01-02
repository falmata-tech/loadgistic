'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import {SurfaceSkeleton} from './loading-state';
import {Text} from './localization';
import styles from './tracking-stops.module.css';

export type StopPoint={lat:number;lng:number};
export type StopMapProps={center:StopPoint;pin?:StopPoint;onPick?:(point:StopPoint)=>void};

const StopMap=dynamic(()=>import('./tracking-stop-map-leaflet'),{
  ssr:false,
  loading:()=> <SurfaceSkeleton kind="map" label="Loading map"/>
});

export function TrackingStopMap(props:StopMapProps){
  const [attempt,setAttempt]=React.useState(0);
  const [failed,setFailed]=React.useState(false);
  return <div className={styles.mapBox}>
    <StopMap key={attempt} {...props} onFail={setFailed}/>
    {failed&&<div className={styles.mapFailure} role="alert">
      <Text message="Map unavailable. Try again."/>
      <button type="button" className="button secondary small" onClick={()=>{setFailed(false);setAttempt((value:number)=>value+1);}}><Text message="Try again"/></button>
    </div>}
  </div>;
}

// Leave the dialog dismissible during reads. Its aria-busy lock is for writes.
export function StopPlaceholder({count}:{count:number}){
  return <div className="surface-skeleton skeleton-compact" role="status">
    <span className="sr-only"><Text message="Loading…"/></span>
    <div className="skeleton-items" aria-hidden="true">
      {Array.from({length:count},(_,index)=><div className="skeleton-item" key={index}><i/><span><i/><i/></span></div>)}
    </div>
  </div>;
}
