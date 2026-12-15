import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {capacityIntroduction,platformAbout,signupBenefits} from '../src/lib/platform-copy.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
const audienceMessages=()=>platformAbout.audiences.flatMap(audience=>[audience.label,audience.heading,audience.summary,audience.action,...audience.facts.flat(),audience.details,audience.requirements]);
const aboutMessages=()=>[platformAbout.title,platformAbout.body,platformAbout.kicker,platformAbout.visualAlt,...platformAbout.flow,platformAbout.detailsTitle,platformAbout.requirementsTitle,platformAbout.transporterChoiceLabel,...platformAbout.sections.map(section=>section.label),...audienceMessages()];

test('the web introductions, native guest dispatch preview, and shared About story are localized',async()=>{
  const catalogs=await loadEffectiveWebCatalogs();
  const {nativeMessages}=await import('../apps/mobile/src/localization/messages.ts');
  const {gpsMessages}=await import('../src/lib/i18n/gps-messages.ts');
  const {trackingSharingMessages}=await import('../src/lib/i18n/tracking-sharing-messages.ts');
  const {businessWorkspaceMessages}=await import('../src/lib/i18n/business-workspace-messages.ts');
  const messages=[...Object.values(capacityIntroduction),...aboutMessages(),...signupBenefits.business,...signupBenefits.provider,'See how Loadgistic works','Plan freight with your transporters','Manage vehicles and share capacity'];
  for(const locale of ['am','om','so']){
    const catalog=catalogs[locale];
    for(const message of messages){assert.ok(catalog[message]?.trim()&&catalog[message]!==message,`${locale}: ${message}`);const native={...catalog,...nativeMessages[locale],...gpsMessages[locale],...trackingSharingMessages[locale],...businessWorkspaceMessages[locale]};assert.ok(native[message]?.trim()&&native[message]!==message,`native ${locale}: ${message}`);}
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
    assert.match(source,/platformAbout\.sections\.map/);
    assert.match(source,/platformAbout\.audiences\.slice\(1\)\.map/);
  }
});

