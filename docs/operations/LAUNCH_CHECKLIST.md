# Loadgistic launch checklist

Record the source commit, web deploy, database migration, example generation,
Android version and tester track together. A check is complete when someone
can point to its result on that version. Start with the critical jobs below,
then repeat the checks affected by an update. Use the
[workflow verification guide](WORKFLOW_VERIFICATION.md) for testing and the
[release scope register](RELEASE_SCOPE_REGISTER.md) for owner decisions.

## Public site and search

- [ ] Open Logistics Teams, Transporters, About and the Android testing
  form as a visitor on a phone and desktop. Check headings, useful links, keyboard navigation, load
  states and copy about logistics providers and transporters. Inspect all
  four supported languages wherever the page offers them.
- [ ] Fetch the anonymous HTML with JavaScript off. Verify a useful title,
  description and visible main content, a single canonical URL, any real
  language alternates, and a working link to the next task. Check the actual
  social image and text against the current page.
- [ ] Check the public HTTPS sitemap and robots file. Sitemap entries should
  be canonical, public and return 200. Test alternate URLs and redirects.
  Check that private Dispatch selections, agreements, customer Tracking
  links and test or example profiles carry noindex and stay out of the sitemap.
  Check authorization independently of indexing directives.
- [ ] In the verified Search Console property, submit the sitemap and inspect
  Discovery and About after deploy. Record Google's indexing result separately
  from the site's technical checks. Check the selected canonical and coverage
  on a later readback. [Google Search Central](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)

## Links from email, web and messages

- [ ] On Android, install the exact candidate from Play. Confirm
  `adb -s "$LOADGISTIC_SERIAL" shell pm get-app-links com.loadgistic.app` reports the canonical host
  as verified. Fetch `/.well-known/assetlinks.json` directly over HTTPS and
  compare its certificate with **Play app signing**. Use the Play-installed
  copy for the device check so the installed signing certificate matches.
- [ ] Tap actual links from a browser, email or messaging app. Try the home
  map, transporter profile, partner invitation, customer Tracking unlock, and
  signed-in fleet and Tracking records. Exercise cold and warm starts,
  signed-out continuation, workspace switching, denied or expired records,
  Back and the web experience with Android App Links disabled. Confirm the
  app opens the intended record and only participants see protected details.
- [ ] Test mobile-browser fallback for admin, policy, download and other
  browser tasks. Keep web-only paths, security callbacks, and API paths out
  of Android's intent filters. Keep old app versions working when adding a
  new web URL to a path they already claim. Check the real link emitted by
  the UI or email, including its query or fragment.
  [Android App Links verification](https://developer.android.com/training/app-links/verify-applinks)

- [ ] Check a campaign link with a common social click ID on the public
  homepage, translated About and the transporter workspace. Confirm that
  campaign fields stay out of app navigation, previews and canonical URLs.
  Try an invitation or shipment URL separately with a spurious parameter
  and confirm the original access checks remain in force.
- [ ] With a phone location or policy prompt open, choose Privacy. The web
  notice must be readable, and Back must return to the same unanswered
  prompt. Check the deletion instructions the same way.
- [ ] Compare the five [store capture tasks](../../resources/marketing/google-play/drafts/next-release/ASSET_REVIEW.md)
  with the current app. Capture original frames from the reviewed Play
  installation. Check translated labels, route names, artwork and descriptions
  before changing either listing.

## First day for each role

- [ ] Join as a logistics provider. Finish sign-in and business verification,
  add a transporter, find their shared vehicle on Dispatch, and record a
  shipment from agreement through approved unloading. Test a customer
  Tracking link and code, accepted location terms and status-only terms.
- [ ] Join as a Multi Fleet Operator, Solo Owner Operator and Self-Managed
  Driver. Check the correct vehicle limits, authority, listing eligibility,
  driver assignment, reporting controls and how an invited driver joins.
  Publish a current report. Set one upcoming trip and confirm its remaining
  space is a reservation estimate.
- [ ] Follow the same shipment as its assigned driver. Check phone location
  consent, interruption/recovery, unloading proof, approved completion and
  notification taps. Use approved synthetic data and an exact installed app
  for native permissions, background location, camera and push.
- [ ] Use staff and admin accounts to review documents and a support case.
  Verify the operator sees the original record and the right history, while
  an unrelated user cannot access the evidence. Exercise revocation, expiry,
  retry and the correct outcome after a lost response.
- [ ] Check fresh signup, empty fleets and opt-outs. Practice data stays in
  the person's practice workspace. Marketplace examples remain marked and
  can be hidden. Inspect representative populated examples after refreshing
  them and confirm real partner links, records and location are unchanged.

## Capacity, availability and recovery

- [ ] Time public Discovery, filters, private Dispatch, fleet, Tracking and
  operator lists with realistic record counts. Record response size, query
  time and first meaningful paint on a constrained phone connection.
  Confirm each next page or incremental load keeps its order and filtering.
  Check map coverage across pages before and after zooming or narrowing.
- [ ] Exercise email-code delivery, transactional mail and test-access forms
  with the actual deployed sender. Check DB/API errors, map tile failures,
  notification delivery, backup availability and quota dashboards. Name the
  person responsible for each service and give them a way to see an issue.
- [ ] Match Play copy, screenshots, contacts, permissions and user-facing
  privacy disclosures to the actual installed app. Confirm the intended
  versions and roster on both testing tracks, and tester access and countries
  on Closed testing. Record actual availability separately from submission.
- [ ] Rehearse the scoped database and data rollback. Verify the previous
  approved web deploy, its source and the safe mobile fallback. Confirm the
  previous Play-installed app can still sign in and read its supported data
  after the web and database update.
- [ ] After approval and release, check the public hostname and both Play
  tracks, then rerun the core pilot path and its alerts. Watch sign-in,
  failed or slow requests, location receipt and support reports through the
  first cohort. A private record leak, wrong shipment or blocked primary
  workflow takes priority over copy adjustments.
