'use client';

import L from 'leaflet';
import {PackagePlus,Warehouse,Building2,Clock3,MapPin,MapPinned,Route,Satellite,Smartphone} from 'lucide-react';
import {capacityHoverPlacement} from '@/lib/capacity-hover-placement.js';
import {ExampleBadge} from './example-badge';
import {Text} from './localization';
import styles from './map-marker-preview.module.css';

type DetailKind='pickup'|'depot'|'route'|'area'|'location'|'fleet';
type Identity={
 title:string;
 subtitle?:string;
 example?:'vehicle'|'profile';
 detail?:string;
 detailKind?:DetailKind;
};
type Space={
 percent:number|null;
 route?:string;
 load?:string;
 planned?:string;
 preferred?:string;
 confirmation?:boolean;
};
type Freshness={capacity?:string;location?:string;source?:string;phone?:boolean};
const detailIcons={pickup:PackagePlus,depot:Warehouse,route:Route,area:MapPinned,location:MapPin,fleet:Building2};

// Only present fields supplied by the current map. Hover never loads a profile
// or a second, potentially more privileged, record.
export function MapMarkerPreview({title,subtitle,example,detail,detailKind='location',space,freshness}:Identity&{
 space?:Space;
 freshness?:Freshness;
}){
 const DetailIcon=detailIcons[detailKind];
 const Device=freshness?.phone?Smartphone:freshness?.source?Satellite:MapPin;
 return <div className={styles.preview} data-marker-preview="">
  <div className={styles.identity}>
   <strong>{title}</strong>
   {example&&<ExampleBadge kind={example}/>}
  </div>
  {subtitle&&<div className={styles.subtitle}>{subtitle}</div>}
  {detail&&<div className={styles.detail}><DetailIcon aria-hidden="true"/><span>{detail}</span></div>}
  {space&&<>
   <div className={styles.facts}>
    <div className={styles.space}>
     {space.percent===null?<Text message="Available space not reported"/>:<>
      <b>{space.percent}%</b><span><Text message="Available space"/></span>
     </>}
    </div>
    {space.route&&<div className={styles.route}>
     <span><Text message="Current route"/></span>
     <strong>{space.route}</strong>
    </div>}
   </div>
   {space.confirmation&&<div className={styles.caution}><Clock3 aria-hidden="true"/><Text message="Availability needs confirmation"/></div>}
  </>}
  {/* Route options and location history are available on selection. */}
  {!space?.confirmation&&(freshness?.capacity||freshness?.location)&&<div className={styles.updates}>
   {freshness.capacity&&<span data-update="capacity"><Clock3 aria-hidden="true"/><Text message="Capacity"/> · {freshness.capacity}</span>}
   {!freshness.capacity&&freshness.location&&<span data-update="location"><Device aria-hidden="true"/>{freshness.source||<Text message="Location"/>} · {freshness.location}</span>}
  </div>}
 </div>;
}

export function labelMapMarker(marker:L.Marker|null,label:string){
  if(!marker)return;
  const apply=()=>{
    const icon=marker.getElement();
    icon?.setAttribute('aria-label',label);
    icon?.removeAttribute('title');
  };
  if(marker.getElement())apply();
  else marker.once('add',apply);
}

// Camera positioning and preview positioning must avoid the same controls.
export function mapControlBoxes(container:HTMLElement){
 // The map canvas and Search/Filter toolbar are siblings in Dispatch.
 const surface=container.closest('[data-preview-map],.capacity-drawer-workbench')||container.closest('.public-map-canvas')||container.parentElement||container;
 const selector='.capacity-map-controls button,.leaflet-control-zoom,.leaflet-control-attribution,.public-map-legend summary,[data-map-key],[data-map-toolbar] > *,[data-directory-tools] button';
 return Array.from(surface.querySelectorAll(selector),node=>node.getBoundingClientRect())
  .filter(box=>box.width>0&&box.height>0);
}

