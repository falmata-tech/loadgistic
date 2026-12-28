import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const sourceRoots = [
  'src',
  'apps/mobile/src',
  'public',
  'resources/marketing/google-play',
  'supabase/templates',
];
const sourceExtensions = new Set(['.css', '.html', '.js', '.jsx', '.scss', '.svg', '.ts', '.tsx']);
const excludedDirectories = new Set(['.next', 'dist', 'node_modules']);
const brandImages = [
  'public/brand/loadgistic-icon.png',
  'public/brand/loadgistic-wordmark-on-white.png',
  'public/brand/loadgistic-wordmark-on-dark.png',
  'public/icon-192.png',
  'public/icon-512.png',
  'public/icon-maskable-512.png',
  'public/favicon-32.png',
  'public/apple-touch-icon.png',
  'apps/mobile/assets/loadgistic-icon.png',
  'apps/mobile/assets/loadgistic-wordmark-on-white.png',
  'apps/mobile/assets/android-icon-foreground.png',
  'apps/mobile/assets/android-icon-monochrome.png',
  'apps/mobile/assets/android-icon-background.png',
  'apps/mobile/assets/favicon.png',
  'apps/mobile/assets/push-notification.png',
  'apps/mobile/assets/tracking-notification.png',
];

function collectSourceFiles(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const filePath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      return excludedDirectories.has(entry.name) ? [] : collectSourceFiles(filePath);
    }
    return sourceExtensions.has(path.extname(entry.name).toLowerCase()) ? [filePath] : [];
  });
}

function hasLegacyGreenHue(red, green, blue) {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  if (chroma === 0 || max <= 0.18 || chroma / max <= 0.01) return false;

  let hue;
  if (max === r) hue = ((g - b) / chroma) % 6;
  else if (max === g) hue = (b - r) / chroma + 2;
  else hue = (r - g) / chroma + 4;
  hue = (hue * 60 + 360) % 360;
  return hue >= 75 && (hue <= 175 || hue <= 196 && chroma / max >= 0.15);
}

function findLegacyColors(source) {
  const colors = [];
  for (const match of source.matchAll(/#([\da-f]{3,8})\b/gi)) {
    let hex = match[1];
    if (hex.length === 3) hex = [...hex].map(char => char + char).join('');
    if (hex.length === 4) hex = [...hex.slice(0, 3)].map(char => char + char).join('');
    if (hex.length !== 6 && hex.length !== 8) continue;
    const channels = [0, 2, 4].map(index => Number.parseInt(hex.slice(index, index + 2), 16));
    if (hasLegacyGreenHue(...channels)) colors.push(match[0]);
  }
  for (const match of source.matchAll(/rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)/gi)) {
    const channels = match.slice(1, 4).map(Number);
    if (hasLegacyGreenHue(...channels)) colors.push(match[0]);
  }
  for (const match of source.matchAll(/hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*[\d.]+%\s*[, ]\s*[\d.]+%(?:\s*[,/]\s*[\d.]+%?)?\s*\)/gi)) {
    const hue = Number(match[1]) % 360;
    if (hue >= 75 && hue <= 196) colors.push(match[0]);
  }
  const colorProperties = /(?:^|[;{,])\s*(?:color|background(?:-color|Color)?|border(?:-[\w-]+|Color)?)\s*:\s*([^;},]+)/gi;
  const legacyNamedColor = /\b(?:lime|green|teal|olive|chartreuse|springgreen|mediumspringgreen|lightgreen|yellowgreen|seagreen|mediumseagreen|darkgreen|forestgreen|limegreen|turquoise|aquamarine|cadetblue)\b/i;
  for (const match of source.matchAll(colorProperties)) {
    if (legacyNamedColor.test(match[1])) colors.push(match[1].trim());
  }
  for (const match of source.matchAll(/(?:fill|stroke)\s*=\s*["']([^"']+)["']/gi)) {
    if (legacyNamedColor.test(match[1])) colors.push(match[0]);
  }
  return colors;
}

test('production UI source uses the approved palette without legacy green or teal', () => {
  const findings = sourceRoots.flatMap(root => collectSourceFiles(root)).flatMap(filePath =>
    findLegacyColors(readFileSync(filePath, 'utf8'))
      .map(color => `${filePath}: ${color}`),
  );
  assert.deepEqual(findings, [], `Replace old green/teal UI colors with the approved palette:\n${findings.join('\n')}`);
});

