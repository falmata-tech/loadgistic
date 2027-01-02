import {useCallback,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {LogManager,Map as NativeMap,type MapProps} from '@maplibre/maplibre-react-native';
import {useLanguage} from '../localization/provider';
import {tileReports} from '../map/tile-reports';
import {palette} from './ui';

export {Camera,GeoJSONSource,Layer,Marker} from '@maplibre/maplibre-react-native';
export type {CameraRef,GeoJSONSourceRef,MapRef,ViewState} from '@maplibre/maplibre-react-native';

const tiles=tileReports();
// One native logging callback for the app. Only expected OSM connectivity
// failures are combined into the on-map status. Other diagnostics pass through.
LogManager.onLog(tiles.handle);

export function Map({onDidFinishRenderingMapFully,...props}:MapProps){
  const {t}=useLanguage();
  const [missing,setMissing]=useState(false);
  useFocusEffect(useCallback(()=>{
    const unsubscribe=tiles.listen(()=>setMissing(true));
    return ()=>{unsubscribe();setMissing(false);};
  },[]));
  // This is a sibling, outside MapLibre's native feature tree. Leave the
  // camera, all operational markers and gestures in place during an outage.
  return <>
    <NativeMap {...props} onDidFinishRenderingMapFully={event=>{
      setMissing(false);
      onDidFinishRenderingMapFully?.(event);
    }}/>
    {missing&&<View pointerEvents="none" style={s.status}>
      <Text accessibilityLiveRegion="polite" style={s.label}>{t('Map tiles unavailable.')}</Text>
    </View>}
  </>;
}
const s=StyleSheet.create({
  status:{position:'absolute',left:12,right:12,top:'32%',alignItems:'center'},
  label:{color:palette.ink,backgroundColor:palette.surface,paddingVertical:5,paddingHorizontal:10,
    borderWidth:1,borderColor:palette.border,borderRadius:14,fontWeight:'600',fontSize:13,textAlign:'center'},
});