export function fitMarkerTooltip(map:L.Map,{target,tooltip}:L.TooltipEvent){
  const element=tooltip.getElement(),marker=(target as L.Marker).getElement();
  if(!element||!marker)return;
  // Leaflet also opens tooltips on tap. Touch already opens the vehicle sheet.
  if(!window.matchMedia('(any-hover: hover)').matches&&!marker.matches(':focus-visible')){
    element.style.visibility='hidden';
    return;
  }
  const container=map.getContainer();
  let frame=0;
  const place=()=>{
    frame=0;
    const latLng=tooltip.getLatLng();
    if(!latLng)return;
    const mapBox=container.getBoundingClientRect();
    const mapLeft=mapBox.left+container.clientLeft,mapTop=mapBox.top+container.clientTop;
    const bounds={
      left:Math.max(mapLeft,0)+8,top:Math.max(mapTop,0)+8,
      right:Math.min(mapLeft+container.clientWidth,document.documentElement.clientWidth)-8,
      bottom:Math.min(mapTop+container.clientHeight,document.documentElement.clientHeight)-8,
    };
    if(bounds.right<=bounds.left||bounds.bottom<=bounds.top){element.style.visibility='hidden';return;}
    element.style.visibility='';
    element.style.maxWidth=`${bounds.right-bounds.left}px`;
    element.style.maxHeight=`${bounds.bottom-bounds.top}px`;
    const width=element.offsetWidth,height=element.offsetHeight,markerBox=marker.getBoundingClientRect();
    const controls=[...mapControlBoxes(container),...Array.from(container.querySelectorAll('[data-cluster-list]'),node=>node.getBoundingClientRect())]
      .filter(box=>box.left<bounds.right&&box.right>bounds.left&&box.top<bounds.bottom&&box.bottom>bounds.top);
    const placement=capacityHoverPlacement(markerBox,bounds,{width,height},controls);
    if(!placement){element.style.visibility='hidden';return;}
    const {direction,left,top}=placement;
    const vertical=direction==='top'||direction==='bottom';
    const cardAnchorX=left+(vertical?width/2:direction==='left'?width:0);
    const cardAnchorY=top+(vertical?direction==='top'?height:0:height/2);
    const point=map.latLngToContainerPoint(latLng);
    const anchor=L.point((target as L.Marker).options.icon?.options.tooltipAnchor||[0,0]);
    tooltip.options.direction=direction;
    tooltip.options.offset=L.point(cardAnchorX-mapLeft-point.x-anchor.x,cardAnchorY-mapTop-point.y-anchor.y);
    const arrowPosition=vertical?(markerBox.left+markerBox.right)/2-left:(markerBox.top+markerBox.bottom)/2-top;
    element.style.setProperty('--capacity-tooltip-arrow',`${Math.max(8,Math.min(arrowPosition,(vertical?width:height)-8))}px`);
    // When no room remains, the selected sheet is the safe fallback.
    if(element.scrollHeight>element.clientHeight+1||[markerBox,...controls].some(box=>
      left<box.right&&left+width>box.left&&top<box.bottom&&top+height>box.top
    ))element.style.visibility='hidden';
    tooltip.update();
  };
  const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(place);};
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);
  observer?.observe(element);
  observer?.observe(container);
  const dismiss=(event:KeyboardEvent)=>{
    if(event.key!=='Escape')return;
    // Keep focus on a separated pin when dismissing its keyboard preview.
    if(event.target===marker)event.preventDefault();
    tooltip.close();
  };
  document.addEventListener('keydown',dismiss);
  map.on('move zoomend resize',schedule);
  window.addEventListener('resize',schedule);
  window.addEventListener('scroll',schedule,true);
  tooltip.once('remove',()=>{
    document.removeEventListener('keydown',dismiss);
    observer?.disconnect();
    window.cancelAnimationFrame(frame);
    map.off('move zoomend resize',schedule);
    window.removeEventListener('resize',schedule);
    window.removeEventListener('scroll',schedule,true);
  });
  place();
}
