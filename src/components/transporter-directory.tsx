'use client';
import dynamic from 'next/dynamic';
import {SurfaceSkeleton} from './loading-state';
export const TransporterDirectory=dynamic(()=>import('./transporter-directory-map'),{ssr:false,loading:()=><SurfaceSkeleton kind="map" label="Loading map"/>});
