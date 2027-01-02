import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {capacityIntroduction,publicWorkspaceIntro,platformAbout,signupBenefits} from '../src/lib/platform-copy.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
const aboutMessages=()=>[platformAbout.title,platformAbout.body,platformAbout.searchDescription,platformAbout.visualAlt,...platformAbout.sections.flatMap(section=>[section.label,section.summary,section.action])];

test('the web introductions, native guest dispatch preview, and shared About story are localized',async()=>{
  const catalogs=await loadEffectiveWebCatalogs();
  const {nativeMessages}=await import('../apps/mobile/src/localization/messages.ts');
  const {gpsMessages}=await import('../src/lib/i18n/gps-messages.ts');
  const {trackingSharingMessages}=await import('../src/lib/i18n/tracking-sharing-messages.ts');
  const {businessWorkspaceMessages}=await import('../src/lib/i18n/business-workspace-messages.ts');
  const messages=[...Object.values(publicWorkspaceIntro),'Assign shipment','Tracking starts when the transporter accepts your request.',...Object.values(capacityIntroduction),...aboutMessages(),...signupBenefits.business,...signupBenefits.provider,'See how Loadgistic works','Plan freight with your transporters','Manage vehicles and share capacity'];
  for(const locale of ['am','om','so']){
    const catalog=catalogs[locale];
    for(const message of messages){assert.ok(catalog[message]?.trim()&&catalog[message]!==message,`${locale}: ${message}`);const native={...catalog,...nativeMessages[locale],...gpsMessages[locale],...trackingSharingMessages[locale],...businessWorkspaceMessages[locale]};assert.ok(native[message]?.trim()&&native[message]!==message,`native ${locale}: ${message}`);}
  }
  for(const file of ['src/app/(market)/page.tsx','apps/mobile/src/screens/capacity.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    if(file.startsWith('src/')){
      const guestNav=source.match(/!user\?<PublicWorkspaceHeader>([\s\S]*?)<\/PublicWorkspaceHeader>/)?.[1];
      assert.ok(guestNav);
      assert.match(guestNav,/href="\/\?view=private"[\s\S]*?message="Dispatch workflow"[\s\S]*?data-task-short="" aria-hidden="true"><Text message="Dispatch"/);
      assert.match(source,/capacityIntroduction\.title/);
      assert.match(source,/capacityIntroduction\.privatePreviewDescription/);
    }else{
      assert.match(source,/const guestPreview=showModeSwitch&&!session&&!account&&!business/);
      // Opening a sheet keeps the underlying header and map in the same place.
      assert.match(source,/const showIntro=guestPreview&&!\(directory\?inspectingDirectory:focusedSearch\|\|width<690&&selected\)/);
      assert.match(source,/showIntro&&<PublicWorkspaceHeader compact=\{width<690\}/);
    }
    assert.doesNotMatch(source,/capacityIntroduction\.body/);
    assert.match(source,/Discover Transporters/);assert.match(source,/Dispatch workflow/);
  }
  for(const file of ['src/components/about-audiences.tsx','apps/mobile/src/screens/about.tsx']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.match(source,/platformAbout\.sections\.map/);
    assert.doesNotMatch(source,/platformAbout\.audiences|role=.tablist/);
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
  for(const text of Object.values(capacityIntroduction))assert.doesNotMatch(text,/\b(demo|practice|examples?|sample)\b/i);
  assert.match(capacityIntroduction.title,/find freight transporters.*routes/i);
  assert.match(capacityIntroduction.webDescription,/fleets, drivers and service areas.*connect with transporters.*customers’ freight/i);
  assert.match(capacityIntroduction.privatePreviewTitle,/vehicle.*next load/i);
  assert.match(capacityIntroduction.privatePreviewDescription,/available space, routes and departure times.*sign in to dispatch.*transporters share/i);
  assert.equal(platformAbout.title,'About Loadgistic');
  assert.match(platformAbout.body,/driver.*logistics team.*work together.*choose what to share.*pickup to delivery/i);
  for(const intro of [publicWorkspaceIntro.description,publicWorkspaceIntro.mobileDescription]){
    assert.match(intro,/transporters manage.*share space.*logistics teams assign and track/i);
  }
  assert.deepEqual(platformAbout.sections.map(section=>[section.label,section.href]),[
    ['Logistics Teams','/signup?audience=BUSINESS'],['Transporters','/signup?audience=PROVIDER']
  ]);
  const [logistics,transporters]=platformAbout.sections;
  assert.match(logistics.summary,/find transporters.*space they share.*dispatch.*customer/i);
  assert.match(transporters.summary,/one vehicle or a fleet.*assign drivers.*available space.*choose which partners see your routes and location/i);
  assert.ok(platformAbout.sections.every(section=>section.action.trim()&&section.summary.length<=160));
  const copy=JSON.stringify([capacityIntroduction,publicWorkspaceIntro,platformAbout]);
  assert.doesNotMatch(copy,/paid subscription|guaranteed availability|automatic alerts|\bour fleet\b|\btransport providers?\b/i);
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
  assert.match(candidate.fullDescription,/Verified logistics teams can send customers an expiring tracking link/);
  assert.match(candidate.fullDescription,/at least three verified active vehicles, including the one carrying the load/);
  assert.equal(candidate.package,listing.package);
  assert.equal(candidate.appName,listing.appName);
  assert.ok(candidate.shortDescription.length<=80&&candidate.fullDescription.length<=4000&&candidate.releaseNotes.length<=500);
  for(const claim of [/logistics teams/i,/self-managed drivers/i,/owner-operators/i,/fleet operators/i,
    /reported locations your partners choose to share/,/agree on the work/,/status updates without location tracking/,
    /manage your fleet/i,/tracking link/i,/code separately/i,/access ends/i])assert.match(candidate.fullDescription,claim);
  for (const text of [candidate.shortDescription,candidate.fullDescription,candidate.releaseNotes]) {
    assert.doesNotMatch(text,/\b(?:practice|examples?|demo|tracking ID|enterprise shippers?)\b/i);
  }
  const customerFields=[...Object.values(capacityIntroduction),listing.releaseNotes.text,...aboutMessages(),listing.appName,listing.shortDescription,listing.fullDescription,candidate.shortDescription,candidate.fullDescription,candidate.releaseNotes,...listing.phoneScreenshots.map(row=>row.title),campaign.profileBio,...campaign.formats.flatMap(row=>[...row.headline,row.status]),...Object.values(campaign.captions).flatMap(row=>Object.values(row))];
  const internalNote=/capacity, routes and availability first|tracking after agreement\.|tracking is secondary|owner approval|release gates|FEAT-[A-Z]|source commit|implementation plan/i;
  for(const text of customerFields){assert.doesNotMatch(text,internalNote);assert.doesNotMatch(text,/example (network|truck|capacity)|open market|public capacity/i);}
  assert.match('Capacity, routes and availability first. Tracking after agreement.',internalNote);
});
