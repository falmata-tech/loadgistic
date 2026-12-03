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

test('status and map colors have distinct meanings and readable foregrounds', () => {
  const {selection, planned, selectedLocation, selectedPreferred}=capacityMapColors;
  assert.equal(new Set([
    selection, planned, selectedLocation, selectedPreferred,
  ]).size, 4);
  for (const {color,soft,text} of Object.values(capacityStatusPresentation)) {
    assert.ok(contrast('#ffffff', color) >= 4.5, `White marker text on ${color}`);
    assert.ok(contrast(text,soft) >= 4.5, `Status text on ${soft}`);
  }
  for (const [name,color] of Object.entries(capacityMapColors)) {
    assert.ok(contrast('#ffffff',color)>=3, `${name} outline against light surfaces`);
  }
  for (const color of [selection,planned,selectedLocation,selectedPreferred]) {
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
    '--capacity-planned': capacityMapColors.planned,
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
    '.capacity-map-key i.partial-route',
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
  assert.match(css,/\.public-map-legend \.current-route::before\{border-top:3px solid var\(--capacity-planned\)/);
  assert.match(css,/\.public-map-legend \.corridor::before\{border-top:3px dotted var\(--capacity-selected-preferred\)/);
});

test('the four route appearances remain recognizable without color and the two trip numbers stay apart',async()=>{
 const {capacityRouteStyle,capacityLeafletPaint,routeBadgePoint}=await import('../src/lib/capacity-route-style.js');
 const kinds=[['current',0],['leg',0],['leg',1],['regular',0]],styles=kinds.map(args=>capacityRouteStyle(...args));
 assert.equal(new Set(styles.map(s=>s.dash.join(','))).size,4);
 assert.equal(new Set(styles.map(s=>s.color)).size,4);
 assert.deepEqual(styles.map(s=>s.number),[0,1,2,0]);
 assert.equal(capacityRouteStyle('leg',2).number,3);assert.equal(capacityRouteStyle('leg',3).number,4);
 for(const [i,s] of styles.entries()){
  assert.ok(contrast('#fffFFF',s.color)>=4.5,'number or control color reads against white');
  const normal=capacityLeafletPaint(...kinds[i]),matched=capacityLeafletPaint(...kinds[i],true);
  assert.equal(normal.color,s.color);assert.equal(matched.weight,s.width+2);
  if(s.dash.length)assert.deepEqual(normal.dashArray.split(' ').map(Number),s.dash.map(n=>n*s.width));
 }
 const road=[[0,0],[0,0],[40,0],[100,0]],reverse=[...road].reverse();
 assert.deepEqual(routeBadgePoint(road,0).map(Math.round),[28,0]);
 assert.deepEqual(routeBadgePoint(road,1).map(Math.round),[54,0]);
 assert.deepEqual(routeBadgePoint(reverse,1).map(Math.round),[46,0]);
 assert.equal(routeBadgePoint([[0,0],[0,0]],1),null);
});
