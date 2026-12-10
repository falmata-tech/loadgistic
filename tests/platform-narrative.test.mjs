import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {capacityIntroduction,platformAbout,signupBenefits} from '../src/lib/platform-copy.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
const audienceMessages=()=>platformAbout.audiences.flatMap(audience=>[audience.label,audience.heading,audience.action,...audience.facts.flat()]);

test('the web introductions, native guest dispatch preview, and shared About story are localized',async()=>{
  const catalogs=await loadEffectiveWebCatalogs();
  const {nativeMessages}=await import('../apps/mobile/src/localization/messages.ts');
  const messages=[...Object.values(capacityIntroduction),platformAbout.title,platformAbout.body,...audienceMessages(),...signupBenefits.business,...signupBenefits.provider,'See how Loadgistic works','Plan freight with your transporters','Manage vehicles and share capacity','Work with your transporters','See the capacity your transporters share and follow shipments with your team.'];
  for(const locale of ['am','om','so']){
    const catalog=catalogs[locale];
    for(const message of messages){assert.ok(catalog[message]?.trim()&&catalog[message]!==message,`${locale}: ${message}`);const native={...catalog,...nativeMessages[locale]};assert.ok(native[message]?.trim()&&native[message]!==message,`native ${locale}: ${message}`);}
  }
  for(const file of ['src/app/(market)/page.tsx','apps/mobile/src/screens/capacity.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    if(file.startsWith('src/')){
      assert.match(source,/capacityIntroduction\.title/);
      assert.match(source,/capacityIntroduction\.privatePreviewDescription/);
    }else{
      assert.doesNotMatch(source,/capacityIntroduction\.(title|webDescription)/);
      assert.match(source,/guestPreview&&!filtersOpen&&<View[^>]*>\s*<Text[^>]*>\{t\(capacityIntroduction\.privatePreviewTitle\)\}<\/Text>\s*<Text[^>]*>\{t\(capacityIntroduction\.privatePreviewDescription\)\}/);
    }
    assert.doesNotMatch(source,/capacityIntroduction\.body/);
    assert.match(source,/Discover Transporters/);assert.match(source,/Dispatch Vehicles/);
  }
  for(const file of ['src/components/about-audiences.tsx','apps/mobile/src/screens/about.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.match(source,/platformAbout\.audiences\.map/);
  }
});

test('signup benefits match the actual two account jobs across web and native',()=>{
  assert.equal(signupBenefits.business.length,3);
  assert.equal(signupBenefits.provider.length,3);
  assert.match(signupBenefits.business.join(' '),/your transporters share.*your dispatch network.*agreed shipments.*connect with transporters/i);
  assert.match(signupBenefits.provider.join(' '),/one vehicle.*permission to operate.*available space.*phone location.*GPS/i);
  for(const file of ['src/app/signup/page.tsx','apps/mobile/src/screens/account.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.match(source,/signupBenefits/);
    assert.match(source,/See how Loadgistic works/);
  }
});

test('the public network tabs explain discovery and dispatch and About explains each audience’s work',()=>{
  assert.equal(capacityIntroduction.title,'Discover transporters and their vehicles. Build your private dispatch network.');
  assert.equal(capacityIntroduction.webDescription,'Explore fleet operators, independent drivers and owner-operators—their vehicles, service areas and reviewed documents. Connect to see the capacity, availability, routes and locations they share with you—so you can choose the right vehicle for each load and keep your customers moving.');
  assert.equal(capacityIntroduction.privatePreviewTitle,'Dispatch the right vehicle for your customers');
  assert.equal(capacityIntroduction.privatePreviewDescription,'See what your private dispatch network could look like. Explore vehicle space, routes and reported locations on this example map, then sign in to connect your transporters and build yours.');
  assert.match(platformAbout.body,/transport partners, vehicle updates and agreed shipment tracking.*Businesses.*drivers and fleet operators.*control/);
  assert.deepEqual(platformAbout.audiences.map(audience=>audience.id),['shipping','individual','company']);
  assert.deepEqual(platformAbout.audiences.map(audience=>audience.facts.length),[5,5,6]);
  const [shipping,individual,fleet]=platformAbout.audiences.map(audience=>audience.facts.flat().join(' '));
  assert.match(shipping,/public profiles, vehicles and preferred routes or areas.*reviewed documents.*shipment ratings.*invite the transporters/);
  assert.match(shipping,/current approved owner ID, business licence and location proof.*authorized teammates.*exclusive access.*withdraw sharing/);
  assert.match(shipping,/current available space.*estimated reserved space.*one upcoming planned route.*confirm the details with your transporter/);
  assert.match(shipping,/status updates alone or location and status updates.*fresh photo evidence.*owner approves unloading/);
  assert.match(shipping,/expiring tracking link and code.*private network.*authorized teammates.*Support/);
  assert.match(individual,/own vehicle or operate with permission.*preferred routes or area.*verification is optional/);
  assert.match(individual,/customer exclusively.*several partners.*withdraw access/);
  assert.match(individual,/current route.*fresh cargo-space photo.*one future planned route.*reserved space does not mean loaded cargo/);
  assert.match(individual,/phone location.*compatible GPS tracker.*precision.*discovery.*not your private dispatch signals/);
  assert.match(individual,/fresh loading and unloading photos.*owner confirms unloading.*Support/);
  assert.match(fleet,/list or on a map.*Assign drivers.*capacity and Tracking permissions/);
  assert.match(fleet,/preferred routes or areas.*Individual vehicles.*own coverage.*without exposing live capacity or locations/);
  assert.match(fleet,/selected vehicles.*exclusive.*withdraw sharing/);
  assert.match(fleet,/current space and one future reserved-space estimate.*phone location.*compatible GPS.*precision/);
  assert.match(fleet,/assigned drivers and shipment owners.*fresh handover proof.*Support/);
  assert.match(fleet,/National ID, business licence and location reviews are optional.*additional vehicles.*required ownership or eligible operating-authority review/);
  for(const entry of platformAbout.audiences.slice(1))assert.equal(entry.href,'/signup?audience=PROVIDER');
  const copy=JSON.stringify([capacityIntroduction,platformAbout]);
  assert.doesNotMatch(copy,/paid subscription|guaranteed availability|automatic alerts|\bour fleet\b/i);
});

test('customer-facing app and campaign copy excludes implementation and priority notes',()=>{
  const listing=JSON.parse(readFileSync(new URL('../resources/marketing/google-play/listing-en-US.json',import.meta.url),'utf8'));
  const campaign=JSON.parse(readFileSync(new URL('../resources/marketing/prelaunch/campaign.json',import.meta.url),'utf8'));
  assert.match(campaign.coreMessage,/Plan freight with your transporters/);
  assert.match(listing.shortDescription,/Discover transporters, share vehicle capacity and coordinate freight dispatch/);
  assert.ok(listing.shortDescription.length<=80);
  for(const claim of [/keep your customers informed/,/Licensed freight brokers and enterprise shippers/,/Fleet operators can organize vehicles, assign drivers/,/Capacity percentages are estimates/,/without location tracking/,/tracking ID and code/])assert.match(listing.fullDescription,claim);
  assert.ok(listing.fullDescription.length<=4000);
  assert.doesNotMatch(listing.fullDescription,/Open Market/i);
  const customerFields=[...Object.values(capacityIntroduction),listing.releaseNotes.text,platformAbout.title,platformAbout.body,...audienceMessages(),listing.appName,listing.shortDescription,listing.fullDescription,...listing.phoneScreenshots.map(row=>row.title),campaign.profileBio,...campaign.formats.flatMap(row=>[...row.headline,row.status]),...Object.values(campaign.captions).flatMap(row=>Object.values(row))];
  const internalNote=/capacity, routes and availability first|tracking after agreement\.|tracking is secondary|owner approval|release gates|FEAT-[A-Z]|source commit|implementation plan/i;
  for(const text of customerFields){assert.doesNotMatch(text,internalNote);assert.doesNotMatch(text,/example (network|truck|capacity)|open market|public capacity/i);}
  assert.match('Capacity, routes and availability first. Tracking after agreement.',internalNote);
});
