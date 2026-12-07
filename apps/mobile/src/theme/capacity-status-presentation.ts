import {capacityLocationRadiusPaint} from '../../../../src/lib/capacity-status-presentation.js';

export {capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel} from '../../../../src/lib/capacity-status-presentation.js';

export const capacityLocationAreaPaint={
 fill:{'fill-color':capacityLocationRadiusPaint.fillColor,'fill-opacity':capacityLocationRadiusPaint.fillOpacity,'fill-antialias':false},
 outline:{'line-color':capacityLocationRadiusPaint.color,'line-width':capacityLocationRadiusPaint.weight,'line-opacity':capacityLocationRadiusPaint.opacity},
};
