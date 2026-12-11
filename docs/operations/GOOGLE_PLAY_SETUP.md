# Loadgistic Google Play setup

## December 10 — Internal 17 verified; corrective release in preparation

Internal testing has **1.4.1/code 17**, installed from Google Play with its
expected signing certificate and exact approved JavaScript payload. The private
reviewer's notification was delivered, appeared in Android's tray and opened
the app. Closed Alpha remains on **1.4.0/code 16** with its existing tester list
and Ethiopia/United States targeting.

The installed returning-phone check exposed a registration-history defect.
Prepare **1.4.2/code 18** together with migration 345 and the explicit phone
reconnect action. Preserve the existing installation for the upgrade check.
The new source, database change and signed artifact require their own exact
release review; the code 17 approval does not cover them. See the active
[release scope](RELEASE_SCOPE_REGISTER.md). No code 18 upload is claimed yet.

## December 10 — shared listing update

The owner-authorized feature graphic, descriptions and corrected screenshots
are published in Play Console. No Android build/track/tester/country change
was made. See the [exact listing record](PLAY_LISTING_REVIEW_20261210.md) and
[canonical asset/copy inventory](../../resources/marketing/google-play/listing-en-US.json).
Google approval/publication is confirmed in Console; tester-facing propagation
remains unconfirmed. The track versions above supersede this listing update's
earlier code 16 state.

## December 9, 2026 release state

Code 16 (1.4.0) is active on Internal testing and was installed from Play with
the reviewed signing identity and executable bytes. The same already accepted
bundle was submitted to Closed Alpha as release 5, with the existing 12-person
allowlist and Ethiopia/United States targeting unchanged. The last console
readback on December 9 showed code 16 **available to selected Closed testers**,
with Ethiopia and the United States targeted and only the Loadgistic 12-person
list selected. Play-installed guest map, filter and Tracking entry checks passed.
The saved reviewer session restored on the installed build, Android granted
background location and notifications, and the driver's Phone location
controls, notification inbox and fresh camera entry opened. Background GPS
delivery, push delivery and submitted proof acceptance remain open.
The signed bundle and track receipt are under the protected
`.local/release-prep-20261206/mobile/release16/4e5801b42cd2/signing16/`
operator directory. Do not rebuild or reupload the same artifact to resolve
Google's review queue.

## Internal and Closed release workflow

Use the approved 12-person roster for both allowlists. Keep those testers
actively enrolled in Closed Alpha through the continuous testing window when
Play Console requires it. An account that opts into Internal can receive only
Internal releases until it opts out and rejoins Closed. To get faster feedback
during that window, use separately authorized Google accounts for Internal or
wait to have the same accounts opt into Internal. The country commitments for
Closed are Ethiopia and the United States. Record the enrolled count separately
from the number of addresses on the allowlist.

