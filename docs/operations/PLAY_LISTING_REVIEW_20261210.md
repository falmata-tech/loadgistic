# Play listing review and next mobile batch

This is preparation for the next owner-directed Android release. It does not
change the published listing, submit a review or authorize another build.
The independently approved web cleanup at `e6136877` has no native executable
changes and does not depend on this marketing work.

## Actual listing inspected

Read-only inspection of the correct Play Console app (`com.loadgistic.app`)
confirmed the English-US default listing is Live. Publishing overview reports
last publication December 8, 2026, with managed publishing off. Installed baseline
is 1.4.0/code 16, available on Internal and selected Closed Alpha. Current short
and full description text matches the existing listing source JSON. No asset,
description, publishing-mode or track setting was changed during the inspection.

The actual Console asset previews were checked, not inferred from the filenames
of earlier local screenshot proposals. Console's cropped previews cannot prove
the full uploaded dimensions or original-byte identity.

| Current image | Decision for next installed candidate |
| --- | --- |
| Discover Transporters | Replace. The uploaded image says Directory filters; Play-installed code16 says Filters. Tab labels and driver/fleet marker roles remain correct. |
| Dispatch preview | Keep the workflow; recapture using current managed examples and a useful selected vehicle. |
| Vehicle filters | Replace. The existing pills lack the selection checkboxes visible in the installed code16 controls. Filter meaning is correct, visual styling is older. |
| Guest Tracking entry | Keep the workflow and capture a clean settled screen. The actual uploaded preview already correctly says Tracking ID and Tracking code. |
| App icon | Keep the existing Loadgistic brand mark. |
| Warehouse feature graphic | Replace after review. Its generic freight-yard scene does not explain discovery, fleet management, shared capacity and dispatch. |

Consider adding a driver or fleet-management screenshot if it improves the
listing's coverage. Capture real screens from the final installed candidate;
an illustration must not be presented as an actual app screenshot.

An [unmodified code16 Discovery screenshot](../../resources/marketing/google-play/drafts/20261210/01-discover-transporters-code16.png)
and [unmodified code16 filter screenshot](../../resources/marketing/google-play/drafts/20261210/03-vehicle-filters-code16.png)
are prepared as immediate replacement references. Their provenance records
1080 × 2400 dimensions, the Play-installed baseline and original-byte hash.
No new capture or retouching was performed. Recheck each against the next installed
candidate before use; replace any image whose screen changes.

## Proposed marketing changes

The owner requested a feature graphic focused on transporter discovery, fleet
management, capacity sharing and dispatch. The new
[1024 × 500 network feature graphic](../../resources/marketing/google-play/drafts/20261210/feature-network-1024x500.png)
is review-ready, deliberately **not connected to the live export or listing**.
Its self-contained SVG uses the actual Loadgistic wordmark, existing garage and
steering-wheel symbols, and existing vehicle configuration photos. The checked
PNG has three channels, no transparency and the required dimensions. Both SVG
and PNG were visually inspected. The earlier AI-assisted concept is retained
as exploration; its generated pixels are not used in this branded export.
This is a marketing illustration, not an actual app screenshot. Owner approval
and upload remain separate; no listing change has been submitted.

The [description proposal](../../resources/marketing/google-play/drafts/20261210/listing-en-US.proposed.json)
connects discovery, private dispatch, fleet/assigned-driver controls and shipment
tracking. Its short description is 78 characters and full description is under
4,000. It retains estimated-capacity/direct-agreement limits, optional location,
update-only Tracking, and accurate ID/code plus expiring-link wording. It makes
no physical photo-proximity or verified background-delivery claim. This copy
remains a draft, with no owner approval or submission recorded.

## Required order

1. Reconcile the owner's next batch with current main before packaging. This
   branch also contains the held Android GPS-only High-accuracy correction
   originally prepared at `0108a4ee`; it has not been built or uploaded.
2. Preserve existing source and installed acceptance limits. In particular,
   GPS-only background delivery still needs a qualifying installed-build check.
3. Qualify the final candidate, then capture/replace changed screenshots from
   that installed build. Record build code, locale, original dimensions and
   hashes. Retained older local proposals are not evidence of current uploads.
4. Review and submit the approved assets/copy with the mobile release when
   practical. Main listing graphics are shared across test tracks; check Internal
   and Closed presentation and any applicable custom listing separately.
5. Preserve the existing Closed tester enrollment and country targeting. Keep
   the Internal opt-in link private. Do not imply that a selected 12-person list
   proves 12 active testers or production eligibility.

The permanent pre-build screenshot procedure remains in
[Google Play setup](GOOGLE_PLAY_SETUP.md#screenshot-check-for-every-mobile-release).
Web approval/publication and Google's listing/build review are separate steps.

Operator previews, exact current text, retained installed comparisons and the
read-only audit receipt are in the primary checkout's ignored
`.local/post-release-readiness-20261209/play-listing-parity/` directory. They
contain no new production write or publication.
