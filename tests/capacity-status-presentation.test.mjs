import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { capacityMapColors,capacityStatusPresentation } from '../src/lib/capacity-status-presentation.js';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
const mobileTokens = readFileSync(new URL('../apps/mobile/src/theme/capacity-status-presentation.ts', import.meta.url), 'utf8');
const mobileMap = readFileSync(new URL('../apps/mobile/src/components/CapacityMap.tsx', import.meta.url), 'utf8');

function contrast(foreground, background) {
  const luminance = color => {
    const channels = color.match(/[\da-f]{2}/gi).map(channel => Number.parseInt(channel, 16) / 255)
      .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('driver and fleet map keys use the same availability palette and route marks as Dispatch',()=>{
 const editor=readFileSync(new URL('../src/components/capacity-location-map-leaflet.tsx',import.meta.url),'utf8');
 assert.ok(editor.includes('availability.toLowerCase()}-status'));
 assert.match(editor,/public-map-legend .*legendPalette/);
 assert.match(editor,/<CapacityRouteKey kind="current"/);
 assert.doesNotMatch(css,/\.capacity-map-key\b/);
});

test('status and map colors have distinct meanings and readable foregrounds', () => {
  const {selection, current, planned, selectedLocation, selectedPreferred}=capacityMapColors;
  assert.equal(new Set([
    selection, current, planned, selectedLocation, selectedPreferred,
  ]).size, 5);
  for (const {color,soft,text} of Object.values(capacityStatusPresentation)) {
    assert.ok(contrast('#ffffff', color) >= 4.5, `White marker text on ${color}`);
    assert.ok(contrast(text,soft) >= 4.5, `Status text on ${soft}`);
  }
  for (const [name,color] of Object.entries(capacityMapColors)) {
    assert.ok(contrast('#ffffff',color)>=3, `${name} outline against light surfaces`);
  }
  for (const color of [selection,current,planned,selectedLocation,selectedPreferred]) {
    assert.ok(contrast('#e5e5e5',color)>=3, `Selected outline ${color} against a typical light map tile`);
  }
  assert.match(mobileTokens,/export \{capacityMapColors,capacityStatusPresentation,capacityMarkerLabel,capacityClusterLabel\} from .*capacity-status-presentation\.js/);
});

test('web maps, filters, cards and map keys use the shared theme colors', () => {
  for (const [token, value] of Object.entries({
    '--capacity-empty': capacityStatusPresentation.EMPTY.color,
    '--capacity-empty-soft': capacityStatusPresentation.EMPTY.soft,
    '--capacity-empty-text': capacityStatusPresentation.EMPTY.text,
    '--capacity-location': capacityMapColors.location,
    '--capacity-preferred': capacityMapColors.preferred,
    '--capacity-selection': capacityMapColors.selection,
    '--capacity-current': capacityMapColors.current,
    '--capacity-selected-location': capacityMapColors.selectedLocation,
    '--capacity-selected-preferred': capacityMapColors.selectedPreferred,
    '--capacity-full': capacityStatusPresentation.FULL.color,
    '--capacity-full-soft': capacityStatusPresentation.FULL.soft,
    '--capacity-full-text': capacityStatusPresentation.FULL.text,
    '--capacity-partial': capacityStatusPresentation.PARTIAL.color,
    '--capacity-partial-soft': capacityStatusPresentation.PARTIAL.soft,
    '--capacity-partial-text': capacityStatusPresentation.PARTIAL.text,
  })) assert.match(css, new RegExp(`${token}:\\s*${value.replace('#', '\\#')};`));

  for (const selector of [
    '.public-map-legend .partial-status::before',
    '.capacity-truck-map-marker.vehicle-image-marker.partial::after',
    '.capacity-truck-map-marker.vehicle-image-marker.partial .vehicle-marker-image',
    '.capacity-map-cluster.partial',
    '.capacity-choice-symbol.partial',
    '.capacity-marker-tooltip.partial',
    '.capacity-signal-inspector article.partial',
  ]) assert.match(css, new RegExp(`${selector.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\{[^}]*var\\(--capacity-partial`));
});

test('selection preserves availability and all on-duty markers keep one vehicle shape',()=>{
  const selected=css.match(/vehicle-image-marker\.selected:is\(\.empty,\.partial,\.full\) \.vehicle-marker-image\{([^}]+)\}/)?.[1]||'';
  assert.match(selected,/outline:2px solid var\(--capacity-selection\)/);
  assert.doesNotMatch(selected,/background/);
  assert.match(css,/\.vehicle-image-marker \.vehicle-marker-image\{[^}]*border-radius:50%/);
  assert.doesNotMatch(css,/\.vehicle-image-marker\.(?:empty|partial) \.vehicle-marker-image\{[^}]*border-radius/);
  assert.doesNotMatch(mobileMap,/borderRadius:status===/);
  assert.match(css,/\.public-map-legend \.privacy::before\{border:1px solid var\(--capacity-selected-location\)/);
});

test('current, planned, preferred route and area remain recognizable without color or numbering',async()=>{
 const {capacityRouteStyle,capacityLeafletPaint}=await import('../src/lib/capacity-route-style.js');
 const kinds=[['current',0],['leg',0],['area',0],['regular',0]],styles=kinds.map(args=>capacityRouteStyle(...args));
 assert.equal(styles[0].color,capacityMapColors.current);
 assert.equal(styles[1].color,capacityMapColors.planned);
 assert.equal(styles[3].color,capacityMapColors.selectedPreferred);
 assert.equal(new Set(styles.map(s=>s.dash.join(','))).size,4);
 assert.equal(new Set(styles.map(s=>s.color)).size,4);
 assert.ok(styles.every(style=>!('number' in style)));
 assert.deepEqual(capacityRouteStyle('leg',2),capacityRouteStyle('leg'));
 for(const [i,s] of styles.entries()){
  assert.ok(contrast('#fffFFF',s.color)>=4.5,'route or control color reads against white');
  const normal=capacityLeafletPaint(...kinds[i]),matched=capacityLeafletPaint(...kinds[i],true);
  assert.equal(normal.color,s.color);assert.equal(matched.weight,s.width+2);
  if(s.dash.length)assert.deepEqual(normal.dashArray.split(' ').map(Number),s.dash.map(n=>n*s.width));
 }
});

test('preferred routes use substantial, more frequent strokes than the planned trip at both weights',async()=>{
 const {capacityLeafletPaint}=await import('../src/lib/capacity-route-style.js');
 const averagePeriod=parts=>2*parts.reduce((sum,value)=>sum+value,0)/parts.length;
 for(const selected of [false,true]){
  const plan=capacityLeafletPaint('leg',0,selected);
  for(const index of [0,1,2]){
   const preference=capacityLeafletPaint('regular',index,selected);
   assert.ok(preference.weight>plan.weight);
   const parts=preference.dashArray.split(' ').map(Number);
   assert.ok(parts.every(px=>px>preference.weight),'rounded dashes stay distinct without turning into dots');
   assert.ok(averagePeriod(parts)<averagePeriod(plan.dashArray.split(' ').map(Number)));
  }
 }
});

test('area, route and sibling coverage have distinct palette inks and dash patterns',async()=>{
 const {capacityRouteStyle}=await import('../src/lib/capacity-route-style.js');
 const styles=[capacityRouteStyle('current'),capacityRouteStyle('leg'),...['regular','area'].flatMap(kind=>[0,1,2].map(index=>capacityRouteStyle(kind,index)))];
 assert.equal(new Set(styles.map(s=>s.color)).size,styles.length);
 assert.equal(new Set(styles.map(s=>s.dash.join(','))).size,styles.length);
 for(const style of styles)assert.ok(contrast('#ffffff',style.color)>=4.5);
});