Qualify the locally built signed bundle once. Bind the manual upload approval
to the commit, version code, hash, track selections and screenshot changes.
Submit the approved bundle to Internal for quick feedback and reuse the same
version from Play's bundle library for Closed Alpha after the agreed checks.
Record the visible release state and verify install or update with an eligible
account for each track. Keep the Internal opt-in link in the protected tester
handoff. The web navigation links only to the Closed opt-in page. The Install
page also has the [canonical store listing](https://play.google.com/store/apps/details?id=com.loadgistic.app)
for testers who already joined. Use the canonical listing URL for a direct badge
once Play exposes the listing to its intended audience. Remove account, locale,
or session parameters copied from a specific browser for the default link.

### Screenshot check for every mobile release

1. Before building, open each actual selected Console asset at full original
   size. Cropped thumbnails and an old local proposed manifest are not enough
   to establish parity. Before the first upload, check dimensions, size, format,
   channels and alpha for every image. Opaque RGBA captures need a pixel-identical
   RGB export for Play; preserve the raw capture and both hashes. Run the listing
   export validator against the exact planned screenshot set. Compare changes to navigation, screen layouts, copy and
   available workflows against the Play Console Graphics inventory and
   `resources/marketing/google-play/listing-en-US.json`. Name the depicted
   workflow and role for each screenshot and record keep, replace or remove.
2. Check the kept assets on the exact candidate. When a depicted screen has
   moved, changed substantially, or been removed, capture the current screen
   from the installed candidate with synthetic data or remove the obsolete
   image. Include the screenshot hash, build code and affected listing locale
   in the release record. Use actual in-app screens and keep login codes,
   contacts and developer controls out of the captures.
3. Review the assets that Internal and Closed testers receive. Play uses the
   main store listing graphics across test tracks. Update the shared listing
   once, check any configured custom listing that applies, and verify the
   tester-facing presentation on both tracks with eligible accounts.
4. Coordinate the listing and Closed build submission. Send necessary asset
   changes together with the approved release when possible. Play may review
   listing edits and may restart its review timing when more changes are
   submitted. Track the bundle, review state, and visible listing separately.

[Testing tracks and opt-in](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en) ·
[Closed testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) ·
[Preview asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) ·
[Review and publishing timing](https://support.google.com/googleplay/android-developer/answer/9859654?hl=en)

### Next candidate graphics review

The November 30 upload receipt contains four phone screenshots from Android
1.2.0 (12). Compare the currently selected Play Console images with that
receipt before editing the listing.

| Previous capture | Next candidate decision |
| --- | --- |
| Open Market map | Replace. The old header, tab labels and capacity map depict a different public experience. Capture Discover Transporters or the signed-out Dispatch preview under its current label. |
| Vehicle filters | Replace. Capture the authorized Dispatch filters with date, route intent and partner choices from the release. |
| Guest Tracking entry | Recheck. Capture again if the visible navigation, input flow or screen text differs from the installed candidate. |
| Synthetic shipment detail | Replace. Capture an agreed shipment with the approved tracking mode and current navigation. The earlier image contains old location and timestamp presentation. |

## November 30 pilot release

The release handoff records Android 1.2.0 (12) available on Internal testing. Closed Alpha for Ethiopia and the United States and five English listing updates had been submitted to Google for review. The closed track used the existing twelve-account tester list. Individual enrollment and installation on the owner’s phone still needed confirmation. The December 2 local development changes require a newer release. [Internal testing link](https://play.google.com/apps/internaltest/4700942405023499701) · [Merged pilot release](https://github.com/falmata-tech/loadgistic/pull/48)

## Earlier candidates and track history

For the November14 **local native-QA1.2.0/code10 APK**, see the
[native device-testing runbook](ANDROID_DEVICE_TESTING.md). It uses a newly
generated disposable debug certificate and is not Play-ready or uploaded.
The signed-code9 and dated track records below remain separate evidence.

Updated October21, 2026. Verified owner marketvision.tech@gmail.com, developer
`5256539403314542898`, app `4974969611761012361`, package `com.loadgistic.app`.
[Console dashboard](https://play.google.com/console/u/2/developers/5256539403314542898/app/4974969611761012361/app-dashboard).

## Recorded signed test candidate — 1.1.1 / code 9 (October21)

The exact signed APK/AAB are built and verified for source `cad46f1`, CI
`39528806968`, schema181. APK SHA256 is
`6dcd8e845e77398d300aafa2021791fc1a89905a954a1eb78690434db712ea12`; AAB SHA256
is `ae4e835bf1605af442ec508d8049539e562211fce614befba40067cff50033a4`.
The APK was installed and byte-verified on the approved Pixel 8a. It is not yet
uploaded to Google Play.

Latest Play API readback at `2026-10-21T03:28:34Z` still showed 1.0.6/code7 on
Internal and Alpha, with Production empty and code9 absent. The old internal link
below therefore serves code7, not this candidate. Do not advertise it as code9.
The tester list is configured but enrollment and the continuous14-day clock
have not been verified.

Code9's fresh install exposed a stale Home permission message despite Android
location grants and a first Tracking request timeout that recovered after a
visible refresh. The newly captured video is an internal draft only: its Android
settings frame does not show “Allow all the time” selected and it repeats the
permission prompt. Do not use that clip for Play. A clean background-location
recording, current policy/declaration review and Play-installed code9 acceptance
remain gates. See the current handoff in [PROGRESS](../PROGRESS.md) and scoped
authority in [PRODUCTION_AUTHORITY](../PRODUCTION_AUTHORITY.md).

## Historical October19 testing-track readback

A fresh publisher API inspection reports1.0.6/code7 as `completed` on both
Alpha and Internal. Production remains empty. The temporary inspection edit was
deleted without publishing any changes. The pending1.1.0/code8 replacement is
not yet built or uploaded; code8 was unused at inspection. API track status does
not prove tester enrollment or completion of the continuous14-day requirement.
Protected receipt: `.local/release-20261019/play-current.json`. The October12
review-pending text below is historical, superseded by this readback.

## October15 GPS integration — unpublished Data safety review required

The new local fleet integration changes the earlier location-only description:
GPS trackers send private exact coordinates and device telemetry to Loadgistic;
provider-selected manual points are also sent to the server. Capacity audiences
still receive only the obscured area/source, and shipment phone tracking remains
obscured before upload. The shared web/Expo privacy text now describes these
separate paths. Review the Play Data safety answers, location disclosures and
retention/account-deletion acceptance for this exact new binary before submission.
The prior submitted1.0.6 artifact is unchanged; no updated policy answer or store
submission is claimed. Physical hardware/background-device acceptance remains
separate from local GT06 simulation.

## Previous Android test build — 1.0.6 / code 7, October 12

**1.0.6 / code 7** is available to the unchanged two-owner Internal list:
https://play.google.com/apps/internaltest/4700942405023499701.
On your Android phone, choose an eligible owner Google account, join the test,
and follow **Download it on Google Play**. Existing Play installs update through
Play. No new Expo cloud build exists because the owner selected the local fallback.

Final source `04e27fe` passes all eight jobs in CI `38297279274`, 165 mobile tests,
native types/lint and actual installed permission, navigation, map Home,
foreground-service cold restoration and sign-out acceptance. Signed payloads
match tested bytes; the one explicitly approved existing upload-key use is
complete, temporary key files removed and remote associations unchanged.
Seven required/zero forbidden permissions and 50-library structural 16KB checks
pass. Target SDK 36, min 24, arm64/x86_64. Physical moving-GPS, closed-phone push,
physical 16KB and iOS acceptance remain separate.

APK: `.local/loadgistic-1.0.6-android.apk`, 94,418,387 bytes, SHA-256
`1f5e709487007da2db76314cb5a98237cd00bd00e4d4378360c611d6859ac19f`.
AAB: `.local/loadgistic-1.0.6-play-testing.aab`, 57,289,739 bytes, SHA-256
`576efb8028853ea363641306313c061ce69a52800f79ecfd5b20637429532640`.
The APK-only local installer at port 3136 now serves this exact 1.0.6 build,
denies private files and can update Expo-signed installs. It cannot update a
Play-signed installation across Google's separate certificate; use Play for that.

**Closed Alpha 4699446366767369053: 1.0.6/code 7 is in Google review.**
Independent Console reload confirms the release and its 14 setup changes under
Changes in review. The API refuses completing a first release on a draft app;
the uncommitted rejected edit was inspected/deleted, baseline verified, and the
supported Console preview/confirmation used. No review was cancelled or bypassed.
Google quick checks completed; ordinary review remains pending. Public Production is empty.

Approved copy, icon, regional 1024×500 feature graphic and four genuine
1080×1920 native screenshots are saved and independently verified. Opaque PNG
encoding preserves their visible pixels. Both location declarations are saved
and independently reloaded. The real demonstration is anonymously accessible:
https://drive.google.com/file/d/1BFxg0Rlpl1mB8k2qwdCuqxA30NgcK1rT/view.
It shows genuine disclosure/grants and the final real tracking notification;
only this synthetic-data video has read-only link access. No credentials or
customer records are included. The single bundle warning is missing R8 mapping;
minification is disabled and no mapping exists. No required check was suppressed.

All **12** owner-confirmed closed-tester addresses are saved and selected only
for Alpha. The separate two-owner Internal list and ET/US eligibility are
preserved. Eligibility is not enrollment. The closed clock has not been verified;
12 actual testers must opt in continuously for 14 days once testing is available.
Protected status/artifact/policy evidence uses mobile-completion-20261012 files.

## Historical official internal install — 1.0.3/code 4

On your Android phone:

1. Open https://play.google.com/apps/internaltest/4700942405023499701.
2. Choose **falmatad97@gmail.com** or **marketvision.tech@gmail.com** as the Google
   account. Those are the only two accounts currently on the owner tester list.
3. Join the test and follow **Download it on Google Play** to install.
4. Google may show **com.loadgistic.app (unreviewed)** until listing/setup/review
   finish. Verify **1.0.3 / version code 4**; the app uses https://loadgistic.com.

Google uses a different app-signing certificate from the Expo sideload APK. Use a
phone without the sideload version for this Play install. Do not force an update
by uninstalling or clearing existing data; decide any installation switch separately.
The [Expo APK](https://expo.dev/accounts/falmatad/projects/loadgistic/builds/9169da7e-dd2f-40b1-87b0-53fee20e3b56)
remains a separate signed test download. If your phone already has the earlier
Expo APK, this new code-4 APK retains its signer and can be used for a normal
in-place test update. That direct APK test does not count as Play closed enrollment.

## October 10 checkpoint — historical

| Item | Verified state |
| --- | --- |
| Web/backend | Runtime 9feab2d, Netlify 6ac99d110f1f577818c9f7c9, ledger 136, 80 live checks; CI 38012117505 at 068ac35 passes all eight jobs |
| Android artifacts | APK 9169da7e-dd2f-40b1-87b0-53fee20e3b56; AAB edd8cf91-446d-477e-8bb4-e00946fa7a57; 1.0.3/code 4, existing native source 986d07d |
| Native repair preview | Development build 73df3680-6ac5-4e66-ab42-caa6f66c0508 installed in place on the owned emulator; actual disclosure decline/accept and Android permissions work, foreground location service continues after Android Home and stops after normal sign-out; owner review and qualifying video pending |
| Expo/Google access | Dedicated publisher Active, Admin on Loadgistic only, zero account-wide grants; exact EAS Submit key connected; FCM/signing unchanged |
| Internal release | Submission 066f028f-0cb0-4286-9830-40815264e11e FINISHED; track 4700942405023499701/release 1 Active, available to internal testers, Not reviewed |
| Signing | Existing Google-managed signer In use; uploaded certificate matches the EAS signer; no signing change/private export |
| Private reviewer access | Three normal-auth synthetic entries saved only in Google's App access form; no staff powers/customer data or public credentials |
| Policy metadata | Privacy, ads/ad-ID, government, financial, health, adult audience, IARC and Data safety saved, not submitted for Google review |
| Rating | Everyone / PEGI 3; Users Interact and Shares Location; professional target audience stays 18+ |
| Data safety | 16 inspected types, HTTPS and live deletion link; optional guest/manual data; service-provider/user-directed transfers use documented Google exceptions |
| Listing | Existing English listing and two code-4 screenshots remain Draft; replacement local artwork/copy and real native screenshot drafts are prepared for owner review |
| Category/contact | App / Business saved; approved marketvision.tech@gmail.com and https://loadgistic.com contact metadata published; phone blank |
| Closed Alpha | 4699446366767369053/release 1, 1.0.3 (4) — closed test, Draft; existing bundle reused, separate 10-address Loadgistic closed testers list and Ethiopia/US eligibility saved |

Exact AAB: `.local/loadgistic-1.0.3-play-internal.aab`, 92,044,826 bytes,
SHA-256 `c63607fbef7bc7aa08ce9eaca3d80c89b7eb51ce002ac9d1f2378729e4a1a6ef`.
APK: `.local/loadgistic-1.0.3-android.apk`, 153,576,371 bytes,
SHA-256 `2a6d6c9354ed0ccd7ce4e29a43bc4d7ae65fed37917f4cfd0aa0ea9fbbb60b73`.
Package/signature/secret/production-origin and 16 KB structural checks pass;
the newly added final permission gate rejects both code-4 artifacts for their
unused inherited overlay permission (NR-25). Local configuration now blocks it;
the next standalone candidate must pass this check on its exact compiled files.
Physical 16 KB, closed-phone alerts and moving/background GPS acceptance remain
separate. Do not submit historical code 3 or reupload code 4.

## Remaining Google and tester steps

### Website requests for closed testing

The public Google Play navigation opens `/install?view=android-testing` in the
Loadgistic shell. Visitors submit the Gmail address they use in Google Play.
The site's application mail provider sends the request to `marketvision.tech@gmail.com`.
After approving a request, add that address to the Closed Alpha email list and
send the tester the track's opt-in link. Keep the submitted address intact when
reviewing access. The website form does not add an account to a Play track.
For operator steps, see [Google Play closed testing](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en).
When the public Android listing becomes available, update the website entry to
open it and close the closed-testing request form.

### Track follow-through

The delegated app-only preparation and submission are complete. Public-production
publication and unrelated provider changes remain outside this release.

1. **Google review:** the exact Alpha 1.0.6/code-7 release, listing and
   declarations are submitted. Quick checks completed; ordinary review is pending.
   Keep the saved submission; do not remove it or replace the bundle while in review.
2. **Test availability:** when Google approves and makes the closed release
   available, use https://play.google.com/apps/testing/com.loadgistic.app,
   independently read from the actual Alpha tester page. Each participant must choose
   the Google account from the saved 12-person list, opt in and install through
   Google Play. Internal or directly downloaded APK installations do not count.
3. **Production eligibility:** verify at least 12 testers continuously opted in
   for 14 days and retain their real feedback before applying for production.
   Do not count addresses, aliases, invitations or fabricated test activity as opt-ins.
4. **Physical follow-up:** use the closed build on real phones to verify moving
   background GPS, notification delivery while closed and relevant 16KB devices.
   Emulator and structural alignment evidence do not replace those measurements.

[Closed-testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[background-location declaration](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en),
[foreground-service declaration](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en),
[AI asset guidance](https://support.google.com/googleplay/android-developer/answer/17262077?hl=en).

For the video, sign into the synthetic **Assigned company driver demo** through
**Menu → About → Review access** first; private credentials stay in
`.local/play-policy-reviewer-credentials.json`, not this file, screenshots or
release notes. Use only its existing synthetic agreed shipment. Start the screen
recording before the shipment-location disclosure, show **Agree and continue**,
the actual Android permission flow, active Tracking/foreground notification and
an obscured location update. Do not record passwords/codes/customer records.

October13 unpublished cleanup: reviewer access now sits on **Transporter login →
Review access**, keeping About focused on users. Keep the code7 instructions
above for the currently published binary; update Google's saved reviewer path
only together with the replacement build. The old store Driver screenshot also
contains internal reviewer names and must be recaptured with meaningful synthetic
display records. Browser previews are review evidence, not replacement standalone
Play screenshots; never edit image pixels to invent the revised UI.
Google recommends a short video around 30 seconds; host it on an accessible
public/unlisted YouTube URL only after checking the actual footage. If no agreed
shipment is available, stop and inspect the demo scope rather than create a real
shipment, bypass permissions or fake a screenshot.

Earlier October 10 code-4 capture hit a System UI ANR; its data was preserved.
The owned Loadgistic_Pixel_API_35/emulator-5580 now runs the installed development
preview against native Metro 8087. Its actual company-driver review login reaches
Home, the repaired banner is below the status bar, and its disclosure/decline flow
works. A second normal synthetic login accepts the actual disclosure, foreground
prompt and Android Allow all the time settings. The location foreground service
remains active after normal Android Home. The shipment UI reads back a current-day
location timestamp; its source is not proven to be a background GPS post. Normal
Sign out then removes the prior banner and stops foreground/start-requested
location-service activity; an inactive Expo bound-service record may remain.
The header no longer duplicates the notice's status-bar inset. Obsolete screen/
lock-pause text is replaced by the existing translated sharing explanation.
All 20 focused tests, mobile typecheck and lint pass. Actual captures are sent
for owner review; no qualifying video or physical moving-GPS test is claimed.
A phone test
through Play needs no USB debugging; USB is optional for agent-assisted capture.
Local previews remain http://127.0.0.1:3100 and http://localhost:8084.

Final standalone permission inspection (run from the Loadgistic root):

```bash
node apps/mobile/scripts/verify-android-permissions.mjs /exact/candidate.apk --aapt2 /exact/Android/sdk/build-tools/36.0.0/aapt2
node apps/mobile/scripts/verify-android-permissions.mjs /exact/candidate.aab --bundletool /exact/bundletool.jar --java /exact/java
```

The check is read-only, binds its receipt to the artifact SHA-256, checks only
com.loadgistic.app and prints permission counts/failure classes. It does not
replace signature, version-code, runtime, archive or device acceptance gates.

Sanitized protected receipts: `.local/play-20261010-submit-receipt.json`,
`internal-rollout-receipt.json`, `alpha-setup-receipt.json`, `content-rating-receipt.json`,
`data-safety-plan.json`, `store-listing-receipt.json`, `store-settings-receipt.json`,
`signing-state.json` and `android-policy-attempt.json` (all use the same
`.local/play-20261010-` prefix). Never put private key/password/OTP bytes in source,
builds or logs. The publisher key remains `.local/google-play-publisher.json`;
Firebase's notification key is a separate unchanged credential.

The following reference/build sections preserve earlier preparation. Their
unverified checkpoint statements are historical; the October 11 section above controls.

## Store presentation package

Source artwork and English copy are under resources/marketing/google-play/.
The existing approved identity remains the app icon. The new feature graphic uses
dispatchers and working cargo trucks at an East African freight yard, with only
the brand name as text, following the owner's approved regional direction. It is an illustration,
not a screenshot or a promise of available inventory. AI-assisted authorship is
recorded for this new composition. The source JSON also provides accessible image
descriptions, the screenshot order and draft next-binary release notes.

Prepared exports are in protected .local/play-store-20261010/: icon-512.png
(512 × 512, 32-bit PNG, 21,489 bytes) and feature-graphic-1024x500.png
(1024 × 500, opaque 24-bit PNG, 1,185,997 bytes). Copy lengths are 10/79/2017 for
name/short/full; all asset descriptions fit 140 characters. Actual export hashes
and source provenance are recorded in asset-evidence.json. The exact imagegen
prompts are retained in regional-artwork-provenance.json. Rebuild these two exports with
`node resources/marketing/google-play/export-assets.mjs`; it checks identity,
copy limits, accessible-description lengths, dimensions, channels and file sizes. The local review page
at http://127.0.0.1:3135 passes desktop/phone checks without horizontal overflow.

Use this phone screenshot sequence: public Capacity, a selected truck's signals,
driver Home, agreed Tracking, private sharing and fleet management. At least four
real 1080 × 1920 screens should demonstrate the actual app. Keep the first three
focused on its interface. Do not add fabricated ratings, prices, download counts,
testimonials, device frames or controls. Final captures must come from the verified
replacement standalone version and retain source/build and image hashes.

Current screenshot drafts are actual Android development-preview captures.
Developer tools are hidden through their normal menu setting, private-email
guards run before capture, and opaque RGBA captures are losslessly encoded to
24-bit PNG with exact RGB equality checked. The emulator's temporary display
size must be restored after the capture session; the receipt records any
unresponsive-emulator cleanup still pending. No screenshot is cropped or stretched.
These drafts do not satisfy the final standalone or Android permission-video gate.
[Google preview-asset guidance](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en).

Keep the permission demonstration separate from promotional screenshots. Record
the real first consent/permission flow using an authorized synthetic actor, active
Tracking, the location foreground notification and approximate location readback.
Use actual OS controls if resetting test permissions is needed; never backfill
consent, grant through adb or edit a fake permission sequence into the footage.
Inspect the recording for credentials/contacts before choosing an accessible
unlisted/public video URL. An optional marketing preview video is not required to
start closed testing and must not delay a release whose required policy footage
and other gates are complete.

## Build target and signing decision

| Field | Reviewed value |
| --- | --- |
| Application | Loadgistic / `@loadgistic/mobile` |
| EAS target | `falmatad/loadgistic` |
| EAS project ID | `a2d7e0a9-2fe4-4188-804e-40d8c3486ac7` |
| Android package | `com.loadgistic.app` |
| Version / Android version code | `1.0.3` / `4` |
| Build profile | `play-internal` |
| Profile resolution | Extends `preview`; overrides distribution to `store` and Android build type to `app-bundle`; inherits `EXPO_PUBLIC_API_URL=https://loadgistic.com` |
| Existing signed APK SDK | Target 36; minimum 24 |

The profile is in [eas.json](../../apps/mobile/eas.json); identifiers and local
versioning are in [app.json](../../apps/mobile/app.json). `store` selects an AAB
build format and does not publish to a Play track. Verify the active Expo account,
project ID and reviewed upload exclusions before the authorized build:

```sh
cd /Users/falmata/Desktop/Dev/loadgistic/apps/mobile
npx eas-cli@24.10.0 build --platform android --profile play-internal
```

Do not add `--auto-submit`. After completion, verify the immutable build/source,
package, version, code, public certificate and artifact hash before upload. Code 4
is already uploaded. Reuse it only from the existing library; a new upload needs
a new version code and new exact-artifact verification.
[Expo build configuration](https://docs.expo.dev/eas/json/),
[Android submission](https://docs.expo.dev/submit/android/).

Existing EAS APK signing-certificate SHA-256:

```text
26b7c6afc5afe0cd1a721e4e2914e1ffbb57c41ffe2ac1328d1ee125c965c5fd
```

Google's existing managed app signer is verified after the code-4 upload:

```text
01ea001212e81c126fa41acd864eabdf0a35663a65fc0b6f41ac7a2e47570124
```

The retained EAS/upload signer above matches Google's uploaded certificate.
The different Play app signer does not preserve in-place updates over the current
sideload APK. No key/import/export/reset occurred. Do not uninstall or clear app
data to force an update. Existing sideload testers need a separately chosen
installation switch or another device; private signing material stays untouched.
[Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en).

## Owner-requested remote submission through Expo

The owner subsequently requested agent-operated remote submission through Expo.
`submit.play-internal` is constrained to Android's internal track and draft
release status, with changesNotSentForReview true; it contains no key bytes/path
and does not roll out a public app.
After the exact AAB and owner Console app/signing are verified, submission selects
its **specific build ID**, never `--latest` or an automatic submission on every
build/push. Check the actual provider result before retrying an ambiguous request.

EAS metadata confirms the dedicated Play submission binding is assigned while
FCM remains assigned to its original Firebase credential. The current specific bundle
build is edd8cf91-446d-477e-8bb4-e00946fa7a57 (runtime source 986d07d); its final
artifact inspection passes; the exact file/hash is recorded above. The owner uses
the existing **loadgistic-f082a** Cloud project with a separate
`loadgistic-play-publisher` service account. No Cloud IAM role was required or
changed by the agent. Google Play Android Developer API is enabled.
The owner explicitly selected temporary
**app-level Admin for Loadgistic only**, connecting the key to Expo's Submit field
for com.loadgistic.app. Firebase FCM remains a separate unchanged credential.

The owner has created the Console entry and supplied the dedicated publishing
key, which is now assigned in EAS's Android `com.loadgistic.app` **Google service
account key for EAS Submit** setting. Android Developer API enablement and
app-only access are complete. Remaining: enroll/verify its signing path before
actual submission.
The existing Firebase FCM binding is unchanged.
The protected key remains outside source, app environments, build uploads and logs.

The existing Expo login can operate this app with the publishing credential
connected. Play Console app-only permission is verified through the owner's
explicitly delegated Chrome session; no new connector was required.
For the new policy release, select only immutable build
`edd8cf91-446d-477e-8bb4-e00946fa7a57` after the matching rollout gates pass.
Never submit the historical code-3 ID as this release or select `--latest`.

The initial limited-publisher proposal has been superseded by the owner's
October 9 app-level Admin decision. Select **App permissions → Loadgistic → Admin
(all permissions)**, leaving Account permissions empty. This credential can
perform production actions technically; the current authorized workflow is test
launch/setup, not public publication. After setup, reduce it to the actual
release/testing, tester-list, store-presence and policy permissions needed.
[Google permission definitions](https://support.google.com/googleplay/android-developer/answer/9844686?hl=en).

There is an initial-upload documentation conflict: Google's Edits guide still
requires a first Console artifact; current Expo documentation supports automated
first internal release after the app exists. A package-not-found/uninitialized-app
response requires owner Console initialization with the prepared bundle, not
broader permissions. Do not promise zero initial manual upload or upload the
same already-consumed version again.
[Google Edits limitation](https://developers.google.com/android-publisher/edits),
[Expo first submission](https://docs.expo.dev/submit/android/#first-time-submission).

Account-wide Admin and unrelated apps remain outside scope. Initial app-level
Admin is owner-authorized; inspect exact API errors without broadening account
access or changing signing/keys as a retry. Signing enrollment and actual update
compatibility still require verification. Tester enrollment and test-track
rollout are separate from draft submission; upload alone is not availability.
[Expo prerequisites/submission](https://docs.expo.dev/submit/android/),
[Service-account setup](https://github.com/expo/fyi/blob/main/creating-google-service-account.md).

## Owner console steps for the first internal test

1. Sign in as **marketvision.tech@gmail.com** and open the already-created
   **Loadgistic** entry (developer 5256539403314542898 / app 4974969611761012361).
   Keep **App / Free / English (United States)**. Do not create another app.
   Package identity must match the reviewed `com.loadgistic.app` bundle.
2. Review **Play App Signing / App integrity** and make the signing decision
   above before releasing. Console labels may vary. Retain the selected public
   signing and upload certificates; keep private material in the owner-controlled
   credential workflow.
3. Open **Testing → Internal testing → Create release**. Upload only the final
   verified new `.aab`, confirm `com.loadgistic.app`, `1.0.3`, code `4`, and inspect
   every console error or required declaration. Save a draft with the release
   notes below. An APK download from Expo is not this AAB.
4. In **Testers**, create an owner-controlled list of up to **100 Google-account
   or Google Workspace testers**, select that list and save it. After reviewing
   and approving the internal release, roll it out to that track and copy its
   opt-in link. Testers must join with an allowed account. The first test link can
   take several hours to become available; it is not a public searchable launch.
   For the owner's 14-day goal, then open **Testing → Closed testing**, verify
   the actual track name, and promote/reuse this same uploaded version there.
   Do not upload code 4 twice. Enroll at least 12 distinct Google-account testers,
   roll out the closed release after its required declarations/review, and share
   that track's opt-in link. The clock starts with actual continuous closed-test
   enrollment, not the Expo APK, an internal draft or key setup.
5. Verify an actual Play installation and the selected signing/update path,
   account-free capacity, authenticated workspaces, denied permissions, Tracking
   and optional alerts. Record the release/build ID and actual phone results;
   preserve pending physical-phone acceptance instead of treating provider
   delivery receipts or emulator startup as proof of every workflow.

Manual console upload avoids introducing a Play submission service-account key.
Expo also supports automated first submission; manual first upload is optional.
[Expo manual upload](https://docs.expo.dev/submit/android-manual/),
[Google testing tracks](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en).

For a **personal developer account created after November 13, 2023**, production
access requires a closed test with at least **12 testers continuously opted in
for 14 days**, followed by an application for production access. Internal testing
does not satisfy that requirement. Confirm the owner's account type and creation
date. A tester moving from internal to closed testing must first opt out of the
internal test, then join the closed test.
[Personal-account requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[Track enrollment](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en).

## Draft English listing and release notes

Copy is prepared for owner review, not submitted. Current release behavior and
evidence are recorded in [FEAT-PLY-001](../../specs/features/FEAT-PLY-001.md) and
[MOBILE_IMPLEMENTATION.md](../MOBILE_IMPLEMENTATION.md). Older master-prompt
claims need reconciliation; see WEB-MOB-018.

**Name — 10 / 30 characters**

```text
Loadgistic
```

**Short description — 59 / 80 characters**

```text
Discover truck capacity and share private shipment updates.
```

**Full description — 1088 / 4,000 characters**

```text
Loadgistic helps fleets and independent drivers share available truck capacity with known brokers, shippers and receivers or the open market.

Browse public transport capacity without an account. Filter by truck and available space, view approximate service areas, and contact transporters directly. Availability and location can change; confirm details with the transporter.

Transporters can manage their trucks, share capacity privately with named contacts, and keep agreed customers informed through private shipment Tracking. Fleets manage their trucks and drivers; independent drivers work with one current truck.

Need transport? Chat with Loadgistic's transport team to discuss your route and get help arranging the shipment.

For agreed shipments, drivers can share an approximate location with permission, including background updates until unloading is approved. Optional Android alerts support chat and Tracking updates.

Optional document review helps people assess providers and is not a service guarantee. Loadgistic does not publish shipment demand or handle transactions.
```

**Release name:** `1.0.3 (4) — test release`

**English release notes**

```text
Internal testing build for Loadgistic.
Explore truck capacity maps and filters.
Share capacity privately with named contacts.
Follow shared shipments after email verification.
Use fleet or independent-driver workspaces.
Try optional Android alerts for chat and Tracking updates.
```

Before publishing a full listing, prepare a **512 × 512 PNG icon**, a
**1024 × 500 JPEG or opaque PNG feature graphic**, and at least **two actual-app
screenshots** meeting Google's size/format requirements. Screenshots must depict
the current app and approved content. The owner must supply/confirm the support
email, developer contact, category, target audience, countries, pricing, content
rating and advertising answers; no values are presumed here.
[Listing fields](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en),
[Asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en).

## Historical code-3 Data Safety inventory — superseded policy gaps

The following records the pre-policy code-3 inspection. Its deletion, disclosure,
reviewer and CAMERA gaps are superseded by the code-4 implementation below; do
not copy those obsolete claims into Console. The current declaration draft is
`.local/play-policy-data-safety-review.json` and still needs owner attestation.
Apps
exclusively on the internal track are exempt from the Data Safety form. Closed,
open and production tracks require it. Collection includes SDK transmission off
the device; ephemeral processing still belongs in form responses. Service-provider
and user-directed sharing exceptions need verified facts, not assumptions.
[Google Data Safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

| Candidate declaration | Evidence in current source | Owner review still required |
| --- | --- | --- |
| Personal info: name, email, phone, user IDs | Login/onboarding and account editing in `apps/mobile/src/screens/account.tsx` and `account-details.tsx`; private sharing/Tracking uses recipient emails. | Confirm required versus optional collection across roles and purposes; distinguish private contacts from deliberately published business contacts. |
| Approximate location | `src/location/privacy.ts`, `capture.ts` and `background-task.native.ts` obscure coordinates before API transmission; nearby search uses an obscured point. | Confirm SDK/provider collection, background use, retention and authorized recipient sharing. Nearby requests are not presumed ephemeral in provider logs. |
| Precise device location | Expo Location obtains a precise fix on-device; the reviewed application sends obscured coordinates. | Verify every SDK/provider path before declaring precise location uncollected. A permission alone is not proof of off-device collection. |
| Photos; files/documents | `src/components/private-file.tsx` uses the system picker and upload API for images/PDFs; driver/profile uploads are present. | Inventory optional proof/identity documents and any other personal info intentionally collected in them; state access, retention and deletion accurately. |
| Other in-app messages | Support and assisted-transport chat send and retain messages through the mobile APIs. | Confirm purposes, retention, provider processing and any recipient-sharing classification. |
| App activity / other user-generated content | Shipment statuses, reviews, capacity changes and explicit Seen acknowledgments are persisted. | Map exact fields and purposes; do not claim a separate analytics product from this evidence. |
| Device or other IDs | `src/session/native-push.ts` creates an installation ID, obtains an Expo token and registers it with the backend; background Tracking uses a device identifier. | Confirm optionality, linked identity, Expo/FCM handling, revocation and retention. |
| Security practices | `src/api/http.ts` requires HTTPS for installed releases; account sessions/device secrets use SecureStore. | Validate complete provider/SDK transport practices. HTTPS is not a claim of end-to-end encryption. |
| Advertising | `src/screens/featured.tsx` renders Sponsored cards; no advertising-ID/analytics SDK was identified in the reviewed dependency list. | Owner must classify the actual sponsorship arrangement and answer the ads declaration. Absence of an ad SDK does not establish “no ads.” |
| Account/data deletion | `src/screens/account-security.tsx` offers verified deactivation and explicitly retains history. | A deletion request/fulfillment path and justified retention policy are missing; do not declare deactivation to be deletion. |

Paths abbreviated as `src/...` in this table are under `apps/mobile/`.
The reviewed APK contains background/coarse/fine location, location foreground
service, camera and notification permissions. Modern broad photo/video access
and microphone recording are blocked. No active camera API call was identified;
CAMERA is nevertheless in the signed manifest. Reinspect the final AAB's merged
manifest and its SDK data flows before answering declarations.

## Historical code-3 gaps before broader review

- **Deletion and retention:** the app creates accounts but only supports
  retained-history deactivation. Google requires a discoverable in-app and web
  account/data deletion request path. Any legitimate retention needs an explicit
  scope and disclosure. This is a separate spec/owner decision, not authority to
  erase shipment history or change production Auth.
  [Deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en),
  [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en).
- **Privacy and background location:** `https://loadgistic.com/privacy` exists
  and is linked from native About, but needs native background collection,
  retention/deletion and responsible contact coverage. `BackgroundTracking`
  currently requests permissions after a brief banner; no prominent pre-permission
  disclosure dialog explaining collection while closed was found. Background
  location and the location foreground service need accurate declarations and an
  actual Android demonstration video. Preserve the agreed Tracking behavior while
  resolving this review gap.
  [Background-location requirements](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en),
  [Foreground-service declarations](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en).
- **Reviewer access:** current production login uses expiring email codes;
  Google requires continuously accessible, reusable review credentials. The owner
  must select a reviewed access solution. This preparation does not authorize
  removing production OTP checks or exposing fixture login.
  [Review access requirements](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en).
- **16 KB runtime compatibility:** the existing signed code-3 APK has 25 ARM64
  shared libraries. All 76 ELF LOAD segments pass 16 KB alignment, all 25
  uncompressed library ZIP payloads are 16 KB aligned, and SDK Build-Tools 36
  `zipalign -c -P 16 -v 4` passes. However, **23/25 libraries fail Google's current
  GNU_RELRO end-alignment formula**; installed `llvm-readelf` independently
  confirms the headers. A second review of Android's actual linker found all
  25 libraries use its safe whole-LOAD RELRO case: same start address and LOAD
  memory size no greater than RELRO's; the following mutable LOAD also begins
  outside the rounded RELRO page. The endpoint-only formula is therefore not
  evidence of a compatibility defect in this artifact. Do not remove RELRO or
  upgrade dependencies to repair that false positive. Structural success does
  **not** replace actual 16 KB runtime testing.
  Verify the final AAB requests `PAGE_ALIGNMENT_16K`, inspect its generated APKs
  for ELF/RELRO/ZIP alignment, and test the actual runtime on a 16 KB device.
  Google's current guidance requires support for 64-bit apps targeting API 35+
  and lists February 1, 2027 as update enforcement. The final AAB now independently passes its 25 ARM64 structural checks,
  signature, manifest and PAGE_ALIGNMENT_16K; actual 16 KB runtime remains pending.
  [16 KB requirements and checks](https://developer.android.com/guide/practices/page-sizes),
  [Read-only ZIP check](https://developer.android.com/tools/zipalign),
  [AOSP RELRO handling](https://android.googlesource.com/platform/bionic/+/android16-qpr2-release/linker/linker_phdr_16kib_compat.cpp).

The existing APK targets API 36, satisfying the current new-app target SDK
minimum. That single gate does not establish Play acceptance.
[Target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en).


## Current policy implementation — deployed and verified

FEAT-PLY-001 adds explicit location disclosure consent, real verified-email
account/data deletion, reporting/blocking and persisted moderation, account-bound
content-policy acceptance and registered synthetic reviewer access. The owner
approved the demo-only strategy and marketvision.tech@gmail.com contact. Six
policy SQL suites, four focused phone workflows and 24 new focused tests pass;
all 496 explicit native messages and shared policy controls have translations.
Migration 136 additionally protects the separate public truck map/search reads;
a profile-only hide does not close those signal projections.

The mobile reviewer test uses a real synthetic shipment and private capacity,
normal authentication and live revocation checks. The three approved private
hosted reviewers pass normal login and scope verification; their reusable
credentials remain only in the protected local credentials file. The browser
location view is informational; it is not evidence
of Android's pre-permission dialog, closed-phone tracking or the required video.

After the private Enterprise reviewer setup is applied, the registered independent
reviewer can open **Account → Switch workspace → Private review Enterprise**
to see two privately shared vehicles. One belongs to the synthetic fleet and the
other to the independent reviewer. The independent vehicle's planned stops are
authored sample data. The existing broker remains unverified and shows the same
three-document requirement as an ordinary business workspace. The Enterprise
uses normal owner-ID, business-license and business-location review commands;
it receives no document or network-activation bypass.
Use **Account → Switch workspace → Transport Provider** to return to the driver view.

The operator compiles the inspected private binding receipt with
`node scripts/compile-play-review-enterprise.mjs <receipt> --rehearse`.
The receipt must contain exactly one `rows` entry with its existing `members`
and `trucks` bindings, plus `verification` containing an explicit `reviewerId`
and exactly three `documents`. The reviewer must currently have Trust authority;
the compiler never chooses an administrator. Each document binds `type`,
`storagePath`, `objectId`, `updatedAt`, `size`, and `mimeType` to the inspected
Storage object. Use `image/jpeg`, its actual byte size, its exact object UUID
and its timezone-qualified update timestamp. These are fictional managed assets:

| Type | Storage reference |
| --- | --- |
| `IDENTITY` | `supabase://verification/verification/example-network/v1/owner-id.jpg` |
| `BUSINESS_LICENSE` | `supabase://verification/verification/example-network/v1/enterprise-licence.jpg` |
| `BUSINESS_ADDRESS` | `supabase://verification/verification/example-network/v1/business-location.jpg` |

The example refresh verifies the actual JPEG bytes and their download hashes.
SQL additionally checks exact Storage metadata bindings; it does not establish
binary delivery by itself. Missing, changed or foreign objects fail closed.
An old receipt without these bindings must be inspected and regenerated.

The resulting SQL checks the original workspace selection, active assignments,
exact report timestamps, publisher eligibility, current owner and document
context, then rolls back. Matching existing approved documents are reused;
the broker's evidence remains unchanged. After a
successful rehearsal, `--apply` compiles the committing transaction. Both
verify the private feed contains exactly the two expected vehicles and check for
outbound email or push writes. Keep the receipt and compiled files in the
protected release directory.

The rollback integration test also constructs one exact historical capacity row
that predates the current route rule. Only that fixture suite uses the existing
local `supabase_admin` connection, as already configured in CI. It checks the
role explicitly and resets its transaction-local replication setting before
domain commands. Ordinary business fixtures use `postgres`. This is test setup
authority; it adds no product grants and requires no trigger changes. Retain
before/after managed-cohort and phone fingerprints when running it locally.

The owner approved these screens on October 9. Full local quality 488/488,
native 127/127, Doctor 21/21, all 52 SQL suites, affected phone workflows, actual
web/Android builds and the 5,000-truck gate pass. Protected fresh backup restores
without networking; exact SQL 131–136 and security/spatial checks rehearse.
All eight exact-source CI jobs pass at 068ac35. Approved SQL 131–136 and the
matching web release are deployed, and all 80 live checks pass. Signed
1.0.3/code-4 APK/AAB are verified. The installed native Privacy and public Capacity
screens render against the live backend, with actual 1080 × 2160 captures.
Physical-device acceptance and Console setup remain pending. Prior signing/upload
exclusions remain; the historical code-3 APK/AAB is unchanged.

Data Safety inventory is `.local/play-policy-data-safety-review.json`, a draft
requiring Console attestation. Declare inspected data, not only permission names:
smaller obscured grid cells can still meet Google's precise-location definition.
There is no analytics/advertising SDK or digital subscription purchase flow.
Assess any displayed sponsorship content for the Contains ads declaration.

Remaining manual Console work:
1. Open this document's owner-reported app dashboard. Do not create another app
   or change package com.loadgistic.app. Keep App / Free / English (United States).
2. Complete the deliberate signing choice above. Use the new verified AAB for
   any required first Console initialization, not the old policy-incomplete file.
3. Completed October 10: the separate app-scoped EAS Submit service account is
   connected for internal/draft uploads. Firebase notification credentials stay
   unchanged. The approved temporary Loadgistic app-only Admin role is verified;
   account-wide access and public production rollout remain outside scope.
4. In App content, enter the published privacy and deletion URLs, the supplied
   reusable demo review credentials, inspected Data Safety/content-rating answers
   and the actual Android background-location/foreground-service video.
5. Finish the store listing with approved assets and exact-release screenshots.
   Configure internal testers and explicitly roll out that test release; a draft
   upload alone is not downloadable from Play.
6. Confirm account type. New personal accounts may require the separate 12-tester,
   14-day closed test before production access; internal testing does not replace
   it. No public rollout is implied by any of these steps.

Primary references: [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en),
[background location](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en),
[reviewer access](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en),
[user-generated content](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en),
[Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en),
[closed testing](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[Firebase opt-in](https://firebase.google.com/docs/cloud-messaging/android/get-started).