test('signup benefits match the actual two account jobs across web and native',()=>{
  assert.equal(signupBenefits.business.length,3);
  assert.equal(signupBenefits.provider.length,3);
  assert.match(signupBenefits.business.join(' '),/space and routes your transporters share.*shipments you agree.*pickup to delivery.*connect with transporters/i);
  assert.match(signupBenefits.provider.join(' '),/one vehicle.*permission to operate.*available space.*manage your fleet or work independently.*choose who sees/i);
  for(const file of ['src/app/signup/page.tsx','apps/mobile/src/screens/account.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.match(source,/signupBenefits/);
    assert.match(source,/See how Loadgistic works/);
  }
});

test('the public network tabs explain discovery and dispatch and About explains each audience’s work',()=>{
  assert.match(capacityIntroduction.title,/find transporters.*freight/i);
  assert.match(capacityIntroduction.webDescription,/compare multi fleet operators, single owner operators and self-managed drivers.*connect to see.*they share with you/i);
  assert.match(capacityIntroduction.privatePreviewTitle,/space.*next load/i);
  assert.match(capacityIntroduction.privatePreviewDescription,/example map.*reported locations.*sign in.*your own dispatch network/i);
  assert.match(platformAbout.body,/transport partners.*available space privately.*agreed shipments.*delivery/i);
  assert.deepEqual(platformAbout.sections.map(section=>section.label),['Logistics providers','Transporters']);
  assert.deepEqual(platformAbout.audiences.slice(1).map(audience=>audience.label),['Self-Managed Driver','Single Owner Operator','Multi Fleet Operator']);
  // Benefits stay skimmable; operational conditions belong in their focused details.
  for(const audience of platformAbout.audiences){
    assert.equal(audience.facts.length,4);
    assert.equal(audience.factIcons.length,audience.facts.length);
    assert.ok(audience.summary.trim()&&audience.details.trim()&&audience.requirements.trim());
    for(const [heading,body] of audience.facts)assert.ok(heading.trim()&&body.trim());
  }
  assert.equal(platformAbout.flow.length,3);
  const [shipping,individual,owner,fleet]=platformAbout.audiences;
  const benefits=audience=>audience.facts.flat().join(' ');
  assert.match(shipping.summary,/brokers, forwarders and third-party logistics teams.*customer loads.*partners choose to share/i);
  assert.match(individual.summary,/truck or van you drive with permission.*businesses you choose/i);
  assert.match(owner.summary,/where you operate.*logistics providers.*available space/i);
  assert.match(fleet.heading,/trucks and vans/i);
  assert.match(fleet.summary,/assign drivers.*which vehicles each partner can see/i);
  assert.match(benefits(shipping),/preferred routes or areas.*reviewed documents.*shipment ratings.*invite.*already know/i);
  assert.match(benefits(shipping),/available space.*current routes.*space estimates.*one upcoming trip.*reported locations.*when each update/i);
  assert.match(benefits(shipping),/connected transporters.*authorized teammates.*start Tracking.*shipment you agree/i);
  assert.match(benefits(shipping),/fresh loading and unloading evidence.*expiring Tracking link and code.*private transport network/i);
  assert.match(shipping.details,/estimate.*confirm availability.*directly.*status updates alone or agreed location sharing.*owner confirms unloading.*Support/i);
  assert.match(shipping.requirements,/current owner.*National ID.*business licence.*business location proof.*approved/i);
  assert.match(benefits(individual),/preferred route or area.*selected partners.*customer exclusively or several partners.*withdraw access/i);
  assert.match(benefits(individual),/current route.*fresh cargo-space photo.*one future planned route.*space estimate/i);
  assert.match(benefits(individual),/Tracking.*fresh loading and unloading evidence.*Support/i);
  assert.match(individual.details,/Discovery.*preferred coverage.*not your private capacity or current location.*phone location.*help connecting compatible GPS.*precision.*Estimated space for a future trip does not mean cargo has been loaded/i);
  assert.match(individual.requirements,/own or have permission.*National ID, business licence and location reviews.*encouraged, not required.*additional vehicle.*verified proof of ownership or permission/i);
  assert.match(benefits(fleet),/list and map views.*filter vehicles.*assigned driver and location source/i);
  assert.match(benefits(fleet),/Assign drivers.*capacity and Tracking permissions/i);
  assert.match(benefits(fleet),/each vehicle.*exclusive access.*withdraw sharing/i);
  assert.match(benefits(fleet),/drivers and shipment owners.*fresh handover evidence.*owner.*unloading confirmation/i);
  assert.match(fleet.details,/preferred routes for the fleet.*individual vehicles.*preferred route or area.*current space separate from the space estimate for one future trip.*phone location or assisted compatible GPS.*precision.*Support/i);
  assert.match(fleet.requirements,/Each vehicle needs verified proof.*before it can appear.*or be shared.*National ID, business licence and location reviews are optional/i);
  for(const entry of platformAbout.audiences.slice(1))assert.equal(entry.href,'/signup?audience=PROVIDER');
  const copy=JSON.stringify([capacityIntroduction,platformAbout]);
  assert.doesNotMatch(copy,/paid subscription|guaranteed availability|automatic alerts|\bour fleet\b/i);
});

test('customer-facing app and campaign copy excludes implementation and priority notes',()=>{
  const listing=JSON.parse(readFileSync(new URL('../resources/marketing/google-play/listing-en-US.json',import.meta.url),'utf8'));
  const candidate=JSON.parse(readFileSync(new URL('../resources/marketing/google-play/drafts/next-release/listing-en-US.copy.json',import.meta.url),'utf8'));
  const campaign=JSON.parse(readFileSync(new URL('../resources/marketing/prelaunch/campaign.json',import.meta.url),'utf8'));
  assert.match(campaign.coreMessage,/Plan freight with your transporters/);
  assert.match(listing.shortDescription,/Discover transporters, share vehicle capacity and coordinate freight dispatch/);
  assert.ok(listing.shortDescription.length<=80);
  for(const claim of [/keep your customers informed/,/Licensed freight brokers and enterprise shippers/,/Fleet operators can organize vehicles, assign drivers/,/Capacity percentages are estimates/,/without location tracking/,/tracking ID and code/])assert.match(listing.fullDescription,claim);
  assert.ok(listing.fullDescription.length<=4000);
  assert.doesNotMatch(listing.fullDescription,/Open Market/i);
  assert.equal(candidate.package,listing.package);
  assert.equal(candidate.appName,listing.appName);
  assert.ok(candidate.shortDescription.length<=80&&candidate.fullDescription.length<=4000&&candidate.releaseNotes.length<=500);
  assert.match(candidate.fullDescription,/LOGISTICS PROVIDERS.*SELF-MANAGED DRIVERS AND OWNER-OPERATORS.*FLEET OPERATORS.*TRACK AGREED SHIPMENTS/s);
  assert.match(candidate.fullDescription,/space, routes and reported locations they choose to share.*agree on the work directly.*status updates alone or agree to share location/s);
  const customerFields=[...Object.values(capacityIntroduction),listing.releaseNotes.text,...aboutMessages(),listing.appName,listing.shortDescription,listing.fullDescription,candidate.shortDescription,candidate.fullDescription,candidate.releaseNotes,...listing.phoneScreenshots.map(row=>row.title),campaign.profileBio,...campaign.formats.flatMap(row=>[...row.headline,row.status]),...Object.values(campaign.captions).flatMap(row=>Object.values(row))];
  const internalNote=/capacity, routes and availability first|tracking after agreement\.|tracking is secondary|owner approval|release gates|FEAT-[A-Z]|source commit|implementation plan/i;
  for(const text of customerFields){assert.doesNotMatch(text,internalNote);assert.doesNotMatch(text,/example (network|truck|capacity)|open market|public capacity/i);}
  assert.match('Capacity, routes and availability first. Tracking after agreement.',internalNote);
});
