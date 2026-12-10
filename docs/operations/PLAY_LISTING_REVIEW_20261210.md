# Google Play listing update — December 10, 2026

The owner requested completion and publication of the reviewed network graphic,
improved descriptions and accurate screenshots. Google Play Publishing overview
confirms the update **published on December 10**, with no unsent changes or
changes in review. The publication notification says users should see the
changes, subject to propagation. Managed publishing remains off. The canonical
store URL returned Not Found in the current desktop browser, so tester-facing
visibility remains unconfirmed; no testing enrollment was changed. No new Android bundle was built or uploaded.
Code 16 (1.4.0), Internal/Closed releases, testers and Ethiopia/United States
country selections were not changed.

## Published listing metadata

The [canonical listing manifest](../../resources/marketing/google-play/listing-en-US.json)
contains the exact published-in-Console English-US copy and selected image hashes. The short
description is 77 characters and the full description is 1,734 characters. Discovery,
private dispatch, fleet/driver controls and shipment progress each have a clear
place. Capacity remains an estimate; transport/payment remain directly agreed.
Location is optional, status-only Tracking is supported, and phone updates depend
on settings, permission, the device and connectivity. No guaranteed background
GPS, photo proximity or automatic transaction claim was added.

The [feature graphic](../../resources/marketing/google-play/feature-graphic-1024x500.png)
is 1024 × 500, three-channel PNG without alpha. SHA-256:
`8614324f4eeb0ff4de7744d58fdd31bfa54b65064eae5e978070a0350528fb25`.
Its self-contained SVG uses the actual wordmark, provider/driver symbols and
existing vehicle photos. It is an illustration, not an app screenshot. Only this
assisted illustration was selected in Google's per-asset AI declaration; the
unmodified screenshots and existing app icon were not selected.

## Exact screenshot order

| Selection | Evidence and decision |
| --- | --- |
| Discover Transporters | Unmodified Play-installed 16 capture, 1080 × 2400. Replaces the obsolete Directory filters label with Filters. |
| Dispatch Vehicles | Unmodified Play-installed 16 capture after filter dismissal/System Back, 1080 × 2400. Replaces the old bottom signup CTA with the installed introduction and map. |
| Vehicle filters | Unmodified Play-installed 16 capture, 1080 × 2400. Shows the current selection checkboxes. |
| Guest Tracking | Retains the actual existing Console selection, 1080 × 1920. Full-size image correctly uses Tracking ID and Tracking code. |

The first three come from retained native captures. Their fully opaque alpha
channels were removed for Play's 24-bit RGB requirement; raw and export hashes
are recorded, and every visible pixel is unchanged. No new capture, crop,
stretch or UI retouch was performed. The retained Tracking original was downloaded from Console; the
older proposed local manifest was not byte-identical and was not substituted.
The other screenshot that initially appeared suitable in the cropped preview,
Dispatch, proved stale at full size. The full-size Dispatch correction and the later RGB-only encoding correction
required two Google review restarts while the newly submitted review was still
pending. No ordinary user,
account or binary changed. Review full-size assets and exact file metadata before the first submission
on future releases to avoid this extra cycle.

The current 1080 × 2400 images satisfy the standard maximum 2.3:1 dimension ratio;
9:16 images remain preferable for Google's screenshot recommendation formats.
Never crop or stretch screenshots to manufacture that ratio. Use the actual
candidate at a suitable native display resolution when a new capture is due.

## Verification and recovery

The saved editor was reopened after submission. App/account, exact short/full
copy, one feature graphic and four-image order were independently read back.
The full-size uploaded image pixels were compared with the supplied assets.
Existing originals remain in Google's asset library. Exact pre-edit text and
asset references, attachment hashes, saved readback and submission evidence are
retained in the operator's ignored `.local/play-listing-publication/` directory.
Recovery would reselect the original assets and restore the exact prior copy,
then submit that reviewed correction; no broad settings or track replacement.

The shared default listing serves the testing tracks. Console publication does not establish
12 active Closed testers, production eligibility, or final storefront rollout.
Next mobile batch must still compare every depicted screen with its exact
installed candidate. The separate held GPS-only Android correction is not part
of this listing change and has not been built or published.

Official requirements: [preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en)
and [review/publication](https://support.google.com/googleplay/android-developer/answer/9859654?hl=en).
