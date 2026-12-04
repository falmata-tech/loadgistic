import type {Locator} from 'playwright-core';
import {expect} from './browser-test';

export async function expectGeographicCallout(marker:Locator,area?:Locator){
 const bounds=await marker.evaluate(element=>{
  const svg=element.querySelector<SVGSVGElement>('.map-pin-tip'),triangle=svg?.querySelector('polygon');
  const transform=triangle?.getScreenCTM();
  if(!svg||!triangle||!transform||triangle.points.length!==3)throw Error('The marker must have one attached triangular tip.');
  const box=element.getBoundingClientRect(),style=getComputedStyle(element);
  const anchor={x:box.left-parseFloat(style.marginLeft),y:box.top-parseFloat(style.marginTop)};
  const points=Array.from(triangle.points,p=>p.matrixTransform(transform));
  const base={x:(points[0].x+points[2].x)/2,y:(points[0].y+points[2].y)/2},tip=points[1];
  const center={x:box.left+box.width/2,y:box.top+box.height/2};
  const ux=anchor.x-center.x,uy=anchor.y-center.y;
  const dx=tip.x-base.x,dy=tip.y-base.y;
  // A diagonal cluster pin can point through an unpainted corner of its box.
  const clear=element.classList.contains('capacity-map-cluster')
   ?Math.hypot(ux/(box.width/2),uy/(box.height/2))>1
   :anchor.x<box.left||anchor.x>box.right||anchor.y<box.top||anchor.y>box.bottom;
  return {anchor,triangleOnly:svg.children.length===1,length:Math.hypot(dx,dy),
   aligned:(ux*dx+uy*dy)/(Math.hypot(ux,uy)*Math.hypot(dx,dy)),
   attached:base.x>=box.left&&base.x<=box.right&&base.y>=box.top&&base.y<=box.bottom,
   clear,
   noninteractive:getComputedStyle(svg).pointerEvents==='none'&&getComputedStyle(triangle).pointerEvents==='none',
   hiddenFromReader:svg.getAttribute('aria-hidden')==='true',painted:getComputedStyle(triangle).fill!=='none'};
 });
 expect(bounds.triangleOnly).toBe(true);expect(bounds.attached).toBe(true);
 expect(bounds.length,'the tab must stay on the rim').toBeGreaterThan(2);
 expect(bounds.length).toBeLessThanOrEqual(16);
 expect(bounds.aligned,'tip faces the unchanged map location').toBeGreaterThan(.995);
 expect(bounds.clear).toBe(true);expect(bounds.noninteractive).toBe(true);
 expect(bounds.hiddenFromReader).toBe(true);expect(bounds.painted).toBe(true);
 if(area){
  const region=await area.boundingBox();expect(region).toBeTruthy();
  expect(Math.hypot(bounds.anchor.x-(region!.x+region!.width/2),bounds.anchor.y-(region!.y+region!.height/2)),
   'the reported-area center and marker represent the same obscured position').toBeLessThanOrEqual(4);
 }
}
