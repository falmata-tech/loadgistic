---
id: FEAT-CSP-001
title: Private cargo-space photos and fresh-photo requests
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-CAP-001, FEAT-SHR-001, FEAT-CON-001, FEAT-ENT-001, FEAT-FLT-001]
problem: A shipper or broker assessing a partly loaded vehicle may need a recent view of its remaining cargo space, but a photo cannot replace the provider's reported capacity or become public evidence.
behavior: The currently assigned driver takes a cargo-space photo using the camera from Loadgistic. The server binds the attempt to the exact assignment and current route and can compare a fresh device reading with the vehicle's reported area. A provider owner may view and remove the photo. Only a permitted member of a workspace with a current vehicle-specific grant may view, request, or filter by these photos. Public discovery receives no photo signal.
contracts: [CargoSpacePhoto, CameraCaptureAttempt, PrivateCaptureLocationCheck, CargoSpacePhotoRequest, CurrentVehicleGrant, PrivatePhotoRead, PrivatePhotoFreshness]
observability: [cargo_photo_uploaded, cargo_photo_removed, cargo_photo_request_created]
rollout: Install a separate service-only table and private-file API after migration 218 is qualified; wire the private Capacity filter only after its current query contract is verified. Back up metadata and objects before a hosted migration. Enable the scheduled cleanup worker only after its exact production site, separate secret and retention behavior are reviewed. Rollback disables routes, filters and worker before the table is removed; uploaded private objects require a separate audited cleanup. No public map or historical proof access changes.
---

## Scope and authority

Given a currently assigned, active driver opens their vehicle's Capacity tools
When they take a cargo-space photo from Loadgistic
Then the app offers a live camera and review with retake, cancel and save. The driver cannot select an existing image for this proof. The server issues a short-lived, single-use capture attempt for the exact actor, vehicle, assignment, and route. The submitted image is decoded, re-encoded to JPEG with source metadata removed, and stored in a private bucket with server `receivedAt`.

Given the vehicle has a fresh report for its current assignment and a usable
device reading accompanies the capture, the server compares the reading with
that reported area using its saved radius and the reading's uncertainty. A
confirmed match shows **Near reported location**. A definite mismatch rejects
the upload and leaves the pending request and last saved image as they were.
Insufficient evidence yields **Taken in app** and **Location not checked**.
The exact photo coordinates and comparison distance never enter stored photo
metadata, API responses or buyer screens. This check records the camera-flow
and approximate location evidence available to the service. It makes no cargo
fit, verified GPS origin, or tamper-resistance claim. Eligible existing current-route images and operator-authored examples keep their camera/source labels. Historical files retain their evidence metadata and are outside the current-route workflow.

Given a driver loses their assignment while an upload is in progress
When the upload attempts to activate
Then it fails closed; no new photo becomes visible to a recipient or the public.

Given an assignment is moved, disabled, deleted, or assigned to a different driver
When the change completes, even if the same row is later moved back
Then its pending or active cargo-space photo is permanently retired and cannot reappear.

Given a provider owner opens their vehicle
Then they can inspect its current photo and remove it; the assigned driver may inspect, add, or replace a photo but cannot remove the provider's retained record.

Given a business owner or staff member has current `CAPACITY` permission in an active shipper/broker workspace and that workspace has a current explicit grant for the exact vehicle
When they open its photo metadata or image
Then the server checks the actor, workspace, vehicle, grant, sharing mode, account review scope, and current driver assignment again on that request
And returns no signed Storage URL or cacheable image response.

Given a grant or connection is revoked, Capacity permission is removed, the vehicle is reassigned, the driver is disabled, or the account review scope no longer matches
When an earlier viewer retries a saved image URL or mobile file request
Then the new request is denied and no old photo bytes or metadata are returned.

Given an unauthenticated visitor or a provider without this vehicle opens public Capacity, a public profile, a cluster, or an API
Then no cargo-space photo, storage path, presence flag, receipt time, or request identity is disclosed.

## Requests, freshness, and matching

Given a business Capacity member can currently see a shared vehicle
When they request a new cargo-space photo for the current route with an idempotency key
Then one pending request for that workspace, vehicle and current route is recorded and shown to the current driver/provider owner
And retries with the same key return the same request, while repeated fresh requests are limited per workspace and vehicle.

Given the current driver starts a camera attempt after a pending request and saves the photo
Then the request is marked fulfilled and its new photo may be opened only while the recipient's live grant remains valid.

Given a permitted broker or shipper opens Current route in Dispatch Vehicles
Then the current-trip photo and request controls appear on that route on web and Expo
And a confirmed request immediately shows its pending status and a way to refresh
And retrying an ambiguous request within the open record reuses the same key.

Given the assigned driver opens the photo action from their Capacity Home
Then a pending request is visible from the Home action
And the driver can preview and cancel a selected photo before it is uploaded
And a successful upload reports the saved result and refreshes the request state.

