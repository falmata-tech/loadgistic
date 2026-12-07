import type {ComponentType} from 'react';
import type {PhotoObservation} from '../location/photo-observation';

export type CargoPhotoBrowserCameraProps={onCapture:(file:File,location?:PhotoObservation)=>void;onClose:()=>void;checkLocation?:boolean};

// Expo replaces this component with the live browser camera on web.
export const CargoPhotoBrowserCamera:ComponentType<CargoPhotoBrowserCameraProps>=()=>null;
