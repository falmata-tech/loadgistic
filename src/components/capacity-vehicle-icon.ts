import {locationSourceColor,locationSourceSvg} from '@/lib/location-source.js';
import {isTrailerVehicleConfiguration,vehicleConfigurationImage} from '@/lib/vehicle-configurations';

type VehicleArt = {
  configuration?: string | null;
  source: 'GPS' | 'MOBILE' | null;
  sourceTitle?: string;
  space: number | null;
  expanded?: boolean;
  own?: boolean;
};

// Leaflet accepts HTML here. Keep vehicle names and arbitrary URLs out of it.
// Only catalog artwork, bounded numbers and the fixed device symbols are used.
export function capacityVehicleIcon({configuration,source,sourceTitle,space,expanded,own}:VehicleArt) {
  const image=vehicleConfigurationImage(configuration);
  const escaped=sourceTitle?.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
  const title=escaped?' title="'+escaped+'"':'';
  const badge=source?'<span class="capacity-marker-source" data-source="'+source+'" style="color:'+locationSourceColor(source)+'"'+title+'>'+locationSourceSvg(source)+'</span>':'';
  const percent=space!==null&&Number.isInteger(space)&&space>=0&&space<=100
    ?'<span class="vehicle-marker-space" aria-hidden="true">'+space+'%</span>':'';
  const member=expanded?' data-capacity-member':'';
  const star=own?'<span class="own-vehicle-mark" aria-hidden="true">★</span>':'';
  return {
    className:'capacity-truck-map-marker vehicle-image-marker'+(isTrailerVehicleConfiguration(configuration)?' trailer-configuration':''),
    html:'<span class="vehicle-marker-image"'+member+'><span class="vehicle-marker-content"><img src="'+image+'" alt=""/></span>'+badge+percent+star+'</span>',
  };
}
