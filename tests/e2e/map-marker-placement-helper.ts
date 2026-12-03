import type {Locator} from 'playwright-core';
import {expect} from './browser-test';

// Leaflet's artwork margins describe the point where it placed the saved
// coordinate. Measure the rendered SVG tip against it in viewport pixels.
export async function expectGeographicCallout(marker:Locator,area?:Locator){
 const bounds=await marker.evaluate(element=>{
  const svg=element.querySelector<SVGSVGElement>('.map-marker-leader');
  const stem=svg?.querySelector<SVGPathElement>('.leader-stem'),tip=svg?.querySelector<SVGPathElement>('.leader-tip');
  if(!svg||!stem||!tip||!stem.getScreenCTM()||!tip.getScreenCTM())throw Error('The visible geographic marker needs a leader and tip.');
  const box=element.getBoundingClientRect(),style=getComputedStyle(element);
  const anchor={x:box.left-parseFloat(style.marginLeft),y:box.top-parseFloat(style.marginTop)};
  const pathEnd=stem.getPointAtLength(stem.getTotalLength()).matrixTransform(stem.getScreenCTM()!);
  const point=new DOMPoint(0,0).matrixTransform(tip.getScreenCTM()!);
  return {point:{x:point.x,y:point.y},error:Math.hypot(point.x-anchor.x,point.y-anchor.y),
   endError:Math.hypot(point.x-pathEnd.x,point.y-pathEnd.y),
   gap:Math.max(box.left-point.x,point.x-box.right,box.top-point.y,point.y-box.bottom),
   noninteractive:getComputedStyle(svg).pointerEvents==='none'&&getComputedStyle(tip).pointerEvents==='none',
   hiddenFromReader:svg.getAttribute('aria-hidden')==='true',
   painted:getComputedStyle(stem).stroke!=='none'&&getComputedStyle(tip).fill!=='none'};
 });
 expect(bounds.error,'arrow tip stays at Leaflet’s actual projected coordinate').toBeLessThanOrEqual(3);
 expect(bounds.endError,'leader and arrow tip agree').toBeLessThanOrEqual(1);
 expect(bounds.gap,'artwork leaves the location label area clear').toBeGreaterThanOrEqual(15);
 expect(bounds.noninteractive,'the decoration must not take taps from a route or another marker').toBe(true);
 expect(bounds.hiddenFromReader).toBe(true);expect(bounds.painted).toBe(true);
 if(area){
  const region=await area.boundingBox();expect(region).toBeTruthy();
  expect(Math.hypot(bounds.point.x-(region!.x+region!.width/2),bounds.point.y-(region!.y+region!.height/2)),
   'the reported-area center and marker still describe the same obscured position').toBeLessThanOrEqual(4);
 }
}
