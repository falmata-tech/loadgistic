import {locationSourceColor,locationSourceSvg} from '@/lib/location-source.js';
import {isTrailerVehicleConfiguration,vehicleConfigurationImage} from '@/lib/vehicle-configurations';

type VehicleArt = {
  configuration?: string | null;
  source: 'GPS' | 'MOBILE' | null;
  sourceTitle?: string;
  space: number | null;
  reading?: import('@/lib/dispatch-signals.js').DispatchSignal;
  expanded?: boolean;
  own?: boolean;
};

// Leaflet accepts HTML here. Keep vehicle names and arbitrary URLs out of it.
// Only catalog artwork, bounded numbers and the fixed device symbols are used.
export function capacityVehicleIcon({configuration,source,sourceTitle,space,expanded,own,reading}:VehicleArt) {
  const image=vehicleConfigurationImage(configuration);
  const escaped=sourceTitle?.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
  const title=escaped?' title="'+escaped+'"':'';
  const badge=source?'<span class="capacity-marker-source" data-source="'+source+'" style="color:'+locationSourceColor(source)+'"'+title+'>'+locationSourceSvg(source)+'</span>':'';
  const percent=space!==null&&Number.isInteger(space)&&space>=0&&space<=100
    ?'<span class="vehicle-marker-space" aria-hidden="true">'+space+'%</span>':'';
  // Keep the badge in the same footprint. No report text enters Leaflet HTML.
  const icon=(path:string)=>'<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
  const stage=new Map([
    ['READY','M4 12l5 5L20 6'],['WAITING','M9 5v14M15 5v14'],
    ['TO_DEPOT','M4 12h15m-6-6 6 6-6 6'],['DEPARTED','M6 18 18 6M6 6h12v12']
  ]);
  const slots=reading?.values?.count;
  const answer=reading?.kind==='pickup'&&typeof slots==='number'&&Number.isInteger(slots)&&slots>=0&&slots<=50
    ?String(slots):reading?.kind==='depot'&&stage.has(reading.code||'')?icon(stage.get(reading.code!)!):'?';
  const operation=reading?'<span class="vehicle-marker-space dispatch-mark" aria-hidden="true">'+
    icon(reading.kind==='pickup'?'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5':'M3 21V8l9-5 9 5v13H3zM7 21v-9h10v9M7 16h10')+answer+'</span>':percent;
  const member=expanded?' data-capacity-member':'';
  const star=own?'<span class="own-vehicle-mark" aria-hidden="true">★</span>':'';
  return {
    className:'capacity-truck-map-marker vehicle-image-marker'+(isTrailerVehicleConfiguration(configuration)?' trailer-configuration':''),
    html:'<span class="vehicle-marker-image"'+member+'><span class="vehicle-marker-content"><img src="'+image+'" alt=""/></span>'+badge+operation+star+'</span>',
  };
}