Given the fleet owner opens a vehicle's Capacity tools
Then web and Expo can view and remove its current photo using the existing
owner-authorized endpoint, and the assigned driver cannot remove another
owner's photo.

Given the business workspace selects the optional private-map photo filter
Then `photoPresent` matches only a currently visible photo, and `photoMaxAgeHours` compares server `receivedAt` with the server clock
And the filter composes with the existing vehicle and route matching before pagination, using server time for freshness
And opening the filtered private map URL restores the same photo filter and matching vehicles.
The private Capacity query accepts `photoPresent=true` and the optional server-age choices `12`, `24`, `72`, or `168` hours. An age choice implies photo presence. These fields never enter public Capacity queries or payloads.

Given a photo cannot be decoded, exceeds the size/pixel limit, has unsupported image content, or its object write fails
Then no active photo changes, no request is falsely fulfilled, and temporary objects are eligible for bounded cleanup.

Given a photo is replaced, removed, or abandoned after reservation
When the bounded private cleanup worker runs
Then private object bytes are removed and the photo becomes an inaccessible terminal tombstone, preserving any fulfilled request reference
And a temporary Storage or metadata failure can be retried without showing the old photo or delaying a successful upload.

The scheduled worker remains off by default. Hosted operation requires the
reviewed production `SITE_ID`/`URL`, matching `LOADGISTIC_CARGO_PHOTO_SITE_ID`/
`LOADGISTIC_CARGO_PHOTO_SITE_ORIGIN`, `LOADGISTIC_CARGO_PHOTO_CLEANUP_ENABLED=true`,
and a separate `LOADGISTIC_CARGO_PHOTO_WORKER_SECRET` of at least 32 characters.
Its signed background request cleans at most five due photos every 15 minutes;
monitor due-row age before increasing that batch or scheduling frequency.

## Current-route boundary

A current route is required to take, request, open, or match a cargo-space photo. Web and Expo show the photo under Current route. Upcoming routes show the transporter's estimated cargo space, and preferred coverage describes the areas or routes the provider serves. Neither has photo actions. A direct request for an old or upcoming route gets an actionable route-changed response.

Omitting the route ID resolves the vehicle's current route for compatible clients. The capture challenge carries the resolved route and assignment, so omitting the ID on upload cannot move an image onto a different route. A route change during capture or upload invalidates the old challenge or reservation. Explicitly starting the next route preserves its route ID and leaves its photo panel empty until the assigned driver takes a new photo. A request on the previous current route stops appearing as pending, and its request or fulfillment record remains in history.

Migration 338 retains stored historical files and their receipt metadata. Existing active photos for an upcoming route or general vehicle are archived in place, so starting a formerly planned route cannot make those images appear as current proof. Current grants, active assignment and review scope still govern all current image reads. Photo and freshness filters match the current route itself. Upcoming or preferred route matches cannot borrow a current-route photo.

Migration 341 closes the retired capacity report upload. A report with an old
photo attachment gets the current camera instruction before writing capacity or
file data. Reports without new proof still save normally, including older clients
that send an empty reference. Existing report history and saved images remain
available through their established rules. Photo downloads also require the same
authorized Storage object after the file read. The rollback-only capture test
proves a legacy report cannot attach a new image and current-route capture still
works.

## Transport and verification

Web image reads use a private, no-store API response. Native reads use the same live authorization with a bounded base64 response under Bearer authentication. Upload and request commands accept current web or native identity through the existing authentication path. The capture endpoint accepts `vehicleId` and an optional `routeId`. Bounded multipart upload uses `vehicleId`, optional `routeId` and device reading, the issued `captureId`, and the image. Only the derived `captureVerification` result enters authorized photo metadata. The native client fetches the supplied same-origin `contentPath` with its Bearer token and `format=base64`. Storage references and signed URLs stay server-side.

Apply migrations 329 and 338 before releasing the current-route camera clients. Older app builds can
read and request photos and require an update to take a new one. Keep historical
images and receipt times through a rollback. Qualify the exact signed Android
camera and foreground location flow before widening distribution.

Tests must cover assignment and owner authority, current and revoked grants, business team permission, review isolation, public/anonymous denial, request idempotency/rate limits, upload sanitization, stale assignment between reservation and activation, no-store reads, and private-only photo filtering. Do not call a photo verified cargo-space proof or infer fit from it.

Tests: `tests/cargo-space-photo.test.mjs`, `tests/cargo-space-photo-routes.test.mjs`, `tests/cargo-photo-worker.test.mjs`, `tests/private-cargo-photo-filter.test.mjs`, `tests/sql/cargo-space-photos.sql`, `tests/sql/cargo-space-photo-filter.sql`, `tests/sql/route-cargo-photos.sql`, `tests/e2e/cargo-photo-business-reads.spec.ts`, `apps/mobile/tests/cargo-space-photo-camera.test.mjs`, focused web/Expo photo and private-map filter workflows after the UI integration. Native camera capture and upload still require an installed-device test before claiming that capability verified.