test('served brand marks and app icons contain no legacy green or teal pixels', async () => {
  const findings = [];
  for (const filePath of brandImages) {
    const { data, info } = await sharp(filePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let index = 0; index < data.length; index += info.channels) {
      if (data[index + 3] < 96) continue;
      if (hasLegacyGreenHue(data[index], data[index + 1], data[index + 2])) {
        findings.push(filePath);
        break;
      }
    }
  }
  assert.deepEqual(findings, [], `Rebuild legacy-tinted brand assets from the approved navy/cobalt identity:\n${findings.join('\n')}`);
});

test('web and installed mobile point to the same approved icon, without old Expo templates',()=>{
  const expo=JSON.parse(readFileSync('apps/mobile/app.json','utf8')).expo;
  assert.equal(expo.icon,'./assets/loadgistic-icon.png');
  assert.equal(expo.web.favicon,'./assets/favicon.png');
  assert.equal(expo.android.adaptiveIcon.foregroundImage,'./assets/android-icon-foreground.png');
  assert.deepEqual(readFileSync('public/icon-512.png'),readFileSync('apps/mobile/assets/loadgistic-icon.png'));
  for(const path of ['apps/mobile/assets/icon.png','apps/mobile/assets/splash-icon.png','apps/mobile/assets/loadgistic-wordmark.png','apps/mobile/assets/loadgistic-wordmark-on-dark.png','public/brand/loadgistic-wordmark.png','public/brand/loadgistic-wordmark-blue.png'])assert.equal(existsSync(path),false,`${path} is an unused or duplicate brand asset`);
});

test('blue icon strokes stay legible against both navy gradient stops',()=>{
  const source=readFileSync('public/icon.svg','utf8');
  const tileColors=[...source.matchAll(/stop-color="(#[\da-f]{6})"/gi)].map(match=>match[1]);
  const letterColors=[...source.matchAll(/<path\b[^>]*fill="(#[\da-f]{6})"/gi)].map(match=>match[1]);
  assert.ok(tileColors.length>=2&&letterColors.length>=3,'Expected a navy tile and three blue strokes');
  function luminance(hex){
    const [red,green,blue]=hex.slice(1).match(/../g).map(channel=>Number.parseInt(channel,16)/255).map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4);
    return 0.2126*red+0.7152*green+0.0722*blue;
  }
  for(const tile of tileColors)for(const letter of letterColors){
    const [lighter,darker]=[luminance(tile),luminance(letter)].sort((a,b)=>b-a);
    assert.ok((lighter+0.05)/(darker+0.05)>=4.5,`${letter} loses contrast against ${tile}`);
  }
});

test('Play preserves the app icon and uses the branded transport-network illustration',()=>{
  const icon=readFileSync('public/icon.svg','utf8');
  const artwork=readFileSync('resources/marketing/google-play/feature-graphic.svg','utf8');
  const listing=JSON.parse(readFileSync('resources/marketing/google-play/listing-en-US.json','utf8'));
  assert.equal(listing.icon.source,'public/icon.svg');
  assert.ok(icon.includes('fill="#6BA5FF"'));
  assert.match(artwork,/data:image\/png;base64,/);
  assert.match(artwork,/Manage your fleet/);
  assert.match(artwork,/Shared vehicle capacity/);
  assert.match(artwork,/#155DFC/);
  assert.equal(listing.featureGraphic.aiAssistedCreation,true);
  assert.equal(listing.featureGraphic.source,'resources/marketing/google-play/feature-graphic.svg');
  assert.match(listing.featureGraphic.provenance,/not an app screenshot/);
});

test('route strokes use the established web palette',async()=>{
 const {capacityRouteStyle}=await import('../src/lib/capacity-route-style.js');
 const css=readFileSync('src/app/globals.css','utf8');
 const token=name=>new RegExp('--'+name+':\\s*(#[0-9a-f]{6})','i').exec(css)?.[1];
 assert.equal(capacityRouteStyle('current').color,token('blue'));
 assert.equal(capacityRouteStyle('leg',0).color,token('capacity-empty-text'));
 // There is one planned trip. Repeated route and area preferences have
 // distinct swatches and line patterns, including in grayscale.
 assert.deepEqual(capacityRouteStyle('leg',1),capacityRouteStyle('leg',0));
 assert.equal(capacityRouteStyle('area',1).color,token('capacity-partial'));
 assert.equal(capacityRouteStyle('regular').color,token('capacity-selected-preferred'));
 for(const kind of ['regular','area']){
  const styles=[0,1,2].map(index=>capacityRouteStyle(kind,index));
  assert.equal(new Set(styles.map(s=>s.color)).size,3);
  assert.equal(new Set(styles.map(s=>s.dash.join(','))).size,3);
 }
});
