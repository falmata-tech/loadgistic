import {capacityLocationRadiusPaint,capacityStatusPresentation} from '../../../../src/lib/capacity-status-presentation.js';

export {capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel} from '../../../../src/lib/capacity-status-presentation.js';

export const capacityLocationAreaPaint={
 fill:{'fill-color':capacityLocationRadiusPaint.fillColor,'fill-opacity':capacityLocationRadiusPaint.fillOpacity,'fill-antialias':false},
 outline:{'line-color':capacityLocationRadiusPaint.color,'line-width':capacityLocationRadiusPaint.weight,'line-opacity':capacityLocationRadiusPaint.opacity},
};


// Shared between Dispatch and the driver’s vehicle. The enclosing marker
// owns the position, leaving enough room for the badge inside its hit box.
export const markerSpacePlate={
 position:'absolute',minWidth:28,minHeight:20,paddingHorizontal:4,borderRadius:6,
 borderWidth:1,borderColor:capacityStatusPresentation.PARTIAL.color,backgroundColor:'#fff',
 alignItems:'center',justifyContent:'center',elevation:2,
} as const;
export const markerSpaceText={
 fontSize:11,lineHeight:15,fontWeight:'800',fontVariant:['tabular-nums'] as ['tabular-nums'],
} as const;
