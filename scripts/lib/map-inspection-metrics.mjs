// Diagnostic-only deltas. Never emit absolute map positions, styles or identity.
const numeric=value=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=10000?Math.round(value*1000)/1000:null;
const fields=['proxyScaleRatio','proxyTranslationDelta','routeAnchorDelta','routeEndAnchorDelta','routeBoxPositionDelta','routeBoxWidthDelta','routeBoxHeightDelta','mapPaneDelta','mapWidthDelta','mapHeightDelta'];
function difference(before,after){
 if(!before||!after)return null;
 const distance=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&[...a,...b].every(Number.isFinite)?Math.hypot(b[0]-a[0],b[1]-a[1]):null;
 return {proxyScaleRatio:before.proxy?.[0]>0?after.proxy?.[0]/before.proxy[0]:null,proxyTranslationDelta:distance(before.proxy?.slice(1),after.proxy?.slice(1)),
  routeAnchorDelta:distance(before.anchor,after.anchor),routeEndAnchorDelta:distance(before.endAnchor,after.endAnchor),routeBoxPositionDelta:distance(before.routeBox?.slice(0,2),after.routeBox?.slice(0,2)),
  routeBoxWidthDelta:after.routeBox?.[2]-before.routeBox?.[2],routeBoxHeightDelta:after.routeBox?.[3]-before.routeBox?.[3],mapPaneDelta:distance(before.pane,after.pane),
  mapWidthDelta:after.mapSize?.[0]-before.mapSize?.[0],mapHeightDelta:after.mapSize?.[1]-before.mapSize?.[1]};
}
export function mapInspectionStable(before,after){
 const valid=snapshot=>snapshot&&[['proxy',3],['anchor',2],['endAnchor',2],['routeBox',4],['pane',2],['mapSize',2]].every(([key,length])=>Array.isArray(snapshot[key])&&snapshot[key].length===length&&snapshot[key].every(value=>typeof value==='number'&&Number.isFinite(value)))&&snapshot.proxy[0]>0&&snapshot.mapSize.every(value=>value>0)&&snapshot.routeBox[2]>=0&&snapshot.routeBox[3]>=0&&Math.hypot(snapshot.routeBox[2],snapshot.routeBox[3])>0;
 if(!valid(before)||!valid(after))return false;
 const delta=difference(before,after);
 // Proxy translation is cached animation metadata. Actual visible geometry,
 // pane position, dimensions and zoom scale must remain unchanged within 1px.
 return delta.proxyScaleRatio===1&&fields.filter(key=>!['proxyScaleRatio','proxyTranslationDelta'].includes(key)).every(key=>Number.isFinite(delta[key])&&Math.abs(delta[key])<=1);
}
export function parseMapInspectionMetrics(value){
 if(!value||![0,1].includes(value.iteration)||!['CURRENT','PREFERRED'].includes(value.route))return null;
 if(value.project!==undefined&&!['desktop-chromium','mobile-chromium'].includes(value.project))return null;
 const clean=source=>source&&typeof source==='object'?Object.fromEntries(fields.map(key=>[key,numeric(source[key])])):null;
 return {...(value.project?{project:value.project}:{}),iteration:value.iteration,route:value.route,opened:clean(value.opened),closed:clean(value.closed)};
}
export function mapInspectionMetrics(iteration,route,before,opened,closed){
 return parseMapInspectionMetrics({iteration,route,opened:difference(before,opened),closed:difference(before,closed)});
}
