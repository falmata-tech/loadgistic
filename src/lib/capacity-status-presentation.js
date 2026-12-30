/** Capacity availability and map overlays share these tokens on web and Expo. */
export const capacityStatusPresentation = Object.freeze({
  EMPTY: Object.freeze({color: '#155eef', soft: '#eaf1ff', text: '#1245ac'}),
  PARTIAL: Object.freeze({color: '#233658', soft: '#e8edf5', text: '#233658'}),
  FULL: Object.freeze({color:'#465465',soft:'#f1f3f5',text:'#465465'}),
  OFF_DUTY: Object.freeze({color: '#596575', soft: '#f1f3f5', text: '#465465'}),
});

export const capacityMapColors = Object.freeze({
  selection: '#6c809d',
  location: '#526276',
  preferred: '#526276',
  current: '#155eef',
  planned: '#1245ac',
  shipmentRoute: '#155eef',
  selectedLocation: '#2f70da',
  selectedPreferred: '#526276',
});

export const capacityLocationRadiusPaint = Object.freeze({
  color: capacityMapColors.selectedLocation,
  weight: 2,
  opacity: 0.8,
  fill: true,
  fillColor: capacityMapColors.selectedLocation,
  fillOpacity: 0.09,
});

export function capacityMarkerLabel(status){
 return status==='FULL'?'Full':status==='PARTIAL'?'Partial':'Empty';
}

export function capacityClusterLabel(status){
 return status==='FULL'?'{count} full vehicles':status==='PARTIAL'?'{count} partly loaded vehicles':'{count} empty vehicles';
}
