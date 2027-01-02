import {useState} from 'react';
import {StyleSheet,View} from 'react-native';
import {Camera,Map,Marker} from './map-platform';
import {mapStyle} from './map-style';
import {AppIcon} from './app-icon';
import {Button,ErrorText,palette} from './ui';
import {stopInRange,type Point} from '../api/tracking-stop-draft';

// MapLibre centers markers. Align the bottom edge with the tapped location.
const markerSize=34;

// The catalog city never becomes an exact stop without an explicit tap.
// Keep the initial camera stable while a dispatcher moves the pin.
export function TrackingStopMap({center,point,onPick}:{
 center:Point;point:Point|null;onPick?:(value:Point)=>void;
}){
 const [failed,setFailed]=useState(false),[outside,setOutside]=useState(false);
 function pick([longitude,latitude]:Point){
  const next:Point=[Number(longitude.toFixed(6)),Number(latitude.toFixed(6))];
  const valid=stopInRange(center,next);
  setOutside(!valid);
  if(valid)onPick?.(next);
 }
 return <View style={{gap:6}}>
  <View testID="tracking-stop-map" style={s.map}>
   {failed?<View style={{gap:8,padding:14}}>
    <ErrorText message="Map unavailable. Try again."/>
    <Button compact secondary message="Retry" onPress={()=>setFailed(false)}/>
   </View>:<Map style={{flex:1}} attribution mapStyle={mapStyle} androidView="texture"
     onDidFailLoadingMap={()=>setFailed(true)}
     onPress={onPick?event=>pick(event.nativeEvent.lngLat):undefined}>
    <Camera initialViewState={{center:point??center,zoom:point?16:13}} maxZoom={19}/>
    {point?<Marker id="private-stop" lngLat={point} offset={[0,-markerSize/2]}>
     <View style={s.marker} testID="tracking-stop-marker"><AppIcon name="pin" size={26} color={palette.blue}/></View>
    </Marker>:null}
   </Map>}
  </View>
  {outside?<ErrorText message="Choose a point within 50 km of the selected city."/>:null}
 </View>;
}
const s=StyleSheet.create({
 map:{height:230,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:palette.border,backgroundColor:palette.canvas,justifyContent:'center'},
 marker:{height:markerSize,width:markerSize,borderRadius:markerSize/2,borderWidth:2,borderColor:palette.blue,backgroundColor:palette.surface,alignItems:'center',justifyContent:'center'}
});
