import {useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import type {Delivery} from '../../../../src/lib/tracking-sessions/manifests';
import {runMarkers} from '../api/delivery-runs';
import {useLanguage} from '../localization/provider';
import {Map,Camera,Marker} from './map-platform';
import {mapStyle} from './map-style';
import {Button,palette} from './ui';

// The numbered markers follow the dispatcher's order. No inferred driving
// route, live vehicle position or tracking permission is implied here.
export function DeliveryRunMap({stops,selected,onSelect}:{
  stops:Pick<Delivery,'point'>[];selected:number;onSelect:(index:number)=>void;
}){
  const {t}=useLanguage();
  const [failed,setFailed]=useState(false);
  const [width,setWidth]=useState(0);
  const points=runMarkers(stops);
  if(!points.length)return null;
  if(failed)return <Button secondary compact message="Map unavailable. Try again." onPress={()=>setFailed(false)}/>;
  const xs=points.map(p=>p.coordinate[0]),ys=points.map(p=>p.coordinate[1]);
  const bounds:[number,number,number,number]=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  // Keep pins and their tap targets clear of attribution, even at 320px.
  const padding={top:26,left:28,right:28,bottom:55};
  return <View style={s.map} onLayout={event=>setWidth(Math.round(event.nativeEvent.layout.width))} testID="run-delivery-map">
    <Map style={{flex:1}} attribution androidView="texture" mapStyle={mapStyle} onDidFailLoadingMap={()=>setFailed(true)}>
      <Camera key={width+'-'+bounds.join(',')} initialViewState={points.length===1?{center:points[0].coordinate,zoom:13}:{bounds,padding}} maxZoom={17}/>
      {points.map(({coordinate,indexes})=>{
        const active=indexes.includes(selected);
        const index=active?selected:indexes[0];
        const next=indexes[(indexes.indexOf(selected)+1)%indexes.length];
        return <Marker key={coordinate.join(',')} id={'delivery-'+indexes[0]} lngLat={coordinate} onPress={()=>onSelect(next)}>
          <View accessible accessibilityRole="button" accessibilityLabel={t('Delivery')+' '+indexes.map(i=>i+1).join(', ')}
            accessibilityState={{selected:active}} style={s.touch}>
            <View style={[s.badge,active&&s.selected]}>
              <Text style={[s.number,active&&s.highlight]}>{index+1}</Text>
            </View>
            {indexes.length>1&&<Text style={s.extra}>+{indexes.length-1}</Text>}
          </View>
        </Marker>;
      })}
    </Map>
  </View>;
}
const s=StyleSheet.create({
 map:{height:190,borderRadius:12,overflow:'hidden',borderWidth:1,borderColor:palette.border,backgroundColor:palette.canvas},
 touch:{width:46,height:46,justifyContent:'center',alignItems:'center'},
 badge:{borderRadius:18,minWidth:34,height:34,alignItems:'center',justifyContent:'center',backgroundColor:palette.surface,borderColor:palette.ink,borderWidth:2},
 selected:{backgroundColor:palette.blue,borderColor:palette.surface},
 number:{fontSize:15,fontWeight:'800',color:palette.ink},
 highlight:{color:palette.surface},
 extra:{position:'absolute',right:0,top:0,paddingHorizontal:4,paddingVertical:1,borderRadius:10,backgroundColor:palette.ink,color:palette.surface,fontSize:11,fontWeight:'700'},
});
