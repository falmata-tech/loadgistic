# Current work and release status

## January 1 · Release rehearsal

The 5,000-vehicle gate caught repeated expansion of route previews that
could never match the requested configuration. Migration 441 narrows the
preview batches using the existing vehicle filter. The nine local comparisons
preserved returned JSON, order and function permissions. Review the scale
receipts and existing data before approving the exact release.

The owner authorized starting the release. CI, cutover and Play status must be verified separately. See the
[release register](operations/RELEASE_SCOPE_REGISTER.md) for the scope,
migration review and Android version.

- The first web pass captured 104 screen states in nine roles at desktop
  and phone sizes. The separate operations pass exercised a dispatcher
  returning to the fifth shipment, a manager editing dispatch groups,
  driver capacity validation, camera requirements and fleet management.
  Loading and unloading now show the missing photo before Save is enabled.
- Direct translated visits can save the chosen language. Local browser
  prefetch and router reads preserve it. Include profile metadata and
  translated pages in the compiled browser checks.
- Isolated replay through 441 covered 435 migration files and 187 catalog
  checks. All 73 earlier rollback suites passed through 440, with three
  focused suites repeated at 441. The installed 5,000-vehicle check passed.
  Check the live upgrade separately.
- Android handles incoming preview group changes without replacing a
  signed-in team's dispatch selection. Confirm app links on a Play install
  before promoting a build to the next track.

The internal walkthroughs and the test inventory are in
`.local/jan1/release-review/`. Record the final source and check results
there. Keep these local recordings out of the release.

## January 1 · Dispatch decisions and reserved shifts

The local visitor preview gives the same van different assignment choices
in direct freight, express parcels and depot transfers. In signed-in group
setup, existing use-specific hints remain readable. New groups use the
same three workflows as the planner. Each job keeps its own vehicle terms.

Migration 439 adds private fleet shifts, driver replies and scoped activity
alerts. Dispatch sent one overnight shift across two reserved vehicles
from different partners. A company driver reported a blocked gate and a
solo owner operator confirmed readiness. The manager could read the
issue. The dispatcher opened the ready vehicle's parcel assignment in
Chrome and the Android development client. The temporary local agreements,
shifts and replies were removed by exact IDs and checked for absence.

Migration 440 addresses the fleet manager timeout. Eleven before/after
response comparisons matched locally. In three post-install reads the
15-vehicle workspace query took 83–119 ms. Development page timing includes
work outside that query. See the [pilot steps](operations/DISPATCH_PILOT.md#plan-a-shift-across-transporters).
Local QA files are under `.local/jan1/shifts/`. The emulator used cached
tiles with external networking disabled. No production release or store
build was made for this change.

After refreshing local examples twice the private preview returned 19
distinct vehicles, including 6 express, 9 depot and 17 direct matches.
Membership overlaps. The local quality run passed 2,594 tests. Mobile
passed 1,088 plus type checks and lint. The four database suites for
groups, agreements, shifts and provider fleets rolled back cleanly.
Desktop web, phone web, Expo web and the local signed-in manager form
were checked again. In the 320px group editor, the action stays visible
when the last vehicle is selected. Local chapter playback was checked
at 390px and 1300px in `.local/jan1/shifts/Dispatch.html`.

## January 1 · Dedicated time in Dispatch

An active reservation now shows its end time in East Africa Time to
authorized dispatch map readers on the reserving team. The vehicle card
keeps capacity visibility and the dispatch reservation separate. A hold
takes priority. Expiry or a failed refresh removes the deadline.
[How the parties share control](operations/DISPATCH_PILOT.md#who-controls-a-dedicated-vehicle).

Migration 438 passed the local SQL rollback and installation checks for
the team, another team, expired agreements and removed grants. Evidence
is in `.local/jan1/deeper-db/reservation`. Nothing was applied to a hosted
database.

The local signed-in browser check used controlled response values for the
reservation, sharing and pickup rows. The 320px, 390px and desktop layouts
fit the actions after adjusting the card. See
`.local/jan1/workflow-office/reservation-notes.md`.

On Android 15 the map renderer exited when returning from a selection to
the vehicle list. The map now suspends feature reads through that transition.
A fresh local development client session passed the original Back sequence,
two more direct marker returns and the zero versus unreported checks. The
test used cached tiles in airplane mode and a local API. See
`.local/jan1/deeper/ops-map-mobile-notes.md`. Native type checks, lint,
1,076 tests and the 1,458-message translation inventory passed.

## January 1 · Dispatch decisions by group

A driver or fleet manager can report extra pickup visits and depot status
with current capacity. A logistics team uses these reports on the map,
in the vehicle list and in Assign shipment. Freight continues to use route
and space, with vehicle use agreed on each job. The [dispatch desk guide](operations/DISPATCH_PILOT.md#run-one-vehicle-in-different-groups)
describes the reporting rules, expiry and handling of missing information.

Migration 437 was applied to the existing local database. Local SQL checks
covered private sharing, group access and vehicle workload. A driver saved
both answers and the same vehicle was used in two group-specific drafts.
The temporary example grant, groups and report were cleaned up afterward.
The refreshed sample roster has 19 vehicles across eight transporters, with
overlapping groups of six, nine and seventeen. Visitor actions stop at sign-in.

Local evidence is in `.local/jan1/walkthrough/Dispatch.html`, with two
recordings, plus `.local/jan1/deeper-db/operations/REVIEW.md` and
`.local/jan1/guest-actions/QA.md`. Web quality passed 2,580 tests.
The public dispatch and transporter browser selection passed seven cases.
The short phone viewport case only runs on the mobile browser project.

No release build, hosted changes, production refresh or store submission.
A clean database replay through 438 and a Play-installed check remain
release work.

## January 1 · Dedicated vehicles and assignment controls

An accepted agreement reserves each selected vehicle for one logistics team.
The proposal and review screens explain the acceptance deadline, who can do
new work and when a reservation can end. See the [dispatch desk guide](operations/DISPATCH_PILOT.md#pick-the-relationship-first).

Migration 436 marks a shared vehicle unavailable to other teams while
reserved, or to any team when a tracking hold applies. It omits the other
team's identity and reason. Dispatch hides new assignment actions on that
vehicle and its routes. Recovery excludes incompatible replacement vehicles.
The existing assignment rules still check requests at save time.

At 320 and 1366 pixels a local dispatcher kept the selected vehicle open
as a simulated restriction appeared and cleared. Database transactions
separately checked commitments, pending offers, transfers and holds.
The stop editor keeps a reopened pin centered and requires a pickup date
for a timed pickup. City-only intercity destinations can still be saved.

The latest local checks passed 2,563 root tests, 1,058 mobile tests, both
typechecks, mobile lint and all 1,447 explicit mobile translations. The
disposable database applied 430 migrations through 436 and passed 154
readback checks. The local example refresh matched all 18 managed records
and the map and search checks passed again. Android emulator checks of
group switching and assigned work preceded the last availability and stop
editor edits. The final mobile changes still need installed-build coverage.
No hosted changes, release build or store publication in this review.

## January 1 · Dispatch groups and interregional parcels

In signed-out Dispatch, Express parcels shows courier motorcycles, cars and
cargo vans. Direct freight and Depot transfers use their own shortlists.
The map, list and transporter search start from the same managed vehicles.
A van can serve several groups. A signed-in team chooses group membership
explicitly. Each request rechecks the team's current access. The signed-out
vehicle types never authorize a shipment. See the
[dispatch guide](operations/DISPATCH_PILOT.md#try-different-dispatch-groups).

Local readback after the example refresh found 19 Dispatch vehicles across
eight transporters. The signed-in dispatcher saw one authorized vehicle
in the test group and retained the group when opening the map from search.
Driver and logistics manager checks used an installed Android 15 development
client and the local API. Browser checks also covered admin, staff and
support tasks. No hosted changes or release builds were made.

A new disposable database applied 429 migration files through 435 and passed
150 checks, including the group search grants. The shared development
database has a historical migration ledger ending at 403 and separate
local applications. Its ledger remains unchanged. The version 435 refresh
and recovery guard, 2,559 root tests and full web typecheck passed.

## January 1 · Following shipments between offices, vehicles and stops

The dispatch desk now keeps the selected stop or filtered result when a
dispatcher returns from a linked shipment. A driver sees the same shipment
number on a run and its job. Each leg keeps separate proof and customer
access. An authorized office can resolve an active handover after the
prior leg's guest access ends. The revised database checks bind related
deliveries to the same vehicle and serialize competing decisions for that
trip. See [the desk guide](operations/DISPATCH_PILOT.md#which-number-should-i-use)
and the [tracking contract](../specs/features/FEAT-TRK-001.md#office-and-driver-continuity-across-jobs).

Local verification passed 2,538 web tests and 1,029 mobile tests. A clean
database applied 428 migration files through version 434 and passed the
permission check and 146 catalog checks. Sixteen rollback-only SQL suites
used the development fixtures. A local production build passed focused
Chrome checks at 390 and 1,366 pixels. The Expo web checks covered the
dispatcher and assigned driver. Installed Android and hosted services
remain outside this pass. No migration history was edited or deployed.

## January 1 · One dispatch desk for mixed work

The working copy uses five task walkthroughs. The same business can offer
several services. A vehicle can appear in several groups. A dispatcher
chooses shared space, exclusive use or confirmation with the transporter
per job. Drivers keep control of their actual report and can offer time-limited
local availability. Dispatchers can reuse a pickup or record a depot receipt
before assigning an onward leg. Migrations 431–434 are local. See the
[dispatch desk guide](operations/DISPATCH_PILOT.md) for the workflow.

The public introduction now leads with “Build your own freight network”.
One post-loading action takes an assigned driver to the vehicle's report.
A timer test covers a fleet-managed driver's local availability ending while
the screen remains open. Local tests passed with 2,529 web checks including
Mailpit and 1,024 mobile checks. Local browser review covered a driver
accepting shared use, a follow-up pickup and a disputed depot receipt.
Chrome and Expo web results do not establish installed Android behavior.

## January 1 — Earlier dispatch design (superseded)

The local walkthrough separates vehicle access from shipment type. The
twelve combinations use the same underlying partner, assignment and
capacity rules. A courier can offer a full vehicle or share space. A group
suggestion stays optional. Opening a route shows the authorized vehicle
timetable as context. Only the dispatcher chooses shipment dates.

Local migrations 429 and 430 pause ineligible offers and extend the
authorized driver's active list. A paused request can still be declined
or withdrawn. A pickup window on a new request needs a day. Older undated
windows retain their hours. An issue can arise before loading, so the
active list shows the agreed stops without inferring which one is next.

Chrome checks covered a dispatch group, both managers' reservation forms,
a local delivery declined over a conflict and a shared load accepted after
overriding the group suggestion. The office saw four active jobs and one
pending become five active and zero pending. On a phone the driver opened
the accepted order from Home. Solo, self-managed and assigned drivers
tried load and stop settings and cancelled without publishing. Browser
replays simulated an interrupted job, an older undated window and paused
acceptance. Database rollback checks covered dispatch restrictions.
The private shipment details now show the assigned driver's reference
when it differs from the office references. This lets both people confirm
the same load by phone without exchanging a customer access code.

The local quality run passed 2,519 web tests and 1,020 mobile tests.
Focused checks covered the final small-screen schedule changes. See the
[dispatch guide](operations/DISPATCH_PILOT.md) and
[release scope](operations/RELEASE_SCOPE_REGISTER.md). Native installed
behavior, device alarms, push delivery and hosted scheduling still require
separate qualification. No production rollout in this pass.

## December 31 — Dispatch groups, driver workload and couriers

Local migrations 416–428 protect GPS assignments, limit incident area
access, add group-specific dispatch checks, prioritize existing driver
work and restore courier motorcycles and cars. The public walkthroughs
use synthetic stops. The local QA pass covered the group life cycle in
Chrome, all five guest choices at 320 and 1366 px, mobile components,
local OTP sign-in and isolated permission checks. See the
[dispatch pilot guide](operations/DISPATCH_PILOT.md) and
[release scope](operations/RELEASE_SCOPE_REGISTER.md). Physical device
alarms, native background delivery and hosted scheduling still need
qualification. This is local work.

A manager created a local group and a dispatcher sent a shipment to the
assigned driver. The driver accepted it on a narrow mobile view. The
office saw the pending count fall from one to zero and active work rise
from three to four. The driver could distinguish local stops and open the
correct shipment. A separate rollback test covers changing drivers and
returning to the same assignment, delivery retries, customer link expiry
and the second shipment remaining open.

On a second signed-in run the dispatcher chose Local delivery and supplied
two EAT windows. The driver reviewed the offer and declined. The office
returned to four active and zero pending. After that run we shortened the
driver card, kept the verification summary and replayed its layout on phone
and desktop. Verify on an installed client before a release.

## December 31 — Private phone interruptions and optional review

Local migrations 412–415 add separate permission for work-hour and trip
checks. Unreported interruptions under new terms stay outside the staff
queue. Older GPS terms keep their accepted review rule. See the
[office guide](operations/DISPATCH_PILOT.md) and
[release steps](operations/RELEASE_SCOPE_REGISTER.md).

Ten local SQL checks passed. Signed-in Chrome verified a private work-hours
record, a partner requesting review and staff resolution. The temporary
records were removed. Mobile components were checked in Expo web with
synthetic responses. Native background delivery and the hosted scheduler
have not been verified for this change. No hosted settings changed.

## December 31 — Dispatch operations and private tracking widget

Local follow-up to private stops, based on `c09bab34`. The [office guide](operations/DISPATCH_PILOT.md)
covers one-off work, recurring assignments, vehicle agreements, group
filters, separate recipient decisions and recovery instructions. Logistics
Teams can try four example workflows without changing their permissions.
Staff can review work-hours interruptions separately from trip decisions.

The [Loadgistic widget handoff](operations/TRACKING_WIDGET.md) covers
customer tracking inside a partner site, including a second frame inside
a CargoChatter widget. Local Chrome checked two ancestor levels with a
temporary Supabase shipment, an expired link, a wrong code, a successful
read, one customer opening and a refresh after revocation. Additional
synthetic checks covered blocked storage and unapproved sites.

Migrations through 411, managed fixture refresh and verification are
local. No partner site, hosted database, store listing or deployment was
changed. Require a separate decision on host origins and GPS operations,
and check installed mobile behavior before a release.

## December 31 — Private stops and delegated dispatch

Local work based on main `c09bab34`. Migrations 401–403 apply only to
the local database. In a logistics team's Tracking workspace, a dispatcher
can keep the usual city route or add named map pins, a consolidation point,
instructions and time windows. Pickup and delivery can share a city when
the pins differ. Saved places stay within one team. A shipment keeps its
original directions if a manager removes the saved place.

A manager can grant assignment access to an eligible staff member and
revoke it without removing read access. The grant resets on a membership
change. Customer links, agreements and approvals keep their existing
authority checks. Assigned transporters can see job directions during
the active shipment. The customer view omits the private stop fields.

Local checks include the SQL access and request tests, repeat example
data refresh, Chrome at phone and desktop sizes and the Expo web preview.
The brokerage has three saved locations. A second office has none.
Use the marketing handbook for the local walkthrough. Verify the installed
app, migrations and release gates separately before hosting these changes.

## December 30 — Pilot database fixture

PR 66 validation exposed a missed reference in the isolated pilot ID
conversion. Migration 399 stores first-vehicle order outside the public
schema. The test generator now converts both keys, checks the original
positions and restores constraint timing before testing the pilot. This
changes no deployed SQL or customer data.

## December 30 — Directory access during deployment

Scope contact resolution to the authenticated viewer. Retire the old
server's direct access to transporter listings, profile handles, portraits
and the profile sitemap in migration 400. Hosted changes are pending.

## December 30 — Tracking requests and account verification

The team tracking summary now reports a vehicle request only when the
server confirms one for this shipment. After returning from search, the
browser check waits for the selected shipment response before checking
the vehicle controls. The driver document screen explains optional review.
The platform team view explicitly shows unassigned staff. Admin account
details use the same transporter profile wording as the directory.

The Android lockfile updates address three newly flagged packages. The
dependency review still checks the complete audit and exported runtime.
The earlier unsigned Android package and CI results predate these changes.
See the [release register](operations/RELEASE_SCOPE_REGISTER.md).

## December 29 — Verification and vehicle visibility

A logistics team can receive a shipment before review. New customer links
now use the same current owner ID, business license and address checks as
private network access and dispatch. Existing agreed work, link revocation
and support remain available. A handoff ends prior direct customer links.
Web and mobile explain the consequence and direct users to the documents.

The first active Solo Owner Operator vehicle can be shared without proof
only while the owner drives it. Keep its unverified label. No partner grant
or verified fact is created. Vehicle authority still applies to additional
vehicles, other drivers and every fleet vehicle. See the
[access guide](operations/TRANSPORTER_ACCESS.md) for exceptions and the
[release register](operations/RELEASE_SCOPE_REGISTER.md) before publishing.

Local Supabase matches migrations through 399. All 15 focused database
scenarios, 2,436 web tests, 942 mobile tests and six desktop and phone
browser checks of link issuance and revocation passed. The owner, driver
and Trust workflow passed on desktop and phone, including Expo web. Use
the filtered document URLs for repeated reviews and keep the separate
teardown step. The new scope supersedes the earlier review
for b75d0e7d and requires fresh CI and Android release evidence.

The partner walkthrough reproduced a delay between accepting a connection
and receiving its vehicle-sharing choices. Both entry points now wait for
the server refresh. Nine focused tests passed. The phone web and Expo
walkthrough then completed with a new connection, an explicit vehicle grant,
a saved route, a shipment and separate owner and staff sessions. The staff
member could open the shared shipment. The API withheld its location and
denied team management. The fixture confirmed cleanup.

## December 28 — Android Dispatch toolbar

An API 35 development client showed two narrow strips instead of Search
and Filter on guest Dispatch. The toolbar now measures those labels before
shrinking controls. A team with saved lanes still shares the available width.
The emulator showed both labels and a clear gap above the filter sheet after
the change. All 35 focused map and search tests passed.

One development-client restart during the Metro change crashed in native
mounting code. The next launch opened Discovery. Repeat cold launches and
warm resumes on the Play-installed build before promotion.

## December 28 — release verification

[PR 66](https://github.com/falmata-tech/loadgistic/pull/66) remains open.
The [browser run](https://github.com/falmata-tech/loadgistic/actions/runs/52235564331)
exposed stale test steps and product issues. Corrections include making the
driver map radius visible on first render, separating overlapping routes,
keeping the filter sheet clear of map controls and distinguishing private
vehicles in the owner's roster. The revised mobile code needs a new bundle.

Local checks now follow the current fleet and dispatch controls. They verify
return to a filtered map, email signup with a wrong-code retry, photo recovery,
shipment completion and the owner's review. The signup check records its
fixture before sign-in and verifies cleanup in a separate teardown step.
The email return for a logistics team now opens business Tracking directly.
Phone and desktop browsers verified the team-scoped session, publication of
one review, rejection of a duplicate and the saved rating after reopening.
The personal Tracking destination is unchanged.
Production and both Play tracks remain unchanged pending the release gates.

## December 27 — navigation, shared links and release checks

The owner requested production preparation and publication after the remaining checks. PR #66 is under review. The live web and Play releases have not changed. The [release scope](operations/RELEASE_SCOPE_REGISTER.md) tracks the remaining approval and installation checks.

Work appears first for each role. More keeps the other tasks reachable on tablets and phones. About, Privacy and Terms stay together above the installation options on the web. The sidebar fits its contents with compact, evenly divided groups. Administration now shows the GPS assignment and last report up front. Web and Android hide invitation links when the matching invitation has expired, was used or was revoked.

The local production build returned all 22 sitemap pages with their intended title, language, canonical and social card. Eleven restricted entries stayed out of search and social previews. Android now handles the localized home and About pages. Consent screens can open browser policy pages without returning immediately to the same dialog.

The clean SQL rehearsal applied 391 files through migration 397. The local upgrade, access and missing-migration checks passed. CI now includes six previously omitted database cases. The installed app and store listing still require release-specific verification. See the [security review](SECURITY_REGRESSION_REGISTER.md) for the optional SVG dependency checks.

The local Android 1.4.5 (21) development install covered sign-in for a logistics team, fleet operator and assigned driver. I opened the active shipment from Home, verified a background report in the database, and checked lease revocation on sign-out. Returning from Android permission settings now retries a due capacity report without prompting again. A specific push delivery status replaces the generic connection advice. Both changes passed an emulator retest and 938 mobile tests. Phone registration and the ongoing Android service notification worked. A single consented developer test reached the Android notification shade while the app was in the background. Tapping the notification returned to Updates. The test called the delivery provider directly. Production events and Play-installed delivery still require verification. The development key does not establish Play domain verification.

The initial validation and operations runs both stopped when an off-duty fixture inherited a driver's attributed partial-space estimate. PostgreSQL rejected the row under the expected constraint. The fixture now clears the three attribution fields and keeps the original report intact. A rollback-only check reproduced the rejection and accepted the corrected row. The Tracking verifier also needs a logistics workspace for the recipient. Preserve the negative tests for a personal account and a stale workspace when testing a newly registered team.

On an isolated Supabase instance using separate loopback ports, the clean import created 154 synthetic accounts and 143 capacity rows. All twelve verification scripts passed, including the off-duty transition and both tracking denials. The temporary seed adapter was pinned to the isolated API. The default port and its preview data were untouched. All 2,428 web tests passed. The follow-up type check passed after aligning the sidebar test's type import with the existing browser tests.

## December 27 — from the driver map to an assigned shipment

Local work. An assigned driver, self-managed driver or driving owner can
open an active shipment from Home. Several loads open a five-row chooser.
Each agreement keeps its own progress, evidence and location rules. The
vehicle retains its capacity estimate and map route. Incoming requests
belong in Updates. Completed and cancelled shipments remain in Tracking.
See [the Tracking rules](../specs/features/FEAT-TRK-001.md).

The web and Expo maps group the available space and location source on
the vehicle. On a narrow screen the stop sequence wraps with the arrows.
This leaves space for location warnings, map controls and active work.
See [the interaction guide](operations/UI_CONSISTENCY.md) and the
[notification coverage by role](operations/NOTIFICATION_REVIEW.md).
A pending photo alert follows the driver's permission to upload the
requested photo, independently of who can edit capacity.

Local checks included the database access and paging scenarios, the full
web and Expo automated suites, saved shipment detail and return to Home,
an interface fixture with six loads and withdrawn access, compact route
layouts, and selected fleet, logistics, driver, support and admin screens.
The local review gallery separates route inventory from observed screens.
It includes 74 phone and desktop views. The inventory contains 87 web
pages, 42 Expo routes, 263 route handlers and 19 shell or fallback files.
Both gallery layouts and the assigned-shipment round trip passed in
Chrome. The 2,413 web tests and 931 mobile tests passed with no skips.

The managed local preview had run for about 35 hours. The final Home
reload after returning On Duty once took 30.7 seconds. After restarting
that preview, this reload took about one second and both driver location
journeys passed. Keep the original 30-second reload limit. These are
development observations. Production latency needs separate measurement.
Support and fleet navigation initially logged intermittent hydration errors.
Fresh ordinary and fast-resize reruns passed with error assertions. The
original cause is still unconfirmed.

Expo browser checks do not cover Android delivery, native map gestures or
background location. Review migrations 395–397 against the release target
before deployment. No production data, hosted delivery or store changes
were part of this pass.

## December 26 — driver controls and workspace checks

The web and Expo driver maps now put signal actions on a single floating
strip. On web, photo requests and arrival reviews stay on their respective
controls. A driver can select an inherited route separately from the editable
preference. The fleet editor still targets the saved assignment record.
Tablet fleet navigation and narrow invitation controls received layout fixes.

The account security screen accepts renewed email-change state on refresh.
Opening Tracking from a partner keeps the shipment list workspace-wide.
Only a new request carries the selected partner into vehicle search.
Verification expiry pickers use the server's UTC date. Staff attention links
open the authorized case or document without silently taking a waiting chat.

Phone fleet editors on web and Expo use the same compact controls as
Driver Home. At 390 × 844, the signed-in driver map grew from 399 to
606 CSS pixels high. The web fleet editor grew from 270 to 402 pixels.
A landscape guest can reach the map and task switcher in the same view.
The desktop editor reports mapped fleet preferences even when the pair
has no separate preference.

Local checks covered 72 browser states and 475 visible control instances.
Additional journeys exercised four languages, large text, rotation, phone
location refresh and persistence, route selection, access withdrawal,
current-trip camera requests with simulated input, and the return from
driver Home to the correct shipment. Expo web covered fleet, assignment
and employee screens. These checks exclude an installed Android build,
production delivery and services. Source inventory and browser captures
are separate in `.local/map-controls-dec26/MAP-REVIEW.html`.

On http://127.0.0.1:3100 the local fleet manager opened driver assignment,
cancelled a GPS source change, opened current capacity and reviewed the
vehicle and its documents. The saved location source was unchanged.
The photo and radius controls were reachable at 320, 390, 900 and 1440px.
Web and mobile suites passed (2,389 and 909 tests). A local repeat request
took 550 ms for Discovery, 885 ms for Dispatch and 504 ms for Manage Fleet.
These measure HTML responses only. Production rendering and map tile
timings still need separate evidence.

## December 26 — signed-in maps and driver route choices

The web and Expo introductions now cover both fleet management and dispatch.
On vehicle maps, current routes use solid cobalt, planned trips use deep blue
dashes and preferred routes use thicker slate dashes. The location circle
retains the authorized radius even at wide zoom. Opening a route isolates it.
Closing returns to the vehicle. The web map now fits the actual width beside
the inspector. Driver Home on Expo lists multiple preferences by their stops,
keeps the selected geometry through refresh and prevents edits to inherited
coverage.

Local verification used a fleet owner and a logistics team on desktop and
narrow phone layouts, plus an assigned driver in Expo web. Two private
browser tests now establish an accepted relationship and grant instead of
expecting temporary vehicles in the fixed guest roster. The live update test
observed 80% change to 60% without reloading, then cleared the selection on
revocation. The shared section test measures the screen position of the
vehicle and both route anchors after each inspection at two zoom levels.

The local guest roster check returned 19 vehicles from eight transporters.
Web quality passed 2,379 tests and type checking. The focused mobile map
run passed 179 tests and the mobile typecheck passed. Installed Android and
hosted services were outside this local pass.

## December 26 — account entry and customer tracking

The six guest workspaces keep **Sign in** and **Sign up** in the header on
web and Expo. The introduction no longer repeats Sign up. The account form
keeps the relevant audience selected and lets the visitor change it. Private
invitations and tracking links keep their own access steps.

Local Chrome and Mailpit checks covered rejected and accepted codes, consent,
both onboarding choices, partner return, sign-out and token renewal. The
Expo check used a browser. Production email delivery and installed Android
remain open. The local preview uses Turbopack. Compare cold compilation
and repeat requests separately before making any production speed claim.

Migration 395 validates the requesting workspace under the tracking link
issuance lock. The local rehearsal included reapplication and rollback.
Desktop and phone browser checks covered shipment access and revocation.
An early location-radius assertion failed once. Repeated local checks
passed without disclosing the more precise capacity point. Keep the
strengthened radius regression in the release run. This work is local.

## December 26 — map selection, Discovery and shipment permissions

Local changes only. Expanded groups use individual pins and connector lines.
Use List to compare members. Large groups retain a fallback. Guest Dispatch
and Partners share a 19-vehicle roster from eight example transporters.
Discovery shows preferred coverage and explains protected signals in place.

Migrations 390–394 are applied locally. Keep 392–394 together for rollout.
The [role guide](operations/TRANSPORTER_ACCESS.md) describes the three-vehicle
minimum, the assigned driver's permission to add a logistics team, and the
effect on existing customer links. Native installed checks and hosted rollout
remain separate.

A late map mount now waits for bounds before unfiltered network polling.
Profile recovery in the mobile client preserves the signed-in scope. A
status-only shipment has no location switch in the customer link form.

The local review covered 14 browser map scenarios and six signed-in browser
walkthroughs on desktop and phone-sized viewports, including opening and
revoking a customer link. The signed-in Expo web profile walkthrough used
simulated pending and accepted relationships. Guest roster verification
matched 19 vehicles across eight transporters. Local type, mobile lint,
spec, source and workflow checks passed. This is local evidence only.

## December 25 — map space and one planned route

Local only. Reviewed the [workspace sizes and loading](operations/RESPONSIVE_PERFORMANCE.md).
Selecting a signal isolates it on the map and opens its own details. Vehicle
previews keep the current space and route. The signed-in and guest workspaces
use the available window size and show pending content at its destination.

Migration 388 keeps one planned route, separately from the current trip.
The app no longer offers an older multi-trip editor or a numbered plan selector.
Existing history stays protected. Cargo photos require the current trip.
Migration 389 aligns saved lane distances with the Dispatch search range of
5–300 km. Both migrations have been applied locally. The signed-out data
check covered 27 example transporters and 88 vehicles. Hosted rollout and
installed Android verification are separate.

## December 25 — previews, records and workspace navigation

Local candidate. See the [interaction guide](operations/UI_CONSISTENCY.md),
[signed-in workflows](operations/UI_SIGNED_IN_REVIEW.md) and
[public and Expo workflows](operations/UI_PUBLIC_AND_APP_REVIEW.md).
The review indexes 87 Next.js pages and 42 Expo route entries, including
aliases. Browser checks cover selected journeys. The shared map preview,
record feedback, document controls and guest entry changes have no schema
or hosted rollout in this pass.

## December 24 — shipment requests and vehicle access

In Dispatch, **Assign shipment** opens a request for the selected vehicle.
The logistics team can leave without sending it. Tracking starts when the
transporter accepts. A transporter recording an agreed load keeps **Start
Tracking**. Tracking stays in the signed-in navigation for both audiences.

Manage Fleet handles drivers, location sources and capacity. **Who can see
it?** shows the existing access policy without a capacity Save action.
Owners can open **Manage partners** with the vehicle selected and return
to the filtered map or capacity form. The assigned driver’s capacity sheet
is read-only for sharing. Existing server permissions still apply.
Partner-first sharing shows effective access by vehicle and avoids claiming
a vehicle is unshared when legacy grants cannot be attributed.

The transporter preview adds **Manage partners** alongside Manage Fleet
and Discovery. Visitors can explore sharing from either direction.
The common introduction uses a shorter phone layout and a Sign up link
that preselects the audience. Visitors can change the selection.

Local checks covered logistics, fleet, owner, self-managed and assigned
driver paths, mobile web and Expo browser views. Four languages were
checked at 320, 360 and 412 pixels on web. The local roster matched
27 transporters and 88 vehicles. The role walkthrough stopped before
sending a request or changing a grant. No installed Android or production
release was performed in this pass.

## December 24 — partner profiles, fleet sharing and dispatch

The signed-in partner list opens the transporter profile. An accepted
relationship shows **Connected** and **Shared vehicles**. A profile opened
from Dispatch returns to the selected vehicle. On mobile the vehicle
summary opens a sheet. Discovery uses the same pattern for public coverage,
while Dispatch and fleet tools use their own authorized actions.

A transporter can choose a partner first and keep that partner selected
while reviewing a vehicle share. The web confirmation names the vehicle
and recipient. The general Vehicle sharing tab clears the partner filter.
The signed-out **Manage partners** preview reads managed dispatch examples
only. Its count comes from visible vehicles, never from all listed vehicles.
No production data, release or access grants changed in this review.

Local readback matched all 27 managed transporters and 88 visible vehicles
between the preview roster and Dispatch. A cross-transporter vehicle query
returned no match. Desktop and narrow Chromium checks followed partner
profiles, selected vehicles, return navigation, sharing confirmation and
recovery after an unavailable roster. The 320-pixel partner preview was
reviewed in English, Amharic, Afaan Oromo and Somali. Expo web checks covered
both signed-in roles, the visitor round trip and compact partner actions
in English and Afaan Oromo. No installed Android check or live grant was
performed. The preview roster may take several seconds to load. One local
read returned 503 during heavy development load. Retry kept the search.

## December 23 — partner vehicles and signed-in map review

Dispatch Vehicles assumes a partner already shares the vehicle. Discovery owns
connection requests. A visitor can inspect a vehicle and its signals. Call and
Start Tracking lead to sign-in without carrying over an example identity.
Signed-in members keep their permissions. An open route has one Tracking
action with the route and vehicle IDs. Returning from Tracking or the private
vehicle profile brings the dispatcher back to the same vehicle.

On phones, open the vehicle for documents or use Capacity signals for the
location and trips. Saved lanes stays alongside the tabs even when a partner
filter is active. Fleet managers can open the vehicle, check its assigned
driver and source, and manage capacity from the map. The driver map keeps
the privacy radius and cargo photo reachable. Planned route editing starts
at the cities. The location editor distinguishes the last saved radius
when it differs from the next update.

Local walkthroughs used logistics team, fleet manager, solo owner and
self-managed driver sessions. The screenshot index is
`.local/dispatch-partners/review.html`. Web checks included the return
from Tracking and the partner's shared vehicle list. Expo web covered
signed-in logistics and fleet controls. The mobile Tracking handoff was
checked through the destination URL. Confirm the loaded form and device Back
on an installed build before release. No live calls or shipment requests
were made.

A busy development machine triggered read timeouts and a database
cancellation. Retry now keeps the current vehicle context. A temporary
mobile session error must not switch a member to the signed-out preview.
Production performance cannot be inferred from this local run.

## December 23 — smaller controls and direct record views

Local changes only. Phone fleet maps now open a selected vehicle with its
driver, source and first actions together. The map key and capacity signals
each have a separate, dismissible view. Dispatch and Discovery keep space
for the map. A transporter with one available vehicle can inspect who sees
it directly. A filtered fleet still has a vehicle chooser. An unavailable
vehicle link must never switch silently to a different vehicle.

Account tasks keep document status and renewal actions together. Driver
assignment limits are visible when changing driving mode. Tracking and
Support keep the active record or conversation in view. In the mobile app,
Tracking opens with search collapsed. Refresh on a transporter’s unfiltered
list also checks pending requests. The logistics team’s Shared shipments
tab includes shipments shared with the individual account. Admin records
put less frequent actions under More and preserve the queue search when
opening unloading appeals. Document review keeps expiry and replacement
warnings visible with licensing guidance at the decision.

The local review index at `.local/fleet-clarity/review.html` separates
route inventory, browser captures and focused task checks. Recheck native
gestures, safe areas and hardware Back on an installed build before release.
No production rollout is part of this review.

## December 23 — profiles, renewals and mobile tasks

Local migrations 384–387 add structured services, vehicle needs, service
areas and ordered routes. A business can submit a later-dated replacement
before approval expires. Staff see the business identity when reviewing it.
The existing approval remains effective only until replacement or expiry.
Visitors see managed examples. Members can find active business identities
without gaining private contact details or permission to connect.

A known-account search opens the same logistics team profile as Discovery.
Filters and short tasks leave their original screen visible. Driver controls,
saved lanes, shipment search and staff review have narrower layouts for phones.
See [the implementation and pilot checks](operations/PROVIDER_AND_PLATFORM_AUDIT_2026-12-23.md#follow-up-implementation-in-local-development).
These changes have been tested locally. Hosted migrations and store releases
are separate.

## December 23 — member discovery and business verification

Local migrations 378–381 add discovery by city and service coverage, protect
replacement documents and allow signed-in discovery of active business names
and handles. Publishing contact details and becoming eligible for partnerships
are separate decisions. See [the workflow review](operations/PROVIDER_AND_PLATFORM_AUDIT_2026-12-23.md).
The change also corrects planned-route results, staff interruption visibility,
account timeout feedback and native fleet and support links. Migrations
382–383 narrow partner and capacity lookups before eligibility checks.
An ordered comparison preserved all 88 rows in the local snapshot.
No hosted changes.

## December 23 — browsing the map and comparing vehicles

Local work only. Discovery has a collapsible search panel. Dispatch reuses
the visible map's authorized results for browsing, keeps transporter search
and returns to the chosen vehicle. Fleet managers can find unlocated vehicles
through the list. Phone sheets leave the map visible when space permits.
The visitor directories and member permissions are unchanged.

See `tests/e2e/map-list-return.spec.ts` for web coverage. Expo browser checks
are separate from the installed Android release checks.

## December 22 — vehicle selection and assignments

The signed-out fleet map and vehicle list open the same vehicle. Manage vehicle
shows its assigned driver, location source and documents. The visitor can read
assignment permissions before signing in to make changes. Sharing stays with
capacity. The preview uses synthetic GPS names and never loads device commands.

The signed-in fleet keeps Drivers and GPS devices for work that starts with an
unassigned driver or device. Solo owners can open those tools from Drivers & GPS.
Vehicle details open the assigned driver and selected location source. The last
reported source can differ after a switch. An old location stays marked even
when the space estimate is fresh. The driver can refresh a phone report, and a
denied permission gives a next step without publishing a new report.

The Review Center separates the four review queues on narrow screens. The local
web preview uses the standard Next.js development compiler after repeated missing
module errors during navigation with Turbopack.

Migration 377 looks up the selected vehicle's current location source directly.
The web and mobile clients use the vehicle ID even if the device is beyond the
first inventory page. The local database test used 101 vehicles and 21 devices,
reassigned a tracker, checked access from a different fleet and rolled back.

Local checks include the web quality gate (2,285 passed, one skipped),
mobile lint, type checks, 836 mobile tests and all 1,253 mobile message keys.
The fleet walkthrough includes map selection, driver access, phone and GPS
sources, the sign-in boundary and permission denial. At 320 pixels the fleet
tabs keep translated words intact in all four languages. GPS retains its full
accessible name. The signed-in mobile walkthrough used the Expo browser preview.

On the Android development build, selecting the Hino 500 in the list opened its
map details. Manage vehicle showed the driver and phone source. Editing driver
access opened sign-in. Android System UI stalled during the cold boot and
MapLibre logged a missing native view around the display change. The walkthrough
passed at the restored screen size. Recheck display changes on an installed
build before release. The emulator was shut down. Local work only.

## December 22 — workspace names and navigation

Local preview only. Visitors choose Logistics Teams or Transporters. Manage Fleet
and Find logistics teams are the two transporter tasks. The Solo Owner Operator
label preserves the existing role and saved owner filters. Phones show a short
introduction above each pair of tabs. About shows two summaries and links guests
to the right signup choice. A signed-in fleet owner opening a demo link returns
to their own vehicles. Other roles return to their own workspace.

Manage partners opens the logistics directory, with a separate lookup for known
accounts. The directory and profile keep Manage partners selected. Company drivers
can browse and account owners can request a connection. Published describes a
listing. Device timestamps remain independent of the capacity report. Admin
account labels and search hints now reflect the records and fields being searched.

Checked local desktop and phone flows for guests, logistics teams, fleet owners,
solo owners, self-managed and company drivers, plus admin and support views.
Verified the localized About and directory paths, keyboard signup, direct links,
slow tab changes and persisted connection requests. Rechecked narrow Afaan Oromo
tabs with and without a vehicle count. Captured the Android development build on
the dedicated emulator and closed it. The final four-pixel map spacing adjustment
was checked on Expo web. The local refresh read back 143 current example reports
for 143 distinct vehicles and 12 logistics team listings. No production changes.

## December 21 — navigation and loading

Local changes keep the navigation visible during Discovery, Dispatch and
directory search. An authorized Dispatch map and its empty-state actions
share one read. A pending directory search temporarily blocks the previous
links so a quick tap cannot lose the query when returning from a profile.
Fleet, admin and support views show progress on the selected control.
Shared shipments load separately from the Tracking list. Account and
workspace transitions still resolve access before showing private data.

The local quality gate passed 2,273 tests and TypeScript. All 834 mobile
tests, mobile typecheck and lint passed. Delayed-response checks covered
signed-in and signed-out tab changes, search, Back, staff and fleet filters,
and the Expo web roster and profile. Desktop and narrow Chrome also covered
the fleet map, list and Tracking handoff. The Pixel development client opened
both workspaces, a logistics profile and Back. Android System UI stalled on
boot, then recovered. Emulator DNS failed for some map tiles. Native checks
used a development client and ended with that emulator shut down.
No production or Play change.

## December 21 — public workspaces and business directory

This local change supersedes the December 20 decision about Featured. Both
audiences share one short introduction above two task tabs. Compact screens
lead with the tabs and keep the introduction available to assistive technology.
About, account forms, profiles and shipment links retain their own titles.
The directory now has 12 additional local profiles across brokerage, freight
forwarding and third-party logistics. The managed refresh covered 143 vehicles.
Guests see managed records only. Signing in does not copy records into a live
workspace or establish connections.

Web and mobile no longer offer Featured. Staff tooling, placements, jobs and
public data paths were removed. Migration 375 preserves old records outside
application access. Migration 376 adds service search aliases. Local review
included desktop and phone Chrome, Expo web, search, permissions and
migration recovery. No hosted database, Play listing or production changes.

The local quality gate passed with 2,271 tests and TypeScript. Mobile passed
831 tests, lint and TypeScript. The screen review captured 86 role and route
combinations at 1,300 and 360 pixels. A fresh server resolved stale generated
route references. The retired brokerage URL returned its recovery page.
Browser checks covered guest navigation, directory visibility and paging,
profile return, permissions, fleet selection and active versus delivered
shipment links. The project Pixel emulator ran the local development client
through all four guest views. Android Back now closes a selected vehicle
before leaving Dispatch. The emulator was stopped and its absence verified.

The source inventory and private captures are under
`.local/business-focus/` on the review Mac. They do not certify all possible
data combinations or the published Play build. The shared database includes
11 vehicles outside the managed refresh, so the strict empty-import count
was checked separately for the 143 managed records. Do not reset other work
to make the local development database match a pristine CI import.

## December 20 — Featured, mobile workspaces and public search

The local candidate restores the Daily Featured on TikTok LIVE programme.
Navigation says Featured. Marketplace records carry their own localized
badge. The Account preference covers partner and dispatch searches before
pagination, with compatibility for the previous directory response.
Supabase changes 372–374 have local checks and rollback files. Web and Expo
layouts prioritize maps, reporting tools and accessible touch targets.

See the [screen review](operations/PROFILE_AUDIENCE_REVIEW_20261220.md)
and [Play capture plan](../resources/marketing/google-play/drafts/next-release/ASSET_REVIEW.md).
The five Android captures use signed-in local roles. Hosted verification,
release-build checks and store submission remain separate release steps.

## December 20 — profile access and Featured transporters

Local changes extend managed demo browsing across both directory profiles,
photos, Featured transporters and direct links. A member can see eligible
profiles and choose whether to see examples. The Featured card has one
**View profile** action. Connection controls respect the selected workspace,
including when its owner differs from the current user. Staff keep programme
and sponsor management. Both operational workspaces keep Tracking.

Migrations 369–371 were applied and reversed on local fixtures. The local
preview has all three applied. Hosted rollout and installed-build checks are
separate. See the release scope register for their order and recovery.
The [profile and Tracking review](operations/PROFILE_AUDIENCE_REVIEW_20261220.md)
records checks, recovery paths and remaining installed-build work.

## December 20 — public navigation and customer tracking

Local web and mobile now use **Logistics providers** and **Transporters** as
the two audience destinations. Each demo introduces its task once. A customer
opens a private tracking link and enters the separate code. Team Tracking
stays in signed-in navigation. Local migration 366 closes customer access
on completion, cancellation or explicit confirmation by an authorized party.
Migrations 367 and 368 require an accepted transporter relationship and
shared vehicle for new dispatch assignments, and isolate example connections.
Discovery uses Add to Network for accounts and Connect with Transporter for
vehicles. The guest sign-up handoff resumes Discovery. See FEAT-UIX-001,
FEAT-MKT-001 and FEAT-TRK-001. No hosted changes in this pass.

## December 20 — personal driver and fleet previews

The local transporter demo opens on a fleet map. Both driving roles switch
to one vehicle, with the reporting controls and a temporary capacity editor.
Vehicle visibility and connection management are separate. Signed-in drivers
can go directly to the correct setup task and authorized vehicle sharing.
See FEAT-UIX-001 and FEAT-FLT-001. Account types and verification rules
are unchanged. This work has no new migration or hosted rollout.

## December 18 — local fleet map and visitor discovery work

Guest discovery and logistics search are scoped to managed examples. Signed-in
discovery can include real profiles and honors the member's example preference.
The signed-out transporter preview and fleet manager workspace open on a map.
Deep management requires an authorized account. First-time workspaces receive
no demo inventory or grants. See FEAT-UIX-001, FEAT-MKT-001 and FEAT-FLT-001.
This entry records local work. Production rollout requires separate release review.

## December 15 — launch terminology and language

Use **transporter** for the general carrier role. **Logistics provider** means
the account arranging freight. Use the specific operating model where it
changes the task. Reviewed public, account, Dispatch, Tracking, GPS, staff
and Support copy. Sign-in and customer transactional emails use four short
language sections with a single code or link. No recipient-language lookup
was added. Local sign-in and reminder delivery were verified in Mailpit.
Hosted Auth template publication is outside this local check.

## December 15 — signed-out transporter workspace

The public shell has separate entry points for logistics providers and
transporters. The transporter preview covers vehicle and driver management,
capacity reporting and private partner sharing. Operational previews use
illustrative records. Find logistics providers searches verified, owner-published
business profiles. A connection request requires an eligible signed-in
transporter. Owners can draft, publish and withdraw the profile under
Workspace details on web and in the app. New profiles default to private. The standard local
fixture refresh provisions two marked examples without republishing a profile
that an owner withdrew. Track a shipment remains available from the public
navigation rail or phone More menu. Shared shipment links have recovery guidance for missing or rejected
credentials. Signed-in sharing now distinguishes an already-shared vehicle
from a vehicle with no available connections and exposes the permitted way to
clear an exclusive grant while vehicle authority is being reviewed.

## December 15 — bounded lists and transporter profiles

Fleet vehicle rows and assignment choices use a bounded owner-scoped database
page. Web Verification Request history reads ten rows with stable links and
browser Back. Tracking lists, partner lists and older support messages already
use bounded reads. Discovery retrieves up to twelve transporters per database
request. Its map follows every cursor to preserve coverage and filter results. The public transporter profile shows a
short bio and the cover-video poster when published. The video starts when
selected and a longer bio can be opened in full.

## December 15 — Discovery alignment and release qualification

The desktop Discovery map uses more of the workspace. At 1280 px the active
map grew from 586 to 701 px, and the list, transporter overview and selected
vehicle share their side panel alignment. Phone layouts keep the map and their
explicit Results and Details controls. Private Practice and marketplace example
visibility remain separate account choices. See the current
[release scope](operations/RELEASE_SCOPE_REGISTER.md) for the hosted steps.

## December 14 — one active vehicle for Self-Managed Driver

Self-managed accounts have one active vehicle slot. Retiring the current
vehicle opens the slot for registration or restoration. History and
unfinished Tracking safeguards remain in place. The other transporter types
retain their existing vehicle and proof rules.

## December 14 — transporter type and vehicle authority

Transporter signup and account views now distinguish Multi Fleet Operator,
Single Owner Operator and Self-Managed Driver. Fleet employees use assigned
Driver access. Vehicle proof now governs external visibility per vehicle.
See the [release scope](operations/RELEASE_SCOPE_REGISTER.md) for legacy
accounts, existing Tracking and hosted example follow-up.

## December 14 — logistics accounts and phone map groups

The local candidate retires new standalone shipper and receiver business
workspace creation through migration 350. Local sample networks retain their
shared vehicles and Tracking history as separate Logistics provider workspaces.
A phone can preview an overlapping cluster before opening its list. See the
[release scope](operations/RELEASE_SCOPE_REGISTER.md) for the December 14
owner decision and the boundary for the two hosted synthetic workspaces.

## December 13 — positioning, practice workspace and next release

Build on the locally qualified clarity branch. The owner requested clearer
audience-specific value, a consistent truck and van vocabulary, private practice
data for customers with an empty workspace, and web plus Android testing release.
See the current [release scope](operations/RELEASE_SCOPE_REGISTER.md). Positioning,
practice isolation and release readiness have separate owners for review. The
previous local qualification is evidence for its recorded working tree. Review
and qualify changed source, data and Android packaging before publishing.

PR 64 adds the logistics signup, private practice workspace and loading states.
The first CI run exposed browser assertions that still used former controls and
two short-viewport layout defects. The focused replays passed on the repaired
controls, including document review, partner invitations, sign-out and fleet
duty. The installed Android review found a warm signup link could show the
previously selected role. The fix retains the email draft and the destination
of an already requested code. Qualify and install the updated Android bundle
before using it for Play testing. Discovery and Dispatch need fresh Play-store
captures from that installed bundle.

## December 13 — full text and visual inventory review

The owner requested another platform-wide review of every app-owned text and
visual surface. This extends the local clarity branch; the qualification below
describes its predecessor. Public/auth, operations and business/staff reviews
run with separate source ownership and serialized browser sessions. Root owns
shared UI and effective translation integration. See
[the full experience review](operations/FULL_EXPERIENCE_AUDIT_20261213.md) for
inventory, actual task evidence, changes and remaining acceptance limits.
No new hosted change, signed build, CI or publication is authorized by this task.

Implementation and domain review are complete locally, including the late-found
native consent retry/actor guards, wrapping document choices and fixed-subject
identity, readable business creation controls, and maximum-length @username
paste handling. Actual consent failure/retry/save, document selection/FormData/
Cancel, invitation save/revoke and staff Add member/Cancel have recorded local
readback and cleanup. Four-language web/Expo username checks passed, with failed
probe readiness assumptions retained separately. The affected browser matrix is
qualified across 17 passes and one intentional project skip, including explicit
replays of initial cold/streamed navigation failures. The complete web gate
passed 2,281 tests with zero skips. The final native gate passed 796 tests with
zero skips, strict types, lint and all 1,085 explicitly marked translations.
Production-mode web compilation passed with 189 static pages. The final
refreshed populated-map readback passed at desktop/320px, and root inspected all
six final captures. All 143 active managed examples have current reports and at
most one future route; the second startup wrote nothing. This local cohort is
qualified for review. Temporary Chrome/Expo are closed; normal web3100 remains.
Installed Android and fluent-speaker acceptance remain separate release limits.

## December 13 — locally qualified public experience and phone map choice

Continue the same unreleased clarity branch. Current scope is sign-in polish,
credible stake-body vehicle artwork and optimized static backgrounds, public
page structure, phone map/results choice, and measured directory query work.
The suspected example scan failure was ruled out after inspecting installed
SQL. Local migration 347 is qualified: unchanged directory authority and JSON
results, three-page cursor equivalence, guarded inverse/reapply, and bounded
apply/inverse lock contention all passed. Measured identity-helper calls fell
from 1,248 to 42 for the same local result. This is not a hosted capacity claim.
Read [the current review](operations/READINESS_REVIEW_20261213.md) and
[scope](operations/RELEASE_SCOPE_REGISTER.md) for actual completion and limits.
Local qualification now covers 2,270 root tests, final strict web typing/static
gates, 789 mobile tests/types/lint, 1,090 explicit native translations, and the
production-mode web compilation with 189 static pages. The selected 166-case
browser matrix is covered by 163 passes and 3 intentional project skips plus
focused repairs; this is a union of preserved passes, not one green invocation.
Actual Chrome Directory/Dispatch focus and return checks passed. All 143 active
managed examples were refreshed with latest-report/one-future-route readback;
a second startup wrote nothing. The nine-request local standalone probe passed.
Owned temporary browsers/Expo/compiled server are closed; web on 3100 remains.
The current review records the initial failed commands, exact repairs and limits.
The December 12 counts below describe the predecessor, not this new freeze.
No hosted change, signed mobile artifact, CI or publication is authorized here.

## December 12 — About and signup presentation extension

The owner requested an audience-specific About story, improved signup artwork
and a permanent requirement to reject defective graphics. This extends the
local clarity batch below. The earlier 2,262/784-test qualification describes
that earlier source; the new presentation requires its own completed review.
Read [the About/signup verification record](operations/ABOUT_SIGNUP_REVIEW_20261212.md)
and [artwork provenance](operations/MARKETING_ASSETS.md) for current scope.
The same branch preserves all prior clarity fixes and local-only migration 346.
No new release, hosted write, CI run or store upload is authorized or performed.

The extension is now locally qualified: all 2,263 unique root cases are covered
by the initial run plus the exact successful socket/mail replay (the initial
restricted quality command itself exited 1), root types/static gates and the
production web build passed, and all 787 mobile tests/types/lint passed.
Seven focused automated browser cases plus manual role/locale/asset-failure
checks passed. All 143 active local examples were refreshed and the second
startup made no writes. The reviewed image and its desktop/phone crops passed
independent inspection; rejected art is excluded from project assets.

## December 12 — clarity and interruption recovery review

The active work is `fix/clarity-workflow-review-20261212`, based on main
`5cd7025e5923c2390749139abc9874269b13516e`. This is a local review and repair
batch, not a new deployment or store release. It covers English, Amharic,
Afaan Oromo and Somali wording and fit; map legends and generated place labels;
preferred-route, account, fleet, shipment and Support recovery; and stable Admin
return paths. Migration 346 corrects inherited phone provenance on a new browser
location report. Its guarded apply/inverse and four SQL suites passed locally;
it is installed only on the local database. Production remains on schema 345.

Local qualification is complete: `npm run quality` passed 2,262 tests without
skips plus its source/spec/workflow/type gates; all 784 mobile tests, mobile
types/lint and 1,090 strict translations passed. Twenty-one focused web/Expo
browser cases and the production web compilation passed. The final local
example generation has 143 active vehicle receipts with at most one future
route; a second startup wrote nothing. The final directory and phone sample
map were inspected in Chrome after refresh. Owned browsers and Expo are closed;
the current local preview remains at `http://127.0.0.1:3100`.

The last development refresh exposed and repaired a Docker/psql input hang.
Its uncommitted transaction was independently verified rolled back before one
bounded replay. The writer now terminates input explicitly and bounds process
and idle-transaction waits; the guarded refresh and operational checks passed.
No signed Android build, remote push, CI run, merge or deployment was made for
this batch. Installed-device and fluent-pilot evidence limits remain explicit.

Actual task checks and remaining limits are recorded in
[the clarity review](operations/CLARITY_REVIEW_20261212.md). Keep source review,
browser/Expo task completion and installed Android evidence distinct. Do not
reuse the earlier exact release approval for these new source or SQL changes.

The previous release did finish after the December 10 preparation entry below:
the December 11 closeout records main/live `5cd7025e`, Netlify
`6b1b9e5b7976673aee4d6cb9` ready and locked, schema 345, and Android
1.4.2/code 18 available and accepted from Play Internal. The same bundle was
submitted to Closed Alpha for Ethiopia and the United States with the existing
12-person list. A refreshed, visible Play check on December 12 shows code 18
**Available to selected testers**, released December 11. The list size is not a count
of enrolled testers. Seven nonlocation simulator lanes remain off; the existing
GPS motion policy remains on. The earlier release entries below are history.

## December 10 — returning-phone recovery is the corrective mobile batch

Main and live web remain `81a4b086`, Netlify deploy
`6b1ac3d4ffda0dd0e856c1e4`, ready and locked; hosted schema remains344.
Signed 1.4.1/code 17 from `7e4bc457` is available on Internal. Its actual Play
installer, Google signing certificate and Hermes bytes passed. The approved
single private Expo notification was delivered and its tray/tap flow passed.
Closed Alpha remains code 16. Code 17 is not approved as a completed Closed release.

The exact-payload QA17 app passed stationary and moving background GPS uploads,
10km privacy-grid checks and the accepted-upload cooldown. Fresh cargo and
Loading/Unloading camera save/private-preview checks passed; the driver correctly
left the shipment UNLOADING pending its owner's approval. Four actual native
screen captures matched the published screenshot set, which retains its code 16
provenance. These results do not qualify a new corrective binary.

Actual returning-phone acceptance on Play 17 exposed an ordinary same-phone
Auth-session recovery defect: session A was superseded by a newer session B on
the same installation, B normally released, and a fresh valid sign-in was rejected.
Any historic SUPERSEDED row fenced that installation even after newer accepted
same-installation history. This is a real returning-user bug, not a QA-created
device swap. Play 17 background reporting on that returning phone failed; do not
substitute the fresh-QA result for it.

The corrective code 18 batch is implemented on
`fix/android-phone-reconnect-20261210`. Native/API conflict handling offers a
separate, deliberate **Connect this phone** confirmation; background startup
never silently takes over another phone. Proposed migration 345 narrows the
historic fence to the latest unambiguous same-installation history, with tied
history still denied. Authentication, assignment, permission, secret, consent,
privacy, revision and Tracking safeguards remain. The existing blue banner
shows recovery errors and retry; this is no wider UI redesign.

Source `47396687` prepares 1.4.2/code 18. Local qualification passes 763 native
tests, types/lint and 1,084 strict translations; 2,252 unique root tests include
separately retained loopback/GT06/Mailpit completion of the original restricted
or conditional cases. Source/spec/workflow/CSS gates, fresh Android export/runtime
review and the new production web build pass. The web wrapper restored metadata
and source stayed clean; its loopback-configured output is not deployable.
SQL 345 controlled failure/recovery, inverse and security checks pass locally.

The local unsigned code 18 build passed in 26m 7s for all four ABIs. Generated
input inspection found 341 authored runtime sources, 43 routes and four generated entries;
all 50 packaged 64-bit ELF libraries passed 16KB alignment, and the derived QA APK passed zipalign.
Actual QA18 A foreground and background reporting after Home passed. On B, HTTP
409 and Cancel retained the distinct 20km draft for over 60 seconds while the
saved database value stayed 10km. Explicit B confirmation saved 20km and revoked
A's lease; A's ordinary retry was denied without changing saved state. B's actual
background observation at `2026-12-11T05:11:10.812Z` passed all privacy checks:
Capacity stayed at 20km while Tracking retained its separate 10km permission.
Evidence: `.local/qa18-prep/B_PRIVACY_OBSERVATION_3.actual.json`.

Both isolated SQL proof sets, including atomic forward/ledger/inverse guards,
passed; their owned containers were removed. See
`.local/atomic345-pg17-prep/wrapper-proof/QUALIFICATION.json` and its cleanup receipt.
A/B normal signout and device cleanup passed: no usable phone bindings or
Tracking leases remain, foreground location services stopped, and both owned QA
emulators are off. The two pre-existing inactive push orphans remain untouched. These
are local QA-derived installed results, not Play-installed code 18 acceptance.
The new PR/full CI, signing and exact source/artifact/345 owner approval remain
separate release gates; no hosted migration or upload is claimed. PR62 remains unmerged and superseded pending
the corrective PR. Duplicate push48687356765 attempt 2 was cancelled explicitly
because the defect superseded the batch; partial passes and failed aggregates
from cancelled dependencies are not green CI. Preserve all attempt history.

Before final signing/release, reconcile the entire batch and finish local gates; use one
new `fix/**` PR and its full required CI. The earlier exact17 approval does not
authorize code 18 or migration 345. Local builds and the existing-key signing
permission remain the preparation path; exact new source/artifact/SQL review
precedes hosted writes and delivery. After normal merge/main CI, qualify the
web/API and guarded345 rollout before Internal 18 upgrade/re-login/reconnect
acceptance, then reuse that same approved bundle for Closed Alpha. Keep Ethiopia,
United States, the established roster and continuous Closed enrollment unchanged.

The previous 145-example generation is historical, not fresh release-time data.
Its same approved account scope persists; fresh quiescent capture, SQL/backup/
rehearsal/drift review and readback belong at the final execution boundary. Do
not overwrite phone/GPS observations or replay a consumed packet. A/B normal cleanup passed and both owned QA emulators are off; preserve Play app data for the repro.
Seven nonlocation simulators stay off, GPS motion stays on, and the future
example-only marketing staff role remains deferred. Physical GPS/battery/OEM
behavior and the new binary's full acceptance remain unproven.


## December 10 — earlier web closeout and code17 preparation checkpoint

The owner approved `02ddd1a3`. PR61 merged as `81a4b086` with the identical
reviewed tree. Separate main CI 48571458976 passed all 16 required jobs; normal
production promotion 48579529985 and security run 48572913138 passed. Netlify
production deploy `6b1ac3d4ffda0dd0e856c1e4` is independently confirmed published,
ready and locked at loadgistic.com. Local main, remote main and production match.
This supersedes the pending web-publication checkpoints below.

Actual artifact source, mailbox review, secret scanning and 11 function ZIP checks
passed. Canonical health has no production blockers; optimized images, private
API/image-proxy denials, Discovery filters, current/planned route panels and
Driver Home controls passed desktop 1440px and phone 320px readbacks. Twelve
settled captures were visually reviewed. Normal reviewer signout left zero
active Tracking leases and push bindings. The existing warnings remain: uploads
are not virus scanned, email delivery is at least once, and tiles use community OSM.

The approved 145-example refresh completed as
`release344-20261210T153005116551Z`:144 reports refreshed, one protected inactive
retained, including two private reviewers. Hosted rollback preserved all 145
beforeimages; both 145-row verifications and the intentional repeat passed.
A provider login 502 stopped an earlier packet before SQL/apply; its evidence
remains preserved. One separately reviewed fresh attempt completed. Seven
nonlocation simulator lanes stay off; GPS motion stays on. Schema 344 is unchanged.
Detailed protected receipts: operator checkout
`.local/post-release-readiness-20261210-main81a4/RELEASE_CLOSEOUT.json`;
public completion record: [PR61](https://github.com/falmata-tech/loadgistic/pull/61).

The owner then explicitly requested finishing the outstanding mobile work too.
The previously held `0108a4ee` Android GPS-capable background request is now in
the active mobile batch. Integrate its narrow runtime/tests/spec changes onto
current main; keep the published listing assets instead of older held drafts.
Play Console confirms code 16 is the latest uploaded version. The candidate is
1.4.1/code 17.
It is not yet a built, signed, uploaded or installed release. Android 1.4.0/code 16
remains the last qualified published testing-track baseline.

Before packaging, finish mobile gates, fresh Android export/dependency review,
affected installed checks and screenshot parity review. Build/sign locally and
publish the same qualified artifact to Internal and selected Closed Alpha,
retaining Ethiopia/US and protecting existing Closed enrollment. Inspect each
published screenshot against the candidate; replace only changed screens.
Code 16's earlier push/camera evidence is not new-candidate acceptance. The exact
candidate's GPS-only background reporting, privacy/readback and cleanup remain
unproven until exercised on an installed build. Emulator checks do not establish
physical rural reception, battery or OEM behavior. Keep tester-facing listing
availability separate from its confirmed Console publication.


## December 10 — combined cleanup candidate prepared

The integrated head's first focused run 48538064056 stopped before any browser
case: GitHub selected Ubuntu 26.04 and Chromium's OS dependency installation
could not find seven required font packages. Database/security preflight passed.
No failed-job retry was issued. Browser-install jobs now select Ubuntu 24.04
explicitly across main, focused diagnosis and Operations proof, with a regression
check preserving every affected job. Other job gates, browser installation,
case sets and zero-retry policies remain intact. This changes CI provisioning,
not the app or dependencies. Qualify this new source before the full PR run.


PR61 at `f5eff32d` failed full run 48492442034: native Featured's provider GET
returned the safely reported ECONNRESET, and a mobile map case requested zoom
before the previous animation settled. No retry was issued. A controlled
Leaflet experiment reproduces ignored overlapping zoom requests; the test now
waits for settlement before each action. A separate real Playwright loopback
experiment reproduces pooled-socket reset and verifies fresh connections,
retained cookies and continued single-attempt failure on an independent reset.
Neither experiment proves the original CI cause. Local API requests now default
to Connection: close on the existing verified loopback allowlist only, preserve
explicit headers, and use zero transport retries. Browser routes, production
requests, HTTP failures, all application code and locks remain unchanged.

The focused diagnostic retains the prior four cases and adds Featured and map
zoom on desktop and phone: eight cases pass locally in 132.1s with zero retries,
skips or flaky cases. All 90 affected reporting/transport contracts pass. Full
quality passes 2,246 tests, zero failures and one existing optional Mailpit skip,
with required GPS protocol loopback enabled; source/spec/workflow/types pass.
The listing-only source and its ten copy/brand contracts were then folded into
this candidate. Validate the integrated head and run remote focused eight before a
replacement full PR gate. Separate green-main and actual production-artifact
qualification remain required before web publication. Netlify's existing
`91780f17` deployment stays published/locked. No new Android build is included.

## December 10 — Play listing published in Console; binary unchanged

The owner-authorized branded network graphic, discovery/fleet/private-dispatch
descriptions and corrected screenshots are published in Google Play Console.
There are no unsent changes or changes in review. Exact copy and selected image
order were independently read back.
The app stays 1.4.0/code 16 on the existing tracks; no rebuild or upload occurred.
The canonical URL returned Not Found in the current browser; tester-facing
propagation is unconfirmed and enrollment was unchanged. See the
[listing review](operations/PLAY_LISTING_REVIEW_20261210.md). The separate CI
repair and held native GPS-only correction are not declared deployed by this
store listing submission.

## December 10 — earlier main qualification historical checkpoint

The owner approved `e6136877`; PR58 merged as `4aebe035` with the identical
reviewed tree. Its PR CI passed all 16 required jobs. Separate main run
48480967305 failed one native Capacity presentation case before its first UI
navigation, at a combined HTTP/eligible-row precondition. The exact mobile case
passed locally once without retries (59.2s, 390px/320px). One controlled
failed-job retry passed that case but failed Tracking privacy controls after
switching to Oromo. All other13 direct jobs passed. No further retry was issued.

The Tracking case also passed a normal local replay. A bounded test-only
catalog/scheduling delay then reproduced a stale English button locator after
the page had committed Oromo. Waiting for the requested HTML language and enabled
picker before deriving task labels passes that controlled case (21.2s), and the
final desktop/phone case passes 2/2 normally without retries. Existing denied
permission, privacy-radius, cooldown, event persistence, viewer and cleanup
assertions remain. This establishes the test race; the original CI report did
not retain enough detail to prove its cause conclusively. Application and
translation behavior are unchanged.

The initial Capacity failure remains unestablished. Its updated preconditions
separate HTTP status, JSON shape and eligible-row count, and the existing
sanitized request wrapper's fixed method/reason can now survive into CI
artifacts. No raw error/request data is retained and no retry/tolerance was
added. See issue60. A fixed four-case desktop/phone focused cohort exercises
these two journeys before another broad run; it is never a release gate.

Local qualification passes the normal full quality gate: 2,240 tests, zero
failures, one existing optional Mailpit skip, plus source/spec/type checks.
Forty-five focused workflow/reporting checks and workflow lint pass. The
updated Capacity journey passes 2/2 on desktop/phone (44.9s). All diagnosis-only
injection is removed. The fresh root dependency audit has zero findings; the
unchanged native lock/runtime passes its strict nine-finding disposition using
the previously qualified actual Android export. The existing production web
build and native checks retain their original source provenance; executable
inputs are unchanged, so no new local release package is claimed.

Netlify deploy `6b1790393f5f217abe25ea7b`, source `91780f17`, remains published
and locked. Production was not advanced; main CI and final artifact/runtime
qualification remain required. No schema, configuration, signing or protection
change belongs to this test-only follow-up.

The already-approved 145-example refresh is complete at schema 344:
`release344-20261210T043352498597Z` refreshed 144 reports and preserved one
protected inactive record; apply and repeat readbacks each verify 145 identities.
Full beforeimage equality passed its rollback rehearsal. Seven nonlocation
simulation lanes remain off; GPS motion remains on. These are completed hosted
operations, separate from this unqualified web candidate.

Play 1.4.0/code 16 remains Internal/selected Closed Alpha for Ethiopia/US. The
GPS-only background correction and new listing work are held on
`fix/android-gps-only-background-20261209` at `d6ba5e0f`; no new build/upload
was made. Actual Console previews revealed one older filter selection style;
Tracking already uses ID/code. A review-ready 1024 × 500 feature banner uses the
real wordmark, garage/driver symbols and vehicle assets. Description/graphic
drafts and the listing audit are pushed on that held branch, without editing or
submitting the live listing. Background GPS delivery remains unconfirmed.

The owned diagnostic Expo preview and browsers are closed; local web remains
available on 3100. Focused CI, full candidate/main CI, exact owner review and
publication/readback remain separate unfinished steps.

## December 9 — full gate exposed a reproduced verification test race

Full candidate `dfac7491` completed run48460419640:13 jobs passed; browser
shard4 alone failed verification-submission.spec.ts line85, so e2e and
release-ready correctly failed. The exact desktop case passed one local replay
without retries. A controlled delayed success-refresh reproduction then showed
why its final server-denial check can be bypassed: retiring the next target
before the prior submission's RSC refresh finishes removes that target, selects
another eligible subject and clears the required draft. Native form validation
blocks the POST, so the expected403 alert never exists. This reproduces the
observed failure signature; the original CI artifact contains no response trace.
Repair the test ordering with the authoritative pending-documents hint before
staging/retiring the next target, and assert the actual403/staleSubject response.
Keep all original validation, viewport, file-clearing, permission and row-count
checks. No verification rule or application runtime change is needed. Qualify
both browser projects under the controlled delay and normally, then the fixed
two-case verification diagnostic before a replacement full candidate run.
Refresh registry audits immediately before that full push, even when runtime
inputs did not change. No failed-job retry was issued for this diagnosed race. The repaired test
passes controlled delayed-refresh desktop/phone2/2 and normal desktop/phone2/2
with zero retries; screenshots and exact fixture-cleanup zeros were reviewed.

Play-installed code 16 now also passed the current-route cargo-photo camera,
save, server ACTIVE/CAMERA/CAMERA_ONLY readback, private preview and normal
removal flow. The app correctly reported Location not checked; emulator capture
is no physical-proximity attestation. The own test image is DELETING for normal
scheduled cleanup. Normal signout again left zero active reviewer leases/push
bindings and no foreground location service; emulator closed. See the operator
NATIVE_CAMERA_ACCEPTANCE.json receipt and PR58. Loading/unloading proof is not
claimed by that cargo-photo check. The separate GPS-only background gap/0108
remains held for the next owner-directed mobile batch.

A fresh read-only inventory after camera cleanup confirms the same145 identities
(143 STANDARD,two PRIVATE_REVIEW). No protected beforeimage was captured and no
generation write was attempted. Wait for the cleanup gate, then capture freshly;
older packets remain non-executable. Hosted nonlocation simulators stay stopped.

## December 9 — replacement cleanup gate after advisory review

Candidate `19f89457` passed its six-case focused browser run 48457476094 with
zero skips/retries. Full run 48458416758 was cancelled after the independent
mobile audit rejected three newly updated css-what advisories; native tests and
Android export had passed. Its partial validation is not a passing release gate.
The fresh 3,843-source Android export excludes css-what, css-select and the SVG
CSS subpackage. A narrow exact-ID/version/path review records these optional
exclusions separately from tooling, retains raw findings, and rejects any
parser source even if the audit omits its advisory. No runtime or lock changed.
Mobile qualification passes 750 tests, types, lint and 1,080 strict translations.
CI browser/Featured/container jobs now require both early boundaries to succeed;
all required successful-candidate checks and release-ready remain enforced.
Fifty affected workflow tests and lint pass. A replacement full PR gate is still
required. The published web, hosted schema and Play bundle remain unchanged.

## December 9 — integrated candidate checks

The final integrated production web build passed. The unit suite passed 2,235
checks with one existing optional Mailpit skip and no failures. Diagnostic run
48456241453 passed six cases and skipped the desktop-only manual-source test's
unintentionally selected phone variant. Its zero-skip guard correctly rejected
the cohort. The fixed selector includes that desktop-only case once and the
hydration/observer journeys on both projects: six executable cases, no retry
or skip allowance added. Run this corrected cohort before full PR CI.

## December 9 — bounded follow-up qualification

Cleanup candidate `a1d0bd22` passed validation, mobile, container, Featured and
seven of eight browser shards in run 48447650414. The three failed desktop
journeys (restricted Duty, restricted Location/Edit and transporter search)
all passed one local replay with zero retries. The single controlled failed-job
retry was cancelled after the separate reproducible pre-hydration lost-click
defect below was repaired; it is superseded, not passing evidence. A fixed
six-case diagnostic now qualifies desktop and phone readiness/Duty/Location
and the exact transporter-search case before another full candidate gate.
Search assertions now distinguish an HTTP failure from a missing company fixture.
Neither cause of that earlier search failure is established.

The owner-approved one-device Expo probe was accepted and its receipt delivered;
the Android notification tray displayed the message. Normal reviewer signout
revoked the owned active lease and push binding; readback found zero active
reviewer leases or push bindings. The emulator is off and local web is restored.
GPS-only background delivery remains unverified. The Android High-accuracy
request follow-up is prepared and pushed separately at `0108a4ee` (issue #59),
without a new build or Play upload, pending the owner's next mobile batch.
The older 145-vehicle capture is explicitly stale after reviewer signout; do not
apply it. Capture again at the guarded execution boundary and preserve actual
source timestamps, locations and all compare-and-swap checks.

## December 9 — restricted Driver Home hydration repair prepared

A separate local browser diagnosis held seven external Next scripts on fresh
authenticated Home documents. Duty status and Location were enabled, but clicking
each before the runtime arrived did not open its dialog after hydration; a second
hydrated click opened each. This reproduces a real early-click defect, without
establishing that it caused the earlier CI failures, which passed their bounded
local replay. Transporter search remains unchanged.

Restricted Driver Home now follows CapacityForm's readiness policy: its two
actions stay disabled until the mount effect resets local review/edit state.
The signal handler checks that same readiness state. A new browser regression
holds Next JavaScript, checks both disabled SSR controls, then exercises the
first Duty review and Location/Edit request after hydration, with no report writes.
It passes desktop and 320px phone checks; the existing restricted Phone refresh,
planned-route and duty journey also passes both browser projects without retries.
All disposable fixture entities read back zero after cleanup. Thirty-two
presentation tests and fifteen location/coverage tests pass. The presentation
harness now explicitly flushes mount effects for its four client-action cases
and preserves separate SSR-disabled assertions. The full unit run first exposed
those four stale harness cases (2,230 passed, four failed, one existing optional
Mailpit skip); their focused replay passes after repair. Final TypeScript,
source/spec checks and workflow lint pass. Baseline observations,
screenshots and diagnosis source stay under the isolated worktree's ignored
`.local/hydration-*` directories. No native, hosted, build or publication step
is included in this preparation.

## December 9 — pilot published, protected-main recovery in progress

The owner-approved pilot web release is live at `loadgistic.com`: Netlify deploy
`6b1790393f5f217abe25ea7b` from `91780f17` is published and locked. The
canonical health endpoint reports ready/no blockers; public routes and private
API denials passed. PR #56 merged that exact released source into protected
`main` as `1ec213bf`. Its PR-head CI passed every required job; separate
post-merge main CI run 48434069067 failed. One controlled failed-job retry
cleared the original cases but failed a different mobile current-route paint
assertion in `smoke.spec.ts`. Focused run 48445680169 reproduced a zero-length
painted path. The overview test now selects a route with sufficient geographic
span relative to the other fitted signals, and its marker-color assertion
waits through a live icon replacement instead of inspecting a detached node.
The repaired case passed locally on desktop and phone, then passed focused CI
run 48446743356 with one worker and zero retries in a 4m50s job. The full
cleanup PR remains a separate required gate.
The production branch
still points at the released source until the normal green-main promotion.

Hosted schema migration ledger 344 was verified again on December 9, and the
project reports active/healthy. Capacity, profile, business-sharing, team and
duty demo controls are off; both Tracking demo controls are disarmed. Separate
GPS motion remains on. Cron wrappers may still wake, but the stopped nonlocation
lanes cannot advance. The planned
145-vehicle refresh did not commit because its exact-state guard caught seven
newer location observations. Rebuild its bounded packet after the native review
session; preserve all live observations and guards. This is an open example-data
follow-up, not a reason to restart the stopped simulators.

A new read-only packet in `.local/release-20261206/api/generation-ready-20261209-current`
confirmed the identical 145 identities and captured protected beforeimages.
Guarded rehearsal, apply, verify and scoped recovery SQL are prepared; none has
been applied to hosted production. Refresh that capture again at the actual
execution boundary rather than using its older observations after CI.

Android code 16 is active on Internal testing, and the exact signed build was
installed from Play and checked for identity, guest maps, filters and Tracking
entry. The same bundle is submitted to Closed Alpha with Ethiopia/US and the
existing 12-person list. The December 9 console readback shows code 16
available to selected Closed testers in Ethiopia and the United States.
The Play-installed reviewer restored its saved sign-in. Android granted
background location and notifications; the driver's Phone location controls,
notification inbox and fresh camera entry opened. Background GPS delivery,
push delivery and submitted proof acceptance remain unverified. The single postpublication application
email was accepted by SMTP; inbox arrival was not verified.

Superseded PRs #52 and #55 were closed after their retained work was reconciled
with #56. The small remaining button-opacity fix is tracked in issue #57.
Dependency-update PRs remain separate and have not been mixed into this release.

The frozen `91780f17` CI run 47981685795 passed all release jobs in about 40
minutes. Earlier red runs were on intermediate commits; subsequent pushes
cancelled two long in-progress runs. Validation takes about 12 minutes, and
the slowest of eight isolated browser shards takes about 27 minutes after it.
Keep one local/focused repair loop and one frozen full CI per candidate; retain
database isolation and security checks. The separate daily security-advisor
monitor had failed with `ADVISOR_READ_HTTP_401` after its seven-day token
expired. The owner authorized a new token limited to Loadgistic, Project
Settings Read and Advisors Read. It was transferred directly into the GitHub
Actions secret without storing the value locally. Manual run 48436744259
passed both the advisor and independent Data API jobs. Renew the token before
its next expiry; keep this monitor visible rather than suppressing it.

The older December 7 checkpoints below describe prepublication preparation.

Superseded marketing handoff PR #52 and mixed sender PR #55 were closed after
confirming their shipped content. The small remaining button opacity task is
tracked as [issue #57](https://github.com/falmata-tech/loadgistic/issues/57).
The other open PRs are Dependabot updates and require their own review.

## December 7 — measured browser failures and focused harness repair

The owner has explicitly requested publication of the reviewed web, Internal and
Closed cohort. Required CI still applies. The `5f5edad` run passed all non-browser
jobs and seven browser groups. Its first attempt failed one desktop map-proxy
style assertion; the one controlled failed-job retry passed that case but timed
out in the fleet onboarding workflow at its combined publication click/response.
Do not repeat that job again or describe either cause as proven.

The isolated `0de07998` diagnostic (run 47974134921) passed both original cases
without retries. All four signal inspections showed no visible camera movement;
fleet onboarding finished in 160 seconds with one publication POST, a 303 response
and saved Draft state. Earlier failures remain unreproduced. The test-only repair
uses visible map geometry rather than a cached animation translation, makes
publication readiness and waits explicit, and isolates the owner and driver from
external tile delivery. Separate real-tile coverage remains. Safe outcome metrics
are retained for future failures without recording identities or coordinates.

Qualify the changed cases on desktop and phone before one frozen full release
run. Keep the existing Android bytes: these test/tool/documentation changes do
not change application, SQL, dependency locks or native inputs. Signing, hosted
writes, merge/main CI and actual web/Play publication remain outstanding. Reuse
the completed preparation; refresh short-lived backup/CAS checks only when their
execution gates are ready. Keep the owner's local 3100 session and data intact.

## December 7 — bounded CI repair and unsigned package ready

The ten browser cases represented by the eight failures on `4e5801b4` now have
passing focused CI evidence: six on `a3877f25` and the remaining four on
`41904acd` (runs 47894506842 and 47898713495). The final four also pass locally
on desktop and phone. Corrections own complete synthetic fixtures and check the
rendered saved location rather than an unrelated streamed-response lifetime.
No application, API, SQL or native input changed in this diagnostic cohort.
The complete local quality gate passes 2,205 tests with no failures or skips,
TypeScript, source/spec checks and the pinned workflow linter. The restricted
first socket attempt is retained separately; the qualified run includes actual
local mail, relay and GPS loopback access. Full final-candidate CI remains a
separate required gate; focused diagnosis cannot authorize publication.

Android 1.4.0/code 16 is built unsigned from `4e5801b4`: 93,212,166 bytes,
SHA-256 `8cec8b4a51b99ef345406be3a048c19c2cc4d6b3b8fd7f7f5b3a0c271aad537e`.
Inspection verifies four ABIs, canonical HTTPS, the standalone manifest and
permissions, 341 matched runtime sources and all 43 generated route targets.
The generated wrapper differs only by its isolated absolute source prefix.
All 291 authored inputs, mapped sources and four dependency locks still match
`41904acd`; test/tool/documentation changes reuse these exact artifact bytes.
The resource-only continuation preserved completed objects and source; it is
not a new signing, installed-device result or Play qualification.

No production database/configuration writes, merge, signing, upload or publication
follow from these checks. Web remains `4d68dcde`, and Internal/Closed remain
1.3.2/code 15. Exact owner review, required source CI, bounded hosted changes,
signing and actual Play-installed/readback checks are still outstanding.

## December 6 — combined pilot release resumed

The fleet-managed web driver's missing foreground Phone reporter is fixed
locally using the full view's existing visible/Available/Phone policy. The actual
before-state failed at the missing automatic request. After the repair, desktop
and phone journeys pass automatic obscured updates, editor/hidden/Off Duty
pauses, capacity-edit denial, stable authored capacity/history and future work,
and updated search geometry. The original full/manual reporting journeys pass
both sizes too. The 87 focused checks, TypeScript and independent lifecycle
review pass; native and SQL inputs remain unchanged. This is not yet published.

All 83 failures from the superseded CI baseline now have passing local replays;
unreproduced original failure causes remain distinguished in the protected case
index. The additional restricted-driver planned-route repair passes actual desktop
and phone review, including reserved-space estimates, read-only authority and
return to the deliberately zoomed map without refitting it. The combined focused
web checks pass 88 cases. These local results do not replace final exact-head CI.

The matching native R7 repair is qualified on `a6f69996`: all 748 native tests,
TypeScript, lint and 1,080 strict translation checks pass. Its canonical Android
export binds 291 authored inputs and 341 matched runtime sources. Restricted
drivers can inspect an authorized saved planned route without edit/start/delete
controls; 29 focused API tests pass for its allowlisted private read metadata.
Actual Expo and installed 320dp Android checks confirm the saved estimate/dates,
read-only access, unchanged custom map position on return, and the permitted
planner's existing Add planned route workflow. Both original phone signatures
remain exact, all ten temporary entity groups read back zero, and the owned
emulator/Metro are closed with display settings restored. These are debug-runtime
checks; unsigned packaging, exact-head CI and Play-installed acceptance remain
separate. R6 below is historical qualification, not the final Android artifact.

The fresh local example generation at December 7, 5:04 PM UTC covers all 143
managed vehicles with one future route each. Applying the same generation twice
preserves report IDs, plans, history, photos and both genuine phone observations.
Read-only Play inspection confirms code 16 is unused, the existing twelve-person
list is selected on both tracks, and Closed still targets Ethiopia and the United
States. Play reports four people actually opted into Closed; twelve allowlisted
addresses do not establish twelve enrolled testers. Production native push is
already configured true; actual deployed-worker delivery still needs verification.

The narrow native guest Dispatch filter now temporarily hides only its marketing
introduction while filters are open. Actual 320px Chrome replays preserve more
than 100px of map context, the same map canvas, full filter controls and Close/
Apply restoration. The real-handler regression passes before native packaging.
The R6 qualification on `1ca811f9` now passes all 743 native tests with zero
skips, types, lint and all 1,079 strict translation checks. The canonical Android
export binds 291 authored inputs. An actual installed 320dp Android review
confirms the visible map context, Close/Apply restoration and preserved map position;
Tracking ID/code remains intact. The original display is restored and the owned
emulator and Metro are closed. R5 lifecycle, camera, push and keyboard evidence
is reused only where exact module comparison establishes unchanged inputs.
These are debug-runtime results, not signed or Play-installed qualification.
All historical CI failures remain individually tracked in the protected
`CI_RECONCILIATION.json`; source-only test repairs are not counted as actual passes.

Android 1.3.2/code 15 has a known write-compatibility limitation with the new
fresh-camera checks: it cannot submit new Loading/Unloading evidence or cargo
space photos after the backend upgrade. Its older picker cannot start the
required capture challenge. Keep the camera checks strict; do not bypass them
for an old client. While Play review is pending, use the qualified web camera
workflow. Pilot transport operations require Closed 1.4.0/code 16 availability
and an actual installed 1.4.0 check for participating drivers. Internal access
does not automatically update Closed testers. This conclusion is source-based;
a complete installed code-15 requalification has not been performed.

The approved protected Netlify email read reached the provider's intentional
Secrets Controller boundary: saved secret values cannot be read through its
UI, CLI or API. No settings changed. The final review must cover an exact
six-field Gmail transport/sender reset and a known-credential functional rollback;
this is not a byte-for-byte backup of current Netlify secret values. All three
held credentials passed TLS SMTP authentication, which does not establish inbox
delivery. Actual application delivery, sender/reply-to and link checks remain
post-activation gates. Protected field and rollback details stay in the operator
receipts; no passwords belong in this document.

A subsequent actual desktop/phone replay found location-permission instructions
behind the active **Current location** dialog. The local repair keeps translated
recovery guidance beside **Retry location** and separates location failures from
status/proof validation. The complete two browser journeys now pass, including
permission retry, obscured saved coordinates, server cooldown, foreground-only
updates and guest privacy; 320px Oromo and desktop captures were reviewed.
Fourteen focused unit checks and TypeScript pass. This web-only repair requires
a fresh local production web build; it does not change native authored inputs,
API permissions or SQL. The other baseline CI findings remain in reconciliation.
No publication or final release qualification follows from these focused results.

The owner authorized About/beta copy polish, final workflow/test reconciliation,
emulator qualification and coordinated web plus Internal/Closed Android release.
Preparation is on `feat/pilot-launch-20261206`. Remote main/production are4d68dcd;
hosted schema327 and both testing tracks serve1.3.2/code15. Prepare1.4.0/code 16
with328–344 and the complete qualified local workflow cohort. Older holds below
are historical and superseded for this task; exact production authority,
backup/recovery, source/CI, signing and installed-build gates still apply.
See the [release scope](operations/RELEASE_SCOPE_REGISTER.md) and protected
`.local/release-20261206/` receipts for the active next step.

December7 final preparation has current passing desktop/320px invitation,
Tracking, map, About/beta and privacy replays, plus paired web/Expo cargo proof
and private reviewer tasks with exact temporary-fixture cleanup. The earlier pinned
`40979fce` native checkpoint passes742 tests with zero skips, types, lint and
1,079 translation keys. Its canonical Android JavaScript export binds291
authored inputs and the actual shared runtime map. This automated/export result
does not complete installed-device or Play acceptance. Installed `3344680d`
registration reaches ON and stays quiet for90 seconds without the old loop; the
owner's unloading approval automatically changes the provider page to Completed
without Refresh, with zero active Tracking leases and the native tracking
service stopped. A controlled one-token push is accepted and delivered by Expo;
its actual OS tray tap opens the correct Completed shipment. This is not proof
of the default outbox worker, whose PENDING row remains untouched. The earlier
`3344680d` background interval exposed a client cooldown defect and took about22
minutes; it is retained as a failed checkpoint. The repaired `9bf66456` R3 run
records two genuine post-Home events719.951618 seconds apart (about12 minutes),
including a successful next-normal-sample retry after an early throttle. Full
native gates/export pass on that source; unchanged camera, automatic Completed
and tray/tap evidence is reused by exact input comparison. All11 temporary
entity counts read back zero after child-first Auth cleanup; both protected
phone records are unchanged, and the public directory contains30 curated
providers with no audit handles. Four actual Android9:16 screenshots are captured
as proposed store replacements. Exact final-source CI, unsigned packaging, signing, Play and live
publication remain pending. All 143 local
examples have fresh reports and one future plan; both original phone observation
records are unchanged. The final local web/shared gate on `c5d55205` passes2,145
tests with zero failures or skips, TypeScript and source/CSS/spec/workflow checks;
four explicit local Mailpit cases pass. A fresh Next production build compiles
in36.1 seconds and completes189 static pages and build traces. That output uses
local configuration and is not a deployable production artifact. Fresh isolated preflight
[47775276558](https://github.com/falmata-tech/loadgistic/actions/runs/47775276558)
passed the complete setup-verifier chain, unchanged profile-cost test and
remaining diagnostics. Operational proof on `0a649d3a` also completed in
[47780396470](https://github.com/falmata-tech/loadgistic/actions/runs/47780396470).
Full CI for the final exact head, release-artifact verification and
publication gates remain pending. About installation actions
were removed in `f4e9b63` in favor of the existing navigation. No hosted release
has occurred.

A subsequent guest Tracking-entry repair is pinned in `40979fce`. Opening a fresh valid
link displayed an incorrect access-ended notice, and the keyboard covered
**Open tracking**. The visitor
entry now has a measured local keyboard-avoidance container, one action footer
and the keyboard's Go submission action. At this earlier checkpoint the manual
input was labeled **Tracking link** and accepted a copied link or private raw
43-character ID, with its separate Tracking code. A public `LGT-…` shipment
reference does not grant private access.
Focused web Chrome, short-phone Expo and installed Android guest checks pass on
`40979fce`, including fresh-link notice, IME clearance, invalid-code draft
retention and corrected keyboard Go access to the exact shipment. Evidence is
sealed; normal guest Close, display restoration and owned AVD/Metro/Expo
shutdown complete. The temporary owner link is revoked, with earlier links and
shipment history preserved and subsequent guest access denied. Native gates/export pass with 291 authored inputs and
digest `ea73a3f7…`. The test-only descendant `c5d55205564b6f0ae68ac07f1d37393cae15fa99`
reconciles a stale GPS harness expectation without changing product or native
inputs, then passes the complete local root gate. Exact-head remote CI,
unsigned packaging, signing, store and live publication remain pending.

The owner's latest correction restores **Tracking ID** plus **Tracking code**
for manual guest entry; an opened shared link asks only for its code. Tracking
ID means the privately issued opaque ID, not the public `LGT-…` reference.
The correction is pinned in `9206255ec83f3d5dc476de8648933a4cd297689f`.
Six actual Chrome journeys and 31 focused root checks pass. Native qualification
passes 742 tests with zero skips, types, lint and all 1,079 translations; its
Android export binds 291 authored inputs (`e19193e3…`). Installed Android checks
confirm English and Oromo Tracking ID/code fields above the keyboard and an
opened-link code-only form. Keyboard avoidance, one footer, Go, quiet fresh-entry
state and access rules are preserved. The owned emulator/Metro sessions are
closed and the original display configuration is restored. This remains debug
runtime qualification, separate from signed/Play installation.

The earlier `7b2ebbc5` CI has finished: the eight browser shards report 635
passes, 98 intentional project skips and 83 failures; Featured team permission
also fails its old navigation expectation. Operational proof, validation,
container and mobile boundaries pass. This is a failed superseded baseline,
not release qualification. The team is reconciling confirmed obsolete task,
navigation and fresh-proof fixture assumptions against actual desktop/phone
outcomes, preserving permission, privacy, saved-state and recovery checks. Any
unconfirmed product issue stays open. No repeat full CI or final unsigned build
will start until known findings and focused replays are resolved. Publication,
final exact-head CI, signing and Play acceptance remain pending.

## December 6 — task layout review across the platform

The focused layout is implemented across confirmed mixed-task screens: admin
Account/Tracking, public provider profiles, business Account/Team, document
submission/history and native fleet editing/privacy. The source inventory
covers 85 web and 39 registered mobile entries. Existing coherent list/detail,
map, creation and reading tasks retain their structure.

Actual final web recovery/navigation passed 12/12 at desktop/320px, followed by
six profile/admin/language cases and two settled-map locale replays. All six
owned business fixtures read back absent. Native compact task and private-file
jobs passed; the full paired owner/staff web/Expo journey passed, including
forbidden-change denial and exact fixture cleanup. Final gates passed: 2,126
web/shared and 694 mobile tests, zero skips; web/mobile TypeScript, native lint
and 1,079/1,079 native translations. Test-only harness repairs preserve the
original missing-record, privacy and tenant-denial assertions.
Managed examples refreshed twice: 143 fresh/current reports and one future plan
each, with two real-phone observations unchanged. See the
[task-layout review](operations/TASK_LAYOUT_REVIEW_2026-12-06.md) for source vs
actual coverage, exact receipts and release-held gates. No production operation
or release build is authorized by this layout request.

## December 6 — compact Tracking and pilot confidence follow-up

The owner's long-scrolling Tracking complaint is addressed with a compact
shipment overview and focused Details, update, progress/proof, agreement, owner
customer-link and completion tasks. Important approval/proof and incident
controls stay prominent. Web provider/owner/shared and native owner/provider
siblings retain permissions, drafts and saved-write readback. Recorded review
also found a stale provider Unloading projection after owner approval; matching
notification/focus/manual refresh now reconciles that record without retrying
writes or interrupting active proof/edit tasks.

Actual desktop/320px owner navigation passed 2/2; full two-actor proof, approval,
completion mail and review passed 2/2. Provider role/task and camera-failure
journeys passed. Final native/integrated gates completed with the broader task-layout cohort;
see the current review above and `.local/launch-pilot-confidence-20261206/`. Six successful local QA recordings
are indexed there. The [pilot review](operations/PILOT_LAUNCH_REVIEW_2026-12-06.md)
recommends a small supported brokerage pilot after the exact coordinated release
and installed-Android gates. No hosted mutation, build, publication or release
hold removal is implied.

## December 6 — business verification policy qualified locally

The [business verification review](operations/BUSINESS_VERIFICATION_POLICY_2026-12-06.md)
implements the latest owner decision: BROKER and enterprise SHIPPER networks
require current approved business-owner National ID, business licence and
location proof. Transporter reviews stay optional and encouraged; additional
Live vehicles retain the existing authority safeguard. Migration 344 is local
only. Existing agreed Tracking, Support and authorized security revocations
remain available. Web and native share the required checklist and owner-name
recovery; linked native Documents Back/reload now consumes its task intent safely.

Actual web business journeys passed 4/4 at desktop/320 px; Expo policy/recovery
journeys passed 4/4, and a fresh populated public/private map replay passed.
Final gates: 2,067 web/shared and 686 native tests, zero skips; types, native
lint, 1,080 native translations and 42 source-bound SQL rollback suites passed.
All 143 managed examples have fresh reports and one future plan; both original
phone observations and all temporary fixture cleanup were read back. Receipts:
`.local/business-verification-policy-20261206/`. Installed Android remains a
separate held gate. No commit, push, merge, remote CI, hosted mutation, signed
build or Play publication occurred; existing release holds remain.

## December 6 — additional first-customer local pass complete

The [first-customer review](operations/FIRST_CUSTOMER_RECHECK_2026-12-06.md)
completed new-business entry, beta delivery, driver/fleet reporting and recovery,
fleet map return, shipment proof/approval/email/review and backend participant
continuity. Repairs cover uncertain acknowledgements, stale denied editors,
confirmed parent reloads, draft retention, focused feedback, compact accessible
search, business identity in licence forms and native map selection on return.
Full checks passed: 2,059 web/shared and 674 native tests, zero skips, types,
native lint and translations. All 143 managed examples refreshed with one
future plan; real-phone observations preserved. Exact temporary fixture cleanup
and fresh public/private visual checks passed. Private receipts are under
`.local/launch-customer-recheck-20261206/`. Installed Android remains a separate
gate; production, push/merge, build and Play holds continue.

## December 6 — second whole platform local review complete

The owner requested another visual and task review and an explanation of the
recurring defects. Independent web, mobile and backend lanes repaired
sibling-form omissions, lost-response recovery, private-file delivery and
dialog composition, plus planned-route Tracking context and shared-shipment
Back navigation. The [second review](operations/WHOLE_APP_RECHECK_2026-12-06_R2.md)
and [workflow procedure](operations/WORKFLOW_VERIFICATION.md) separate product
defects from test/environment failures and track actual outcomes. Web/shared
tests passed 2,042/2,042; native tests passed 649/649 without skips. Types, native
lint and translations passed. All 85 web entries have replay evidence; Expo's
39 screens have source/action review and 57 settled visual observations.
Affected paired role journeys and final fresh Chrome/GPS checks passed. All
143 managed vehicles have fresh capacity and one future plan; original phone
observations were preserved. Installed Android acceptance remains separate;
production, push/merge, build and Play holds continue.

## December 6 — additional whole-platform repeat pass

The new owner-requested pass inventories all 85 Next page entries, 39 Expo
screens, nested role tasks, layouts/recovery states and 251 API route files.
Its source coverage, settled browser evidence and remaining installed-device
checks are recorded separately in `.local/whole-app-recheck-20261206`.
Migrations 341–343 are installed locally only. Repairs include temporary Auth
recovery, the retired capacity-photo upload bypass, personal-owner Support alert
eligibility, full partner pagination/recipient reads, safe workspace conflict
recovery, provider read-only shipper discovery, compatibility navigation,
verification draft identity and translated compact layouts. The integrated
replays and full quality gate are complete: 2,021 web/shared and 639 mobile tests
passed without skips, alongside the recorded source, type, local HTTP/SQL and
browser checks. The [whole-platform recheck](operations/WHOLE_APP_RECHECK_2026-12-06.md)
separates source coverage from actual task evidence. Release builds and
production remain held.

## Next combined web and Android batch

The December 6 Tracking follow-up separates shipment-owner customer links from
provider/driver operation. It adds a per-shipment, private, last-90-days activity
view for real customer-link and opposite-side openings, retry-safe entry IDs
and paginated server timestamps. Polling does not count as an opening. Owner
attachment, assignment, agreements and handover stay separate. Proof delivery
now rechecks current permission after Storage returns. Migration 340 is installed
locally. The full web quality gate passed 1,994 tests, and the mobile suite
passed 629. Final focused regressions, desktop/320 px role journeys, Amharic
Expo layout, installed Android Back/foreground, and the full shipment completion
and review replay passed. Receipts are in `.local/tracking-link-activity` and
`.local/screen-recheck-3`. This is not a hosted deployment.

Use the [release scope record](operations/RELEASE_SCOPE_REGISTER.md) for the
combined candidate and its remaining release checks. The last recorded web release reference is
`82a4a03`; recheck the deployed version before any promotion. The combined
candidate is in local review against schema 344; the earlier Tracking-only
qualification targeted schema 340. The
December 4 pass checked actual web and Android workflows and corrected issues
in Discover, Dispatch, Tracking Trust, Featured and installation. Exact signed
Android verification, hosted changes and publication remain open. The example-only
marketing staff role and retirement of non-location simulation are outside this
batch.

The December 5 local pass keeps Discover search available across a temporary
refresh failure, preserves a selected transporter through business signup, and
adds two-way partner invitations. Provider Tracking can page and search by its
reference. A refreshed Tracking record clears sharing controls for links revoked
in another tab. Support retains the specific Tracking interruption when that case
opens the support form and shows the saved closure in the conversation. The
[workflow edge case register](operations/WORKFLOW_EDGE_CASES.md) records local
evidence and open field checks.

The next local recheck focused on interrupted work. Discover restores the
previous map view on browser Back. Partner invitation results lead to the
workspace that sent the request. Browser Tracking revalidates the original
recipient grant before showing a shipment after a tab or history change.
Drivers retain a staged milestone photo if a browser save cannot be confirmed,
and refresh reads the saved stage before enabling another attempt. The
[workflow edge case register](operations/WORKFLOW_EDGE_CASES.md) tracks the
desktop, phone browser and Expo replays and remaining device checks.

## December 6 — repeated screen and interaction audit

The local audit now includes public/business, provider/driver/fleet, Admin and
Support workflows, record navigation, interruption recovery and localization.
The detailed route inventories and browser/Expo evidence are in
`.local/screen-recheck-3/{PUBLIC-BUSINESS,PROVIDER-OPERATIONS,MOBILE}.md`.
These record actual task replays separately from source coverage and Android
installation evidence; they do not claim that every possible combination ran.

Vehicles keeps its default List and offers a Map of the same owned roster and
filters. Selection stays on that map; management and Tracking preserve the
selected vehicle and return context. Polling rejects a different authenticated
actor and malformed nested data. Public Discovery requires preferred route or
area coverage for a vehicle pin, while keeping its basic listing available.
Coincident current, planned and preferred geometry uses separate display lanes
and closest-line touch selection without changing saved coordinates or privacy.

The final route decision is one current route plus one future planned route.
Future percentages are reserved space. Continue and Start remain deliberate,
with current-space confirmation and independent shipment milestones. Cargo-space
photos and the photo filter refer only to the exact current route. Migrations
338 and 339 passed local rollback checks and are applied locally. All 143
managed example reports refreshed with one upcoming route; 141 simulated
locations refreshed while two existing phone observations retained their true
capture times. History and stored photos remain intact.

Production, merges, signed Android builds and store publication remain on hold.
Local gates passed: 1,978 web/shared and 622 mobile tests, both type checks,
focused mobile lint, source/spec/workflow checks, desktop/phone/Expo reviews and
the Android driver/fleet scenarios. Reconcile the release scope and complete the
remaining signed-artifact/field qualification before requesting an exact-source
release decision.

## December 4 — Transport Network and Android release candidate

The local candidate keeps existing partners in Your Dispatch Network and
opens transporter and vehicle details beside wide maps or in focused phone
views. Manage partners and Tracking expose contextual return links. The local
database is at migration 311 and the refreshed Sheger fleet publishes 15
vehicles with 14 distinct ordered preferred corridors. Android version 1.3.1
build 14 is the candidate. Check the Play Console release state before directing
testers to update. The exact web release and hosted examples need their own
deployment readback.

Updated 2026-12-03. Start with the [product brief](PRODUCT_MASTER_PROMPT.md),
[feature/test index](../specs/TRACEABILITY.md) and [local setup](LOCAL_SETUP.md).
The [preserved November 11 checklist](PROGRESS_HISTORY_20261112.md) retains the
original source-bound results, failures, artifact hashes and private receipt
references byte for byte. Its local-only and pending statements are historical;
the source, hosted schema, web publication and installed Android are separate.

## December 3 negotiated GPS reporting

The original `feat/tracking-continuity` qualification ran separately from the
Transport Network release. Historical migrations 305–309 and their role tests
passed on disposable local databases. The integration based on `9a3a47d` keeps
these unpublished migrations after the hosted ledger as 318–322. Two
unfinished shipments pinned one GPS
assignment until both resolved. The independent agreements used different
reporting windows. Tests covered private case access, false or simulated
updates, the human review hold and restoration, and database security.

The 318–322 integration applied successfully in a rollback transaction on
the isolated local database at ledger 312. Five continuity SQL suites and
the existing source-selection and location-radius suites passed. The feature
flag remains off by default. This rehearsal did not change the existing ledger
or qualify a new installed Android build.

Web and Android allow the shipment owner to propose a reporting window of at
least 30 minutes. The transporter accepts the exact version, with the route,
cargo, dates, location sharing, photo requirements and any handling instructions
in view. Either side can propose an amendment after connection. Private outage
updates and the Support link work from Tracking. Trust staff have a dedicated
review queue. The scheduler is opt-in with
`LOADGISTIC_TRACKING_CONTINUITY_ENABLED`. It uses the existing minute function.
On desktop and mobile browsers, the transporter and shipment owner accepted a
revision from 45 to 75 minutes. The signed-in participants could open Updates
and the private Support case. Guest access was denied. The Trust team exercised
hold, dismissal and restoration from its review queue.

The Android emulator signed in as a self-managed driver, opened the assigned
shipment and saved Going to pickup with phone location permission denied.
The agreement showed 75 minutes. The background service now checks for
phone-tracked shipments before enrolling the driver’s phone. The GPS-only
workspace opened without the phone-location warning. This test used simulated
hardware data. The disposable records were removed and the emulator was shut
down. Location disclosure to law enforcement and volunteer outreach require
a separately authorized process.

## December 3 transport network navigation

The follow-up is in local release validation. Directory filters, private vehicle
profiles, rolling ten-review stars, signup recovery, stable vehicle numbers,
public metadata and Android app links are in validation. Business owners use one
workspace @username. Staff can find it in Accounts and open the owner's private
account record. Businesses manage Partners inside Private Capacity Network.
Pending network activation uses the same business licence guidance on web and
mobile. The local database has migration 304. The 248–304 replay and populated
example apply, readback, repeat and rollback passed. Production remains on its
prior deployment and schema 247. The af55189 approval is preserved as its exact
historical scope.

The new 1200×630 social preview was rendered and inspected locally. Root type,
source/spec checks and focused SEO/localization/identity tests passed. Google
Play Console's official public app-link certificate was verified without
exporting a key or changing signing. The live association URL currently returns
404; publication and actual OS verification are pending. Local browser suites
are serialized. One Next development server restart interrupted a signup
redirect, so the affected file is queued for a full rerun. No new GitHub CI run
has been started while known local checks remain outstanding.

The local web quality run passed 1,829 tests and the type check. Its single
opt-in case for a reminder email passed separately against local Mailpit. The
production build served both network tabs, the Android association file and
the 1200×630 social preview from the compiled artifact. Native types, lint,
534 unit tests, all 951 fixed-copy translations and the Android export passed.
The current npm audit had zero critical findings, and the Android source-map
check confirmed the remaining reviewed findings are limited to development
tooling. The Android export is a build check. Play verification and publication
require the signed artifact and the live association URL.

On both browser widths a new broker chose one workspace username and saw
the business licence guidance and its document link. The corrected broker
journey verified the same connected vehicle and shipment in web and Expo.
Current-route trust information appears on the current route. A planned route
keeps its own dated reserve estimate. Both targeted phone fleet cases passed
after the signup redirect and fixture teardown checks were corrected.
The focused vehicle and driver document journeys passed on both widths. The
staff permission checks confirmed the Support revocation, retained Featured
access and web-only staff sign-in.

The regular local refresh wrote 143 new example reports on December 3.
The installed 1.3.0/code 13 debug build on the dedicated 320dp emulator opened
the old HTTPS transporter URL and the new private route and space filters.
The fresh example LG-VEH-F0214 showed its current route and photo. Requesting
a new photo opened signup. Android Back returned to the same vehicle. A lost
ADB reverse tunnel initially interrupted local capacity reads. The same query
and pagination succeeded after the tunnel was restored. The emulator and its
Metro process were shut down. The installed check used an explicit Android
package launch. OS verification against the Play signer and public website is
still pending.

Negotiated GPS reporting terms, outage reviews and device removal guards are
being implemented separately on `feat/tracking-continuity`. They are outside
the release scope documented here.

The public navigation item is Transport Network. Find Transporters opens the
opt-in directory, and Private Capacity Network opens the partner capacity workspace.
The visitor preview explains its sample data once and offers Build your network.
Ordinary directory contacts use the transporter's published public contact
choices. Partner sharing and collaborative capacity remain subject to network
authorization.

The installed 320dp Android check exercised the exact vehicle, current-route
photo, business signup and hardware Back. A MapLibre 11.5.0 bridge race initially
called project after its map was detached. A source-checked postinstall repair
rejects that read on the Android UI thread. The rebuilt APK repeated the flow
successfully and reopened the same 80% current route without projection errors.
The task emulator was shut down after verification.

A real signed-out directory browser test on desktop and phone displayed a listed
fleet's published phone and WhatsApp, then confirmed their withdrawal removed
both. Example contacts continue through business signup. The 5,000-vehicle scale
check passed its original five-second limits after the fixture search adopted
the canonical LG-VEH number prefix.

## December 3 clocks, route stops and location sources

Web and mobile show a 12-hour clock with explicit AM and PM. A departure, arrival,
or status update keeps its existing time zone. A same-day arrival shares the
departure date. An overnight arrival displays its own weekday and month. The
filter and trip editors continue submitting their original canonical values.
Every minute of the day round-trips through the common clock conversion.

Consecutive route stops use alternating directional connectors. Preferred
corridors show both directions. Current space and future reservations open in
separate map controls. The map and controls use the same route colors.

The December 3 local refresh updated all 143 active example capacity reports. Each
has a distinct vehicle number and two upcoming trips. The examples include
43 fresh illustrative GPS locations, 98 fresh illustrative phone locations
and two existing obscured device reports with their original observation times. The
source label describes the specific location shown. Public directory markers
use published service areas and exclude these private capacity source fields.

## December 3 directory grouping and vehicle inspection

All Transporters groups fleets and independent drivers separately, including
when they share a city or their pins compete for space. Local directory readback
returned 30 providers and 143 vehicles. One position contained two fleets and two
independent drivers, while another contained one of each. Opening a cobalt
driver count shows the same cobalt rim around the individual vehicle. A navy
fleet count resolves to garages with navy rims. Desktop and 320-pixel Chrome
verified the visible colors across this transition and from a private capacity
group to an individual truck.

The private map and scoped provider vehicle map use the same inspection controls.
Vehicle and driver contains the assigned driver, reviewed documents and contact
options. Current route shows the reported space on the trip in progress. Planned
routes show dated future estimates. Preferred routes show usual service. The
reported location opens from the vehicle or its privacy ring. On a signed-out
example, the existing trip photo opens and a new photo request enters signup.

## December 3 vehicle and account identities

Vehicle numbers use `LG-VEH-` and retain the original suffix. Both forms resolve
to the same vehicle in Tracking and search. The public provider vehicle profile
has a stable vehicle-number link and retains existing report links. The example
preview declares its purpose once and routes requests to business signup.
Desktop Chrome and a 320-pixel phone viewport opened Sheger Freight Network’s
Hino 500 Box through both links, inspected its photo and returned from signup.

Migration 292 assigns unique private account usernames. New members choose a
username after verifying their identity. An individual’s private account and
a fleet’s published handle have independent visibility. Migration 293 assigns
missing vehicle numbers and preserves assignment, grant and report identifiers.
Local readback found 148 distinct vehicle numbers and all 143 managed active
example vehicles received new dated capacity reports and two upcoming trips.

Read-only preflight of production ledger 247 counted 362 profiles and 146
vehicles, one retired. Two vehicles need a number. The conversion found zero
malformed numbers or collisions. The complete number and identity baseline was
encrypted and recovered locally. Production approval for the earlier candidate
covered migrations through 281. This larger receipt belongs to a new release.

## December 2 broker map navigation

The local All Transporters directory counts providers first. Opening a fleet
keeps the company in view while its vehicle numbers distinguish similarly named
trucks. The directory readback found 143 distinct vehicles across 30 providers.
The December 2 iteration used a single Trip schedule entry. It compared
current availability with two dated future reservations. Each trip opens its
own details and photo. Vehicle and driver contains identity and contact actions.

The local example refresh generated 143 distinct current reports and two
future trips for each. Chrome on desktop and a 320-pixel phone layout exercised
Kalkidan's vehicle identity, all three rows, photo scope and return focus.
The UI skill records how to compare discovery, selection and Back on populated
screens and links to the research behind the workflow.

## December 2 full example generation and freight catalog

The latest local generation refreshed 143 active example trucks and scheduled
two dated upcoming trips for each. It generated 141 explicitly labelled
example locations. Two trucks retained device-controlled location records.
Kalkidan Assefa's Toyota Hiace cargo van now shows its current route and two
separate dated reservations. The Android 320px test opened and switched
between trips in a populated modal. The installed legacy Android client can
still read the feed through the original device-source contract.

The local refresh replaced 18 marked vehicles or trailer sets in place. The
hosted read-only inventory contains 19 active catalog changes among 145
examined vehicles, including two private reviewer trucks. One retired
example still has its historical motorcycle record. No production write has
run from this candidate. A PostgreSQL 17.11 rehearsal applied migrations
248–291 and verified row-level security on all 152 public tables.

The local browser review checked the populated directory at 1280, 390 and
320 pixels. The short-phone map fits above the footer, and Kalkidan's card
shows the vehicle first. Its expanded view keeps the preferred corridor and
profile and network actions reachable. Chrome on desktop and at phone width
granted notification permission and delivered a capacity review alert through
the installed service worker. Expo confirmed fleet and Tracking actions,
including cancel, repeat, and cleanup of the disposable records.
The private photo filter excluded a truck before upload and included it after
the assigned driver saved a photo. Reopening the filtered URL restored the
same filter and result. The broker and authorized staff then opened the image
through the private workspace.

## December 2 populated examples and design review

The in-place local refresh repaired all 30 existing on-duty examples with missing
planned routes. The public directory now has a populated fleet and independent
operator with fleet-wide and individual preferred corridors. The signed-in
broker and enterprise have separate grants to four example trucks. They cover
Empty, Full and Partial, unknown or fully reserved future space, verified and
unverified shared loads and a route with no photo. The six sample tracking
agreements produce genuine workflow history inside the local demo. A broker
opened the two stored photos on their respective current and upcoming trips.
New customer workspaces retain the normal invitation experience. The refresh
commands and local role accounts are in [Local setup](LOCAL_SETUP.md).

The directory selection places the profile, truck, verification, preferred
corridors and earned history in their own sections. Desktop, phone-width
Chromium, Expo and an installed 320px Android emulator exercised the selected
card. Staff opened a waiting case from Needs attention. A driver opened planned
trips, viewed a saved cargo photo and launched the Android system camera.
The pending phone-device release stays queued when the backend cannot confirm
ownership of the prior session. [Android device checks](operations/ANDROID_DEVICE_TESTING.md)

Read-only production checks found schema 247 and 143 known operator trucks.
There are 26 on-duty example reports to repair, including 17 Partial and nine
Empty. Another 44 former fleet trucks are now independent-driver vehicles.
The release fixture binds the current owner, assignment, report and public
profile, then verifies its outputs through the directory and trip APIs. The
separate Play reviewer broker has no approved licence. Its restricted workspace
and private vehicles must stay isolated from public operator examples. The private reviewer plan uses one separate Enterprise workspace and its two existing
private trucks. The existing broker remains unlicensed. Local checks cover the
workspace switch, duplicate setup, unrelated accounts and outbound delivery.
Version 12 remains the previously published Android build.

The release export generated all 174 web pages. Mobile type checking, lint,
481 tests, 936 fixed translations and an Android runtime export passed.
The repository quality run passed 1,735 tests, with the opt-in email test
also passing separately in the local Mailpit inbox. See the [example refresh
runbook](operations/EXAMPLE_NETWORK_REFRESH.md) for the retained workflow.
With 5,000 synthetic trucks, the isolated public preview returned its first
page in 683 ms and its fully reserved future-trip match in 77 ms. All seven
existing queries passed the five-second limit. Route search took 4.92 seconds,
and a contended run exceeded the limit on the cluster overview at 5.82 seconds.
Both runs rolled back the synthetic benchmark records. The full hosted schema
247 export restored into an isolated PostgreSQL 17.11 instance. All 34 candidate
migrations through 281 applied in order. The resulting 151 public tables all had
row-level security enabled. The schema rehearsal contained no customer rows.

An ordinary provider can show a published truck and its recorded verification on
their public profile while keeping its capacity private. Featured examples must
also have a shared, open report with a valid planned route and current driver
before they can show available space. Authorized shipment recipients retain the
agreed truck identity when a transporter changes capacity sharing. The database
checks cover an ordinary independent operator, profile withdrawal, private
reviewer workspaces and revoked tracking access. The updated profile and
tracking contracts are migrations 282 and 283.

## December 2 owner-request reconciliation

This is the local development candidate on `fix/pilot-product-consistency`.
Remote `main` and `production` both pointed to `e8c85c4` at the December 2
Git readback. Neither remote branch contains the changes summarized here.
The earlier local verification covered migrations 248–278. The November handoff and the
earlier sections below describe the versions they tested.

| Owner request | Current decision and evidence |
| --- | --- |
| Public marketing, directory and private map | Marketing describes working with trusted transporters. **All Transporters** is opted-in discovery with its own filters, public contact, fleet or truck markers, verification and aggregate history. It uses base cities or published corridor midpoints. **Your Private Network** shows operator examples before signup and a broker's own shared vehicles after login. An empty network offers discovery and invitations. Ordinary transporters cannot publish actual capacity to visitors. |
| Markets and roles | Enterprises and eligible licensed freight brokers build networks. Forwarders and logistics service providers are outside the current signup and marketing audience. Signed-out people can open an opted-in profile and use published contact details. Adding a partner requires the appropriate account and acceptance. Fleet owners can scope preferred corridors to all or selected vehicles. Independent operators use their own authority. Employed drivers see their assigned truck and delegated permissions. Platform administration and staff queues remain web-only. |
| Current and planned space | Each on-duty report requires an explicit planned route. Search applies direction, dates and estimated space to one trip. Multiple independent trips can overlap or run in opposite directions. A transporter can enter an approximate reservation or leave it unknown. The earlier broker-booking proposal was superseded. Starting one trip requires a new current estimate and keeps that trip’s identity. A previously opened editor cannot replace the new report. |
| Tracking and cargo evidence | Starting or accepting Tracking creates no capacity reservation. Loading prompts the authorized publisher for a review. Private shared-load context comes from actual tracked agreements and shows an aggregate trust warning. In the signed-out preview, visitors can open a fictional current-trip photo and try a simulated request. In an authorized private network, brokers can see the latest photo and its timestamp for each trip and request a new one. Rollback tests cover replacement, trip start and grant revocation. |
| Realistic examples and incomplete records | The initial local audit found 17 Partial and 13 Empty examples without usable planned routes. The in-place refresh above repaired all 30. The first example capacity page returned 17 vehicles and zero invalid routes. Fresh imports assign an explicit fictional itinerary to archived example trucks that previously only had a service area. Real records never inherit a preferred route as a trip. |
| Reminders and email | Updates prompts the listing owner when directory placement is missing. For shared trucks, it flags a missing first report or planned route, a stale Partial estimate, or a trip past its planned arrival. Independent operators act themselves. An assigned fleet driver with permission to publish capacity receives the truck reminder. Otherwise, the fleet owner receives it. Loading reviews take precedence. The provider may opt into a single inactivity email for unresolved work affecting a shared truck. Directory maintenance stays in the app. Eligibility, exact timing, device behavior and email limits are documented in [Pilot workflows and alerts](PILOT_WORKFLOW_ALERTS.md). |
| Ship, test and operate | Local Chrome, installed emulator, server tests, migrations and hosted releases each have separate evidence. Use the emulator for native interactions and material visual changes and shut it down afterward. The November 30 handoff records Android 1.2.0 (12) available to Internal testers and submitted to Closed Alpha and listing review for Ethiopia and the United States with the twelve-account list. This candidate needs a newer build. Individual enrollment, phone installation, moving-phone GPS and tracker hardware still need verification. [Pilot release](https://github.com/falmata-tech/loadgistic/pull/48) · [Play history](operations/GOOGLE_PLAY_SETUP.md) |
| Technical viability | The setup, role audit, access decisions, public copy and store tracks already have dated records. Current local workflows can support a supervised pilot. The number of registered customers alone does not establish concurrent capacity, mobile background reliability or monthly provider cost. The seven database queries in the 5,000-truck benchmark took 0.70–2.31 seconds locally. The public directory paginates by 40 providers, and the client collects the pages. One listed fleet with 5,015 trucks returned 1,013,502 uncompressed JSON bytes. Large-fleet expansion and weak-phone-network response still need a dedicated pilot check. |

**December 2 verification**

- The repository quality gate passed with 1,726 of 1,727 tests run. The opt-in
  email delivery test also passed separately against the local Mailpit inbox.
  All 477 mobile tests passed. Both TypeScript checks and mobile lint passed.
  The production web build generated all 174 static pages. The build reported
  CSS compatibility warnings for existing alignment rules. The migration 278
  database security gate and 297 combined public/private filter checks passed.
- An installed Android driver opened Updates and changed the reminder preference.
  The database reflected both choices. The test account was removed and the
  emulator was shut down. Desktop and phone-width browsers also followed
  the reminder to the relevant editor and checked that resolving it cleared it.
- A broker saw 40% free on the current trip. Filtering for fully reserved future
  trips selected the right trip even when it ran back along the same corridor.
  A third trip showed that its estimate was unknown. Chrome and the Expo web app
  verified the route selection and photo control. Amharic, Afaan Oromo and Somali
  fit the 320-pixel browser layout.
- A driver uploaded a real test photo to a specific trip. The connected broker
  opened it and lost access after the grant was revoked. Database tests also
  exercised starting a photographed trip and removing a route during an upload.
- Desktop and phone-width Chromium completed the four provider workflows. A
  driver published Empty on a real planned route, reported 65% free, then went
  Off Duty. Another driver started a fully reserved future trip at a fresh 35%
  estimate and retained the other trip. Both clients saved and removed a
  truck-specific preferred corridor. Text-only web saves use native form
  encoding and keep repeated city fields in order.
- A malformed viewport uncovered by the SQL regression suites now returns no
  matches. The three discovery parity suites passed after migration 277.
- Earlier runs exceeded the five-second limit. After migration 278, the
  5,000-truck database fixture returned all expected rows. Transporter search
  took 2.31 s, the provider map 0.80 s, route matching 1.99 s and the overview
  1.49 s. Initial, filtered and continuation pages took 0.70–0.85 s. Exact
  driver eligibility and ordered results matched the previous projection.
  The benchmark transaction rolled back all test trucks and drivers.

**What still needs a pilot or a separate release decision**

- Android 1.2.0 (12) was available to Internal testers at the November 30
  release handoff. Closed Alpha and five English listing updates had been sent
  to Google for review. The twelve invited accounts and the two selected
  countries establish eligibility. Individual enrollment, retention and
  installation remain unverified. The directory, private route estimates and
  reminders in this candidate need a newer signed build and matching screenshots.
  [Internal testing link](https://play.google.com/apps/internaltest/4700942405023499701) · [Release record](https://github.com/falmata-tech/loadgistic/pull/48)
- The phone supplies location for most pilot drivers. An emulator can exercise
  permission, consent and navigation. A moving phone with the app backgrounded,
  a closed-app notification on a physical device and a physical tracker still
  require real devices. See [mobile qualification](operations/ANDROID_DEVICE_TESTING.md).
- Desktop/mobile role reviews and SQL checks cover operational boundaries.
  Staff work includes the existing Trust and Operations queues and scoped access.
  New tracking requests and shipment issues are candidates for an additional
  operational alert if pilot users miss those handoffs. Optional route photos,
  optional undated plans and directory opt-out create no reminder obligation.
- Public narrative uses geography-neutral language. City names on actual maps,
  operator examples and the company's factual office address are retained.
  The **Independent drivers** label covers owner-operators and self-managed
  drivers. Ownership and permission remain facts about the individual vehicle.

**Reusable role-audit prompt for another app**

> Act as a real customer, every role that serves that customer, and the technical
> lead deciding whether to launch. Read the app's current role and permission
> model. Create disposable accounts with realistic records in an isolated
> environment. Pick a complete customer job. Perform it through each role’s
> ordinary screens on web and mobile, including the handoffs, and verify the
> saved result from the receiving role. Exercise empty and populated states,
> stale edits, retries, permission changes, denied actions and notification
> delivery. Check the labels and evidence that a customer uses to make decisions.
> Record what you actually did, where it failed and the user impact. Prioritize
> fixes for the intended audience and budget. Identify checks that still need
> a real device, provider integration or release. Keep a decision log when later
> instructions replace earlier ones.

## December 2 Tracking and Capacity integration audit

The local database is at migration 259. The audit reproduced an incorrect load
owner assessment after team attachment and stale confirmations that could change
the published percentage after another load or a transfer of driver authority.
The private map now prompts partners to confirm space while the transporter has
a pending review. The decision and recovery notes are in [ADR-094](DECISIONS.md#adr-094--capacity-during-shared-load-tracking-2026-12-02).

Rollback tests used a licensed broker and a separate enterprise with two
shipments on one truck. They exercised request, acceptance, issues before and
after Loading, mixed ownership, team attachment and detachment, licence expiry,
delivery approval and cancellation. The stored estimate stayed at 40% until an
authorized publisher changed it. Separate tests rejected stale confirmation
with the previous estimate and review intact. Thirteen local SQL suites and
the database security gate passed.

A disposable broker, transporter and staff member exercised private vehicle
sharing, Loading, team access, private-map confirmation and authorized Tracking
in Chrome and Expo. The fixture cleanup completed. Desktop and phone Chrome
also exercised the Tracking request and progress flows. Four-language marketing
checks covered the restored headline and About-to-business-signup action.
The installed Android development client showed the headline above the sample
map, opened the Private Network entry and reached signup. The task emulator was
shut down. The website, app, and Google Play listing source are local candidates.

The final repository quality check passed all 1,717 tests and type checking.
Mobile lint, type checking and all 469 tests passed. Both client suites now
exercise a capacity form kept open as a second loading event arrives.

## December 2 Example and Private Network candidate

The local migration ledger includes 252–255. Public Capacity uses trusted example
inventory. Eligible enterprises and licensed freight brokers land in their own
Private Network and can find or invite transporters. Real vehicles are shared by
explicit partner grant. Partial Capacity and Tracking show the status of other
tracked load owners and guidance on trusting the transporter.

The repository quality gate passed 1,715 tests. Mobile lint, type checking, and
468 tests passed. The local SQL checks covered public isolation, broker licence
expiry, exact vehicle grants, warning privacy, and map/search regressions.
Chrome and Expo exercised the empty network, saved lanes, broker connection,
transporter vehicle grant, partial-load notice, and staff access. The Android 35
emulator opened the native share sheet with the transporter signup URL. The
temporary emulator was shut down after verification.

This candidate remains local. [ADR-093](DECISIONS.md#adr-093--example-and-private-networks-2026-12-02)
covers rollout and recovery.

## December 1 broker and fleet workflow candidate

Local migrations 250 and 251 add a Capacity review on committed Loading,
explicit confirmation of an unchanged estimate, private saved broker lanes,
and scoped staff work queues. The [pilot workflow and alert notes](PILOT_WORKFLOW_ALERTS.md)
record the role rules, delivery channels, and qualification evidence.

## November 30 pilot consistency candidate

The [product audit](PRODUCT_CONSISTENCY_AUDIT_2026-11-30.md) identified the
example marketplace, independent report freshness, direct trips and proof
labels as the first pilot changes. The local candidate projects no example
callbacks, labels example signals and profiles, and uses the same Capacity and
location freshness flags on web and Android. The broker's Network links to a
connected provider's shared vehicles.

The local migration ledger includes 248 for optional stops with a registered
Tracking owner and 249 for the administrator's read-only Example activity page.
The [local pilot fixture overlay](../resources/fixtures/local-broker-pilot.json)
adds dated Planned offers, pending and expired evidence, and constrained driver
access during fresh local fixture imports. Hosted migrations and app publication
have their own release gates.

Local readback checked all 88 example vehicles across seven pages and one
example profile for contact removal. Chrome verified a transporter-created
two-city shipment through guest access and the read-only admin status at
desktop and phone widths. The broker rehearsal covered the scoped **Shared
vehicles** link, staff read and write boundaries, and Tracking in Chrome and
Expo. The Android 35 dev client displayed the example inventory label. Its
vehicle selection ran into a loading timeout in the emulator. The same public
loader completed in a local process, and the capacity detail was exercised in
Expo. The task emulator was shut down after the check.

The final local quality gate passed 1,710 repository tests. Mobile lint,
type checking, and 466 mobile tests passed. Eight phone-width browser tests
and four desktop workflows passed. The Tracking and platform-control SQL tests
ran in rollback transactions, and the database security check passed.

## November 29 production and handoff

[PR #44](https://github.com/falmata-tech/loadgistic/pull/44) merged at
`36bf84502ad0985e006b9a2a6a26db5430dda982`. All 16 main CI jobs passed.
[Netlify deploy](https://app.netlify.com/projects/loadgistic-473/deploys/6b0b9769bd221faa8bd6cddc)
is published and locked. Supabase ledger 245 and the post-change Advisors and
Data API checks passed. This release applied six reviewed demo-data operations.

The first natural 09:00–11:00 Addis Ababa simulator window produced nine
Capacity receipts across the three runnable targets by 09:08. Both GPS and
Phone recorded fresh reports. Two configured targets remained paused. A
complete public-market readback found 59 example vehicles, including 25
Partial examples, each with reported space and a Planned route.

Use [the repository handoff](operations/HANDOFF_2026_11_29.md) for the Git
baseline, historical draft branches, browser evidence, and pending checks.

## November 24 Somali localization

Soomaali is the fourth language in web and Expo. The existing language
preferences store the selection, and built-in push messages use the same
catalog. Use short labels for navigation and explain what people can see or
share in the workflow itself. Available space is **Booska bannaan**, a broker
is **Qabanqaabiyaha rarka**, and shipment tracking is **La socodka rarka**.

Both audits include Somali from the shared supported-language list. The web
audit covered 1,694 fixed messages and its separately checked conditional
labels. The Expo audit covered 859 fixed messages. Local Chrome review
captures and browser results are under `.local/somali-review` and
`.local/mobile-language-review` in the working checkout. The implementation
uses the existing cookie and app storage with no database migration.

## November 23 Cluster zoom and provider profiles

Truck clusters zoom toward their location on web and Expo. Clusters that
remain at maximum zoom open a scrollable vehicle picker. Selecting a vehicle
uses the usual details and Back restores the prior market camera. The old
display offsets and connector lines for cluster members were removed.

The public provider cover, About and reviews, and scoped map share the same
outside edges. Account documents fill the unused right column on desktop
when there is no cover video. On phones the profile stacks within a common
gutter. Back to Open Market opens the unrestricted feed at `/` for visitors
and at `/app/home/market` for active drivers and transporters with workspace
access. The map inside the profile continues to fetch only that provider's
vehicles.

Chrome at 1440px and 320px confirmed the cover, About/reviews and map edges
align. Awash's profile map returned only Awash vehicles. Back opened the
public Market and its viewport response included other providers. Desktop and
phone web exercised clusters of two and five co-located trucks, including
the maximum-zoom picker, vehicle details and camera return. Expo phone-width
Chrome verified the same cluster sequence and the ordinary Capacity tab
after leaving the scoped profile. Captures and local browser traces are in
`.local/profile-cluster-review` inside the worktree. The Awash fixture has no
cover video. The browser proof is separate from installed Android acceptance.
This preserves the meaningful map interactions under NR-13.

Web and Expo type checks passed. All 463 mobile tests passed. The first
full root quality run had 1,684
passes, one skip and 12 failures. Eleven relay cases failed with loopback
sockets denied by the sandbox, and all 12 relay tests passed when rerun with
loopback available. The other failure was an obsolete desktop-only browser
skip on the cluster hover test. The revised test checks the accessible
label and activation on both widths and keeps pointer-hover checks on
desktop. All 37 browser-gate tests and the spec, source and workflow checks
then passed. These individual reruns are separate from a fresh full quality
run or a release build.

Local handoff is in `.local/planned-route-window` at base `9db3644`. The
existing worktree contains additional local changes. The current previews are
`http://127.0.0.1:3112/`, `http://127.0.0.1:3112/@awash-fleet-services-04`
and Expo `http://localhost:8087/`. The older root checkout also has the
initial cluster and profile-return changes, without this profile layout.
The full workflow matrix, release build, and installed Android review are
handed off. No hosted changes or Android artifact were made.

## November 22 Capacity estimates and private cargo photos

Partial markers show the reported percentage on web and in Expo. The same
estimate appears on the Driver's Capacity home and in Vehicle and driver. Both
editors require an integer from 1 to 99. The database protects the original
report time and assigned-driver scope. Existing unreported customer history
stays unknown. All 107 Partial demo records in the managed fixture have an
attributed estimate from 20% to 90%. The simulator startup accepts only its exact
authored seeds and retains the human-report denial.

Verified a broker request from Private Network, assigned Driver preview and
upload on phone-width web, broker and Capacity staff photo reads, denial after
revocation, and fleet owner removal in Expo. Chrome capture and test evidence
are in the review worktree under `.local/interactive-previews`. The installed
Android camera and hosted deployment remain separate checks.

The encrypted database restore matched 202 relations and 135 ACL entries.
All seven private Storage objects recovered and matched their captured bytes.
The first isolated rehearsal failed because the database dump omitted the
cluster role setting. A read-only hosted check confirmed the exact setting and
zero conflicts. Bootstrapping a new network-disabled restore with that captured
setting passed the unchanged Data API and database security gates, all 16
migrations, and six rollback-only workflow checks. Production was inspected
read-only. Browser and deployment qualification continues in PR 42.

## November 21 production recheck

Netlify confirms deployment `6afbc2ee6c2aa088ac972def` is Published at
`906a51f1`. The live Track form still asks for email. A direct request to
`/install` returns page HTML without the install guide, and the new Tracking
sessions API is absent. Live health returns 200 and reports warning codes for
upload scanning, email delivery semantics and the community tile service.

The retained Netlify logs from the November 17 daily window show both schedulers
invoked. Motion recorded `DISPATCH_FAILED` repeatedly, with no corresponding
motion background logs in the queried range. Capacity recorded
`ADVANCE_FAILED`. The published handlers log only those general errors, so they
do not identify the failing phase. The release candidate already contains
scheduled-entry handling that selects the verified configured origin instead
of the provider's synthetic Request URL, plus bounded phase and HTTP status
diagnostics. Local tests pass for both fixed dispatchers and the existing
site, method, signature, and schedule denials. See
[FEAT-SIM-001](../specs/features/FEAT-SIM-001.md). A natural hosted pass still
requires successful dispatch, accepted saved Capacity and GPS/Phone updates,
and inactivity outside the agreed window.

Draft [PR 42](https://github.com/falmata-tech/loadgistic/pull/42) opened
against the current main and production source. Initial CI passed validation,
the Android internal build and the standalone container. Independent operations
proof passed. The initial browser gate exposed a Chromium interaction between
test request interception and the service worker. The redirected GET's 200
appeared as the original POST's response in Playwright. In a disposable browser
without the interception the worker preserved the real 303. Normal browser
tests now retain transport status checks with the worker disabled, and the
install and offline suite opts in to real worker execution.

The local Featured Prepare request also hit the database statement deadline.
Migration 240 scopes each final eligibility recheck to the selected vehicle
while retaining its lock, current driver, publication and account checks.
A rollback benchmark prepared the same seven missing days on 145 local
vehicles in 5.3 seconds, down from 10.6 seconds. Saved roster history remains
under the existing checks. Driver portrait and owner-qualification tests use
the real profile map and its vehicle drawer.

The revised source passed database and simulator validation, the optimized
web build, the Android internal-build check, the standalone container, the
independent browser proof and all three Featured checks. The broader matrix
identified remaining assertions for the retired provider review list, direct
driver call and old Capacity colors. The browser tests now open the provider
About panel or vehicle drawer where appropriate and verify the current
map key. Local Support review passed signed-in customer and staff exchanges,
FIFO claim and revocation on both widths, and the admin Team layouts. The
local delivery check passed provider progress, registered owner approval,
completion email, and the one-review limit.

The sponsor save returns to its own management page. The browser test verifies
the saved sponsor there and follows the Featured link back to the programme.
Final rehearsal also exposed a separate Featured overview database timeout
after successful programme writes. Migration 241 reuses one eligible-account
query across the seven-day response. On the same local data, the RPC took
3.1 seconds, down from 14.6 seconds, and both versions returned identical JSON.
The overview still enforces Featured permission and reports saved rounds,
roster counts and eligibility changes. The same migration scopes the save's
vehicle rechecks and avoids duplicate driver lookup in the shared eligibility
query. A rollback-only save retained eight slots and ran in 6.3 seconds, down
from 15.6 seconds. The later driver-query change reduced one comparable read
from 5.7 to 2.4 seconds with the same 145 vehicle and driver pairs.
The shared query now checks publication once per account in the same statement.
The final service-role reads returned 145 vehicle and driver pairs in 3.4 seconds
and 32 eligible accounts in 2.3 seconds. Both requests had previously reached
the eight-second database deadline.

A Chrome installation launched the app in standalone mode and opened Track
and About at 390 CSS pixels. Android Chrome at 412 CSS pixels had an active
worker and no installability errors and accepted the app's install action.
Its separate launcher launch could not be reproduced on the loopback emulator.
The latest hosted audit passed the Data API guard and reported zero errors and
one signed-in security-definer warning. Release review and all current
same-source verification still apply.

## November 21 installable web app and broker pilot

Install app is near the bottom of the desktop navigation rail and in More on
signed-in phones. Signed-out phones can find it on About. Supported browsers
offer their install prompt. The install page gives browser-menu and Safari
instructions. The service worker uses a generic offline retry page and allows
updates after open tabs close.

Reviewed the local web app at [About](http://127.0.0.1:3101/about) and
[Install Loadgistic](http://127.0.0.1:3101/install). Chrome reported no
installability errors in a disposable desktop profile. Desktop and phone
Chromium exercised the install entry, prompt handoff, offline cache isolation
and recovery to sign-in. The 390-pixel install guide was reviewed with an
iPhone user agent, in English, Amharic and Afaan Oromo. Screenshots and test
logs are in `.local/pwa-tracking-pilot/`.
Browser alerts still use updates while the app is open. Installation on a
physical phone was outside this review.

Migration 239 enables two-city broker shipments and an optional stop. Broker
job references are searchable inside the authorized workspace. Guests and
providers see the Loadgistic reference. Providers can decline and brokers can
withdraw a pending request. Both decisions clear the old target and reject its
stale revision. The local rollback SQL suite passed including expiry, direct
provider readback, unrelated actor denials and guest proof/reference privacy.
The local catalog privilege checks passed. In phone Chromium, a broker signed
in, created a direct shipment and found it by job reference. The guest opened
the link with its code. The provider declined, the broker reissued and withdrew
a request, and the provider accepted the next request. A saved Going to pickup
update appeared to the broker and guest. At the [Expo preview](http://localhost:8084/business-tracking),
the broker signed in through the local inbox, searched the same shipment
reference, opened it and saw the saved Going to pickup status. The synthetic
records were removed after the browser run.

The Market keeps the map and filters in place with a retry if its first read
fails. A local fixture run returned valid responses for four serial requests
(median 764 ms, max 1,122 ms) and 12 requests in waves of four (median
2,801 ms, max 3,144 ms). Production concurrency still needs measurement.

The web quality gate passed 1,685 tests. Expo passed 460 tests, TypeScript
and lint. The optimized local web build completed.

The published Tracking flow still needs the exact reviewed web and database
release. The production checklist retains external inbox, installed Android,
closed-app notification and scanned private proof checks. The owner deferred
physical tracker and map tile work.

## November 21 pilot review

[Production workflow review](PRODUCTION_WORKFLOW_REVIEW.md#november-21-broker-to-transporter-pilot-review)
records the direct-shipment rule, request and reference gaps, published Tracking
differences, and location, delivery and map verification needed for a pilot.
The shorter homepage paragraph adds where transporters plan to go. Chrome
confirmed the exact paragraph in all three supported languages at 1280px and
390px. Screenshots are in `.local/sponsor-review/planned-journeys-copy`.

## November 20 public launch copy

The homepage leads with the owner's wording, “Work better with transporters to
serve your customers.” Transporters manage their vehicles and drivers. Brokers
and shipping teams use the capacity and planned journeys transporters share to
plan shipments. About, signup, transporter setup, search metadata, and draft Play and
social copy carry the same message. Private Network and Open Market describe
the existing permissioned and public views. Tracking follows agreed work.

Chrome verified the shared headline and supporting line at desktop and 390px
phone widths in English, Amharic and Afaan Oromo. The local Open Market served
the new copy. The signed-out Private Network, all three About roles and both
signup choices were exercised without sending email. The Expo web preview
verified the homepage and business signup at 320px. Screenshots are in
`.local/sponsor-review/owner-narrative`.

Courier car is the only supported courier configuration. Migration 238 removes
motorcycle from server validation and new Featured selection. The local review
database converted six exact synthetic vehicles to Courier cars and verified
their assignments, location and capacity data stayed intact. Local discovery
returned eight public Courier cars and rejected the retired filter with HTTP
400. The rollback-only SQL check covered owner Add/Edit, retired-type denial,
existing permission boundaries and saved Featured rosters.

The preceding homepage copy and About introduction passed desktop and 390px phone
Chrome at `http://127.0.0.1:3101/?view=private` and `/about` in all three languages.
The Expo web preview at `http://localhost:8084/` showed the final English
headline at 320px. Screenshots are under `.local/sponsor-review/network-copy-final`.
The wider browser run hit a local Capacity query timeout under load and had no
Featured account scheduled for the date it ran. The final standalone Open
Market and Courier car HTTP rechecks returned 200. The phone browser applied
the Courier car filter, confirmed the returned type, and reached the sign-in
screen. The web and Expo type checks, focused catalogue and copy checks, and
isolated loopback unit rechecks passed.

The earlier copy review covered Market, About, public provider profiles, Featured,
account entry, provider signup, Track, Support, and policy pages. The draft Play
listing now describes business sharing and per-load tracking links. English,
Amharic, and Afaan Oromo use the shared web and Expo catalogs for the new copy.
Desktop and phone browsers exercised the Market views and all three About
audiences in those languages. Expo web also passed at 320px. Narrow About
choices stack to fit longer labels, and the phone language menu shows the
full Afaan Oromo name. Screenshots are under `.local/sponsor-review/launch-copy-final-layout`.
Phone web checked signup, Track, public provider, Help, Featured, and policy
pages. The Expo preview also checked signup and Track. The focused web and
mobile checks and both type checks passed.

## November 19 local provider map recheck

### Market palette and demo coverage

Web and Expo use the same round vehicle marker with cobalt for Empty and
navy for Partial. On selection, a solid cobalt line identifies a planned route
or area for either status. Preferred coverage uses a dotted slate line.
Approximate location uses a thin blue circle with a light fill. The circle
disappears below an 18px diameter and the location action still opens the
published radius. Only the visible outline accepts map clicks. Vehicle and
driver and Approximate location use distinct truck and locator icons.
Chrome desktop and phone checked the live radius near the vehicle and its
removal at wider zoom, then opened the same published location details from
the side action. The Expo preview checked Vehicle and driver on a real local
profile at 390px and 320px. Focused map, contrast, layout and type checks passed.
Current screenshots begin with `location-radius-`.

The running local Market exposes 88 signals across all 17 vehicle
configurations, with 37 routes whose endpoints are at least 100 km apart,
31 shorter routes, 13 broader service areas and seven local areas. Both
availability statuses have all four coverage types. Eight live API searches
combined vehicle, status, load and coverage and returned the expected trucks.
Desktop and phone also passed the filter Apply, Clear and union/intersection
browser tests, and opened vehicle details from a live courier route and a
live broad service area. Eight recent synthetic listings cover both statuses and all
four coverage types. Four Partial examples report 35%, 55%, 80% and 85%
against their actual fixture assignments. Recency follows the normal 12-hour
window. Narrow searches can have legitimate empty results. The local dataset
does not have public matches for the permission-to-use and vehicle operating
licence filters.

The local database applied 108 planning changes, 22 preferred-plan changes,
five profile descriptions and eight recent synthetic listings. Their saved
observations, location privacy and sharing choices were preserved.
The exact simulator corridors and all 20 authored phases still match.
Screenshots begin with `capacity-brand-` under `.local/sponsor-review`.
The web suite passed 1,682 tests and the mobile suite passed 458.
Both type checks and the changed Expo map's lint check passed. The full Expo
lint still flags the Featured sponsor rotation effect and an unused import in
the coverage preview.

### Provider map follow-up

Chrome at 1440px and 390px opened and closed vehicle details from the live
local provider map. The Expo browser test exercised the same scoped map at
390px and 320px. The local profile API returned two vehicles in both counts,
with zero detail rows in map mode and two in the default response. Controlled
signals verified marker, legend and selection colors separately from the live
data. The full web gate passed 1,681 tests with local loopback sockets available.
All 458 mobile tests and both type checks passed. Mobile test fixtures use the
shared palette and exercise the profile map, public contacts, documents, cover
and reviews. The profile map is the entry point to vehicle and driver details.
The Expo profile sends the expanded state of its documents and About buttons
to assistive technology. The Market browser check verified that an incompatible
vehicle filter clears the previously selected vehicle details.
The Featured card also opened the live profile and its map at 390px and 320px.
The test supplied a browser-only programme because the local day had no
published provider slots. Screenshots are in `artifacts/provider-profile-v4`
and `.local/sponsor-review/double-check-featured-accessibility`.

## November 18 local Featured and provider profiles

Featured has two industrial demo sponsors with original workshop artwork,
public contact actions and eight-second rotation. Admins and staff with the
Featured grant can manage placements. Database permission and rollback checks
passed locally for migration 236. Desktop, phone web and Expo web were exercised
with active placements on an empty programme day.

The public provider profile now opens directly on its scoped fleet map. Public
document summaries, notes and reviews remain available. Visitors open vehicle
and driver details from the map. Fleet and independent demo owners each saved a cover, and a
transactional check verified removal, invalid-input rollback and staff denial.
The sample is [Ethiopian talented sinotruck driver pt 2, by Yodi Yodi](https://www.youtube.com/watch?v=WZMVTHGhlbg).
The image above Play is the video's original YouTube thumbnail. Chrome playback
advanced in the embedded player on the independent driver's page. A fleet owner
saved a share URL through Edit profile and reopened it. Public desktop (1440px),
phone web (390px), and Expo phone preview checks exercised the map and details.
The Admin sponsor edit/cancel/save/reload and the granted staff schedule/disable
and revoked staff denial passed locally. Sponsor saves return the committed ID
and redirect to the lightweight sponsor catalogue. Migration 237
and demo data have only been applied in the local review environment.

## November 18 map-only profiles and Capacity colors

Web and Expo profiles now open vehicle and driver detail from the map. The
account can still be contacted about vehicles with no published marker. The
web profile and mobile map view skip the retired roster's detail reads. Default
fleet API pagination stays available for existing clients.

Empty uses green and a round marker. Partial uses amber and a rounded square.
Slate marks approximate location with a dashed circle. Cyan marks preferred
coverage with a dotted line. Planned coverage uses the availability color.
Selection adds a blue outline and preserves availability. GPS and phone retain
distinct icons and labels on neutral badges. Tracking uses the same slate
location treatment.

Chrome desktop (1440px), phone web (390px) and Expo web (390px) exercised
marker selection, the map key and vehicle and driver details using scoped
synthetic Capacity responses. Location, planned route and preferred coverage
strokes were checked in the selected web map. Live browser runs hit local
Capacity timeouts. After a preview restart, the real profile API returned the
same fleet count in both modes, with detail rows only in the default mode.
Screenshots and logs are under
`.local/sponsor-review/capacity-colors-*` in the review worktree.

## November 18 security corrections

Migration 235 preserves the signed-in account RPC used by the web and Android apps.
The local review database passed the application catalog, Data API guard,
active/inactive/anonymous account, provider display-name and driver verification
checks. The November 18 hosted monitor reported both the exposed definer and
disabled leaked-password protection before these corrections. Hosted verification
and publication are pending.

## Active owner checklist — November17

See the [production workflow review](PRODUCTION_WORKFLOW_REVIEW.md) for all 78 web page entries, 36 Expo screens, role boundaries and outstanding launch checks. Migration 230 implements one registered partner,
chosen at provider start or added later. Its rollback-only SQL check and local
installation passed. Both initiation orders passed phone-web workflows, including
late attachment through completion/review and the broker-first provider's normal
operational controls. The connected provider saved Going to pickup and both broker and guest timelines reflected it. Customer followers use the expiring link and separate code.
The driver-to-guest phone-web check also passed for two saved privacy radii, cooldown and retry. Web quality passed all 1,681 tests and mobile passed all 462 tests. Migration 231 adds broker search and a targeted provider inbox. Local SQL verified driver permission defaults, manager revocation and reassignment. Phone web verified selection through the saved provider update and broker and guest readback.

Migration 232 adds personal registered customer Support, fixes replies for business members and retires anonymous recovery of historical chats. Local workload, waiting, reassignment, role and attachment SQL tests passed. Migration 233 removes the open-chat ceiling. In the local six-chat test two agents shared five requests by workload. The sixth waited while both agents were paused, then assigned when one returned. One returning agent also took all 101 waiting chats in a rollback-only test. Team shows actual open chats and availability. The queued tracking and account-closure race verifier passed all six checks with a registered shipment owner.

The browser run at `9579d676` found a Tracking entry page whose map no longer filled the space above the footer, old tests expecting immediate Private map sign-in or guest email access, and a guest link that survived the issuing owner's loss of access. The local correction restores the locked map layout and returns HTTP 404 for retired Support conversation links. Migration 234 passed the local Tracking SQL regression, including denied access after owner revocation. Desktop and phone browser verification, installed Android testing and production publication remain open.

A desktop Tracking screenshot confirmed the map and footer geometry at 1440px but showed blocked community tiles behind the form. The tracking page’s referrer policy prevented the browser from identifying the app to the tile service. The local tile layer now sends only the origin. The page continues suppressing the private tracking URL. The focused desktop browser test intercepted the tile requests for a synthetic private link, verified the site origin as their only referrer, and confirmed the page retained no-referrer metadata. The six tile configuration tests passed. Separate Chrome views at 1280×800 and 390×844 returned HTTP 200 tile images and displayed the geographic basemap, entry form and footer.

The rerun at `aa6121c` passed validation, Mobile internal-build boundaries, Operations proof, the container build, the three Featured checks and four browser groups. The other four browser groups reported two distinct failures. The Play reviewer case needed to open shipment progress to see its cargo. The Tracking submit button extended outside its card at 320×568 and 844×390. After the responsive fix, measurements at both sizes put the full action inside the card, the map above the footer and the attribution inside the map.

The internal standalone Android 1.2.0/code 10 APK now includes ARM64 and x86_64. Both native libraries, signature, alignment and permissions passed. The 95,295,409-byte artifact has SHA256 `0e0fa204c5b2446f997f3c7063802f1902543fbccb9f69c9980fe101be8fdd5f`. The build used the disposable internal key. Installed journeys and Play signing have their own checks.

Worktree: `.local/gps-phone-courier`, branch `feat/gps-phone-courier`, from the
independently checked current remote main `906a51f1`. Preserve the existing dirty
checkouts and completed simulator hosting setup. Runtime acceptance remains
failed and visible below. This checklist includes the
owner's location, vehicle, loading, complete-feature, mobile-parity and Play
readiness requests. Check an item only after its relevant evidence passes.

1. [x] Establish current source, installed contracts and existing assets.
   Migration221 already refuses new Manual writes. Courier car is already a
   supported shared web/native/filter configuration; its real image exists.
   The bounded hosted demo audit found12 correctly configured Live cars and an
   actual Courier car public query returned200 with a matching result. Avoid a
   fictitious restoration or gratuitous data rewrite.
2. [ ] Finish GPS/Phone-only product behavior across web, Expo, API, filters and
   current database projections. Suppress retired Manual current points, retain
   historical rows/revisions, and preserve existing driver-choice permissions.
3. [ ] Verify Courier car selection/image/discovery on both clients and type
   coverage in actual demo results. All17 types exist in fresh local fixtures;
   a separately bounded hosted subset lacks motorcycle. Prepare only any
   justified exact synthetic-data change; preserve simulator bindings/plans.
4. [ ] Audit and repair loading states across web and mobile. Keep the map/page
   footprint and footer position stable, with accessible placeholders and real
   loading, empty, failure/retry and permission-denied states. Preserve the
   existing automatic loading and complete discovery behavior.
5. [ ] Replace email-based guest Tracking with per-shipment/session expiring
   unique URLs and generated tracking codes. Account shippers retain their
   authorized shipment list; brokers share links manually. Retire anonymous
   email lookup rather than leaving it as an alternate access path. Link/code
   access requires BOTH link and code (owner confirmed). Brokers may create
   Pending provider sessions or share existing authorized shipments. Migration229
   and web/native paths are implemented and in local workflow qualification. Preserve provider/source
   consent, current role scope, grant expiry/revocation and proof-file privacy.
6. [ ] Build and execute the feature/role and web-to-mobile parity checklist:
   Owner addition: a signed-out visitor choosing the private map stays on that
   selected tab with a centered Sign in/Sign up invitation in the map area;
   authentication opens only after an explicit button click. Keep private data
   unfetched. The web entry passed maintained desktop/phone browser checks and
   agent-led desktop/phone review at3101: the invitation stays centered over a
   record-free map, the footer stays below it, and only the selected account
   button opens authentication. Actual desktop Sign up and phone Sign in
   destinations were verified. Expo390x844 actual review found plain links;
   these were corrected to50px primary/secondary actions, rebuilt and reviewed.
   Actual Sign up and Sign in destinations pass there too. Native OS/device
   qualification remains separate from the Expo browser preview.
   The maintained Expo390/320 case passes in13.9s, including the unchanged map
   height, selected tab, empty marker set, zero private-data requests,44px minimum
   actions and browser-history return. This private-entry task is complete locally.
   public discovery/profiles/Featured; identity/account security; provider/driver
   Fleet, GPS/Phone, Capacity, routes/areas, sharing and network; customer
   business access; Tracking/recipients/events/private proof; documents,
   notifications and Support. Admin/platform staff management remains web-only.
   Fix demonstrated failures together, rather than asserting that rendering or
   a unit-test total proves all workflows.
7. [ ] Complete focused permission/state/SQL tests, actual desktop/phone/Expo
   task reviews, full root quality and maintained E2E gates, and mobile types,
   lint, tests, strict translations and Android export. Verify the simulator's
   first natural06–08UTC run and subsequent idle/stop behavior from actual
   hosted records; the first window has now elapsed and actual aggregates show ZERO accepted GPS/Phone/Capacity activity despite enabled controls. This runtime failure is being diagnosed from provider scheduling/logs, not treated as success. Do not replay its completed
   migrations/setup/settings/controllers or manufacture clock/ingestion proof.
8. [ ] Prepare the exact Android/Play release candidate and readiness evidence:
   current source/version/package/signing provenance, native permissions and
   device workflows, store declarations/assets and release requirements.
   Record actual device/external-provider checks separately from Expo web.
   Publishing, hosted writes and signing retain their exact owner authority.

Current evidence:228+229 initially passed29 SQL files and are installed locally;
the connected Tracking response then exposed a missing saved `updated_at` field.
The exact projection correction passed an observed RED→GREEN wire check, session
core, source privacy and proof-access checks, with unchanged permissions, other
functions, retained rows and migration ledger. The repaired broker-to-provider
desktop browser journey passed in26.9s: pending creation, separate link/code,
provider consent/assignment, guest refresh/reload, no guest proof/owner actions,
and exact owned-fixture cleanup. Original failed logs remain visible. A separate
slow preview returned200 in9.187s; its test now awaits the exact response before
checking the saved screen, rather than racing a5s visibility assertion.
Current root access/port checks pass19 cases; actual label repair passes6 cases.
The preceding full local quality passed1,656 tests with zero failures/skips (tests87.956s),
TypeScript,45 specifications,798 source files and the pinned workflow check.
ShellCheck is still absent locally; no new local shell-analysis claim is made.
Log SHA256 `fc310ab69cc40b7a31c9543afc70b88df905620338a01180d9c1878272dd6870`.
The original1,655-test run's21 obsolete fixture/assertion failures remain retained
at log SHA256 `33f0d2e4dbb8229af00b7752f102df3c6e4e570fff4dc27139c5fe244aeeb5a0`;
all were diagnosed and passed focused repairs before this replay. Browser skip
counts/conditions remain unchanged; only four reviewed titles were updated.
The broker-to-provider phone workflow also passes32.0s with persisted state and
exact cleanup. Native OS behavior, complete feature-matrix tasks and release
qualification remain open; these local checks do not imply publication.
The subsequent boundary review found two retained ownership gaps. Migration229
now uses the captured account ID for business owner elevation and historical
session binding. Only valid historical controls with an actual captured owner ID
can enter the account list; unknown history remains unbound. Actual RED→GREEN
SQL, seven focused route/source checks and independent review pass. Shared local
overlays admitted zero historical rows and preserved all permissions and the
ledger. The initial migration lock now has a measured5.006s lock timeout.
Completion now directs registered owners through the fixed Tracking account
entry and schedules the existing bounded delivery after committed approval.
Its53 focused checks pass. Desktop completion/proof-backed approval/inbox/review,
route/terminal privacy, link revocation and proof-modal revocation pass; the
latest phone/Expo cases and updated full quality/build are being completed.
The original revocation assertion failed because a bare status text shared its
element with a recovery button; both were present. Its corrected semantic status
and reachable recovery checks pass. A later connection reset coincided with the
local Next process being replaced; no product or resource cause is inferred.
Proof loading returned200 in5.297s and now awaits the exact response before its
image assertion. All original failed logs remain retained.

Android production JavaScript export passed in97.993s with stable inputs:
Hermes98,31 assets and source maps. This is not an APK/AAB or native-device proof.
The fresh dependency qualification remains FAILED:39 audit findings, including
one new high-severity `picomatch` advisory, GHSA-fc5q-39xc-vjpf. No patched version
is published; no package, lockfile, policy or exception was changed. Zero modules
from that tooling package appear in the actual Android map. That is a scoped
observation, not a waiver or Play/release approval. Private export evidence:
`.local/android-export-20261117-4d26dddf/qualification.private.json`.

The shared local catalog security check passes. One isolated dump clone lost
extension-member RLS/ACL; its separate failure and documented owner-bootstrap
repair are retained. No hosted mutation is implied.228 originally passed7 suites with
history/ACL/owner preservation;160 focused source/UI checks passed. Loading8
desktop/phone E2E passed in2.2minutes (delay/503/retry/empty/recovery, map identity
and footer geometry retained). Actual agent-led browser/Expo task review remains
separate. The superseded3100 process is stopped; candidate review runs at
http://127.0.0.1:3101 against local55321 with a1536MB Node heap. Step5 follows
ADR-089. The feature/mobile matrix is in MOBILE_IMPLEMENTATION.md.
Heavy tests and browser work stay serial
on this Mac. The existing pinned workflow tool and same-lockfile APFS dependency
clone are reused. No production mutation or new publication is part of these
local edits. New source-specific release evidence must qualify the result.

## Historical hosting request — November15–16 (CST)

Current next step: qualify the known-error regression correction in
[PR40](https://github.com/falmata-tech/loadgistic/pull/40), then resume the
remaining rollout. CI43949429970 on67e8 isolated the desktop failure to the test's
aggregate visible-text snapshot at VIEWPORT_TICK: alert true, loading false,
Review visible, zero invalid requests, both action labels present and textEqual
false. Artifact14269237267 SHA256
`4a9456c8d9b010de522cce3f9e4423297b0503408fba64787d07301934240913`
retains typed observations only. The actual text difference was not retained;
layout whitespace is an inference, not an established cause. The regression now
requires the known visible error message and error class, with separately
visible/enabled Review filters. Zero-invalid-request, explicit correction,
automatic refresh and repeated-key HTTP400 checks remain unchanged. Both
desktop and phone corrected cases passed locally in20.0s without retries.
The six parser/privacy tests passed in257ms, including the new boolean-only
error-presence observation. Full local quality on this correction passed1,598
tests, zero failures/skips, plus TypeScript/spec/source/workflow checks in89.129s
overall (74.479s tests). Log SHA256
`b5b8d68b8a8949054abd76bef94f80d8d1232746a096f16be7a81fa4edf68ae0`.
Production component bytes are unchanged.

That run's attempt1 stopped at the public PGDG signing-key curl with TLS EOF,
exit55; a diagnosed failed-jobs-only retry cleared validation. Attempt2's shard4
then stopped before tests on local DATABASE55322 port conflict; its process
owner is unconfirmed and no recovery/fix is inferred. The failed runs are
retained. Earlier2eb CI43931141327 attempts1–2 failed grouped mobile assertions
without individual diagnostics; their retry is consumed and no waiver applied.

CI uses the maintained development Turbopack server, not a production build.
The local Webpack fallback differed because its dependency symlink pointed
outside the worktree. An APFS copy-on-write clone of the same locked installed
dependencies took6.107s, with zero downloads or version changes. The maintained
Turbopack runner on loopback3101/local55321 then passed the exact mobile case in
15.2s, with alert true, no loading, unchanged normalized text, recovery visible
and zero invalid requests. This does not establish the remote failure's cause.
The related file then passed all six desktop/phone cases on the same Turbopack
runner in1.2 minutes, one worker and no retries. The six focused parser/privacy
tests passed in280ms. The verified owned temporary3101 runner was stopped;
the reviewed3100 development server remains available. No database reset,
broad fixture rewrite or production mutation was needed for this diagnosis.
The owned3100 process now uses the standard Turbopack command against local55321:
Ready3.7s, health200/ok and invalid-filter error/Review rendered. Six local
containers used786.37MiB with sampled CPU0.29%, within4096MiB combined caps;
process RSS/CPU were sandbox-blocked and are not inferred. Resource receipt
SHA256 `f370fa5480fda38c9d69d3b88c7cacc901311d99208079136029b33937fe192a`.
The diagnostic source's full local quality subsequently passed:1,598 tests,
zero failures/skips, TypeScript/spec/source/workflow checks,100.700s overall
(84.098s tests). The first sandboxed run's11 EPERM socket failures and one
socket skip are retained; all13 affected file/loopback cases passed focused
execution, followed by this complete passing run with required loopback enabled.
Log SHA256 `13913e44a845c0f647c50e73e4c37273684d3a863e1b6b854e33a74f498254b5`.
Local ShellCheck remains unavailable; required CI still covers shell analysis.
The owner's requested VS Code integrated browser replaced shared Chrome for
actual desktop and iPhone12Pro390×844 review: invalid reapply, phone Cancel,
explicit Mini Box Truck correction, matching map results and reload all passed.
Native screenshots are retained in the conversation; private review receipt
SHA256 `1872c95aa55d21ea18189be88fb2a050a51f5b96f6642c8081f25e29708802df`
records observed steps and the physical-phone/unchanged-Expo limits. Full local
quality passed: 1,594 tests, zero failures/skips, 192.368 seconds, plus TypeScript,
specification, source and workflow checks on Node22 with two test workers.
Local ShellCheck was not installed; shell analysis is not newly claimed locally
and remains part of the required fresh CI.
Local request-effect tests pass 30/30. Related browser coverage is
qualified by the four original passes, the diagnosed two-case desktop replay
(2/2 in 18.0 seconds), and the final phone regression (1/1 in 10.1 seconds);
the earlier failures remain recorded below. Earlier Chrome focus contention
and VS Code control timeouts remain recorded; neither was treated as a passing
review. Production remains old520
held/published, schema220, all simulator controls off, with139 planning fixes
saved and18 disabled configuration fields installed. No new candidate is
merged or deployed yet. PR40 remains draft; its new web source is distinct from
the completed c3-bound staging operations.

Current November 16 CST checkpoint: the owner-authorized exact synthetic readiness
repair is applied on project `tpwyyzoqijjmbvsmmvcm` using reviewed forward-v2 SQL
SHA256 `d2544e5e425c93c4b56ac78e0a145a5378c1ce0ce58a173a88b4de65ac061681`.
Normal commands added three current-policy acceptances, two verification
requests, two explicitly fictional demo ownership facts and nine audit rows.
Existing protected rows, Auth/profiles, roles and normal permission checks remain
unchanged. Actual repair receipt SHA256:
`b645480e7c87dc4d211fe5fe8bfb848fe24288548f95c67d7fb70ed6da5a9957`.

Root's actual Chrome upload/download verified both private 944-byte fictional
PDFs against their manifest digests; unauthenticated public reads were denied,
with no overwrite, bucket/permission change or credential-value logging. Storage
proof SHA256 `f2c8bfca437512bb308d8961adb868bb01e6f0bed459499ec2c283359326d75d`.
The independent database-clock readback at `2026-11-16 11:33:33.995828 UTC`
confirms three policy actors ready, two current exact facts, both fleets able
to publish, ledger220, stopped Capacity/motion controls and zero running targets.
Readback-v2 SHA256:
`29d4f902d72244c1767f6b920e88643ff7b5d523c2e93b7284f84b0f35633723`.
Evidence is under `.local/release-c3f900c-demo-readiness/`; the readback does not
refresh the backup timestamp.

The fresh native restore and complete V15 local repair → 139 planning → 221–227
→ B rehearsal passed; receipt SHA256
`e4e13881aad70c67e1542a5d480d6de2aa96e360ebeeaea6302632e7c14420cf`.
Original source admission preceded repair; repaired-state qualification uses its
own explicit baseline. Unchanged c3 CI and V11 A+C qualification are reused,
and the earlier unprepared-source failures remain retained. Hosted139 planning
now completed COMMIT using the frozen forward SQL; independent readback is
`ALL_PROPOSED_CONFIRM_RECEIPT`: 0 baseline / 139 proposed / 0 drift, with the
143 vehicle-context, 31 protected-row, 84 canonical-place and 2 consumer guards
unchanged. Qualified receipt SHA256:
`667288754ceebab23aa40a5a8e58611e41573773f6d161f72bd0b6943b844077`;
confirmed target fingerprint:
`a21f26aa1c467bce1cefa8cb694c5c4e5bbb570840deba6a7ccb43c690a0ba91`.
Do not replay the forward on the proposed state. Migrations221–227, main
CI, candidate qualification/publication, activation and natural-cron/runtime
verification remain pending. The owner then
explicitly replied “Allow these two warnings for this release only”: intentional
caller-own-account `current_user_projection` SECURITY DEFINER access and disabled
leaked-password protection. Keep both visible and the strict advisor check
failed; no additional/different WARN, ERROR or other failed gate is allowed.
This scoped disposition does not change any threshold or waive backup, security,
catalogue, runtime or CI requirements. All 16 same-source c3 CI jobs are freshly
confirmed passing; unchanged qualification is reused.
The advisor observation at `2026-11-16T14:25:49.859Z` confirms zero ERROR,
exactly the allowed two WARN findings (one each) and 110 service-only INFO
findings. Current disposition receipt SHA256:
`b17e1d4e17980b49a9f3ebdfe9d6978c78c7c17339cc73c02695273854f74851`.
Owner reply time is unknown and was not invented from receipt recording time;
backup and operation freshness are not extended.

Automatic approval review rejected the attempted 18-field Netlify configuration
installation before process launch because exact production configuration and
current owner-admin execution authority was not explicit enough under the
repository rule. Zero configuration fields changed; no merge, deployment or
activation occurred. The owner subsequently replied “Authorize this exact
one-time staged release” to review packet SHA256
`7caecb6b6cf20b7d6ac87c76ecd66249342ede703d19d8560d9977faa9793b9e`
under `.local/release-c3f900c-demo-readiness/`; actual reply reference:
`request_user_input_async/call_e787ba7570924cba9ee5b02e3bd902b9/0`.
Actual reply time is unknown. This authorizes only that exact staged scope and
preserves every current-state, artifact, security, CI, runtime and rollback gate;
it does not establish execution or deployment. The two existing warnings remain
allowed for this release; that disposition is not being requested again.

The subsequent authorized install succeeded: 18/18 exact disabled
Production/Functions fields, 92 provider requests, 17,239 ms. Receipt SHA256
`17bc4626388b24afd2940f6b6a10f707979b4b9b83a8c8126c1089b8e505529f`
records staged configuration only, no deployment or database change. PR39 is
merged as `6ee0109cab52ff852a41b043d95bbfb4b3720099`; its tree is exactly the
reviewed c3 tree `994a573167bd9d6e137a0265255d0325abe15b91`. Main
CI43892022196 attempt1 failed: 13 jobs passed, one independent browser case
failed, and the dependent `e2e`/`release-ready` gates failed. Production-source
workflow43896533348 was skipped; no automatic promotion occurred.
The actual Chrome publication hold remains on old deployment
`6af6ac945eb1cff1d55e577c` / source `520328bd61c70a7d278fd183c6a25ffde248ab7a`.
Production schema cutover waits for the immutable Production candidate's
source, final ZIP, scanner and runtime qualification. No publication or
simulator activation is claimed.

The independent failure is desktop `capacity-multiple-options.spec.ts:81`:
after reapplying an invalid filter, `capacity-feed-state` must retain
`role="alert"`. All seven other browser shards passed. The exact local case
reproduced the failure: 14 polls over the five-second assertion found the
loading overlay with no role. Actual Chrome then showed the invalid-query
alert returning after reapply but disappearing again on automatic refresh
(15 seconds). This is observed product behavior, not a timeout-only CI flake;
its exact cause and repair qualification are still pending. The typed CI
artifact retained no actual role, DOM or case duration; the local evidence
supplies those separate observations. See NR-37.

A bounded fix is prepared from the merge commit in a separate worktree: keep
the initial invalid-query denial through viewport loads and automatic refresh,
then resume normal fetching only after valid correction. The existing negative
workflow now checks those boundaries and successful correction/refresh.
The existing 30 focused request-effect tests passed in 4.048 seconds on pinned
Node22.16.0 with zero skips. The strengthened desktop negative then passed in
29.6 seconds without retries after its new text assertion was corrected to use
`useInnerText: true`; no product behavior was changed for that assertion.
The related six-case file completed with four passes and two failures. An unchanged
valid desktop case missed its five-second URL assertion while the local server
completed the matching request in 5,517 ms: observed cold development SSR delay,
not evidence of a changed valid-query path. The new desktop polling assertion
also timed out after a successful 1,462 ms correction; its waiter could miss an
in-flight initial request. The file reported 1.4 hours across an observed
15:43→17:15 UTC wall-clock gap; the gap's cause is unconfirmed. The test now
settles the initial corrected response before requiring a distinct periodic
response, and cleanup preserves the original failure. A two-case-only desktop
replay passed in18.0 seconds; the final phone regression passed in10.1 seconds.
No assertion, denial or timeout was weakened; there was no full-file replay.
The verified local server is `http://127.0.0.1:3100` against local55321 services,
on Node22 with supported Webpack development mode after Turbopack rejected the
dependency symlink; no 1.5 GB dependency copy or extra product/platform change.
The owner made Chrome available, but competing automation switched focus again
during a click. Root stopped; a CargoChatter draft checkbox may have changed and
no request was submitted. Exclusive Chrome access was requested again. Actual
desktop/phone review, full gates and deployment remain unproved.

The exact c3 approval and its completed operations remain recorded; they do not
by themselves qualify different repair
source. Bind the repaired immutable source to applicable authority and required
local/visual/CI/package/runtime gates before resuming rollout. Latest confirmed
production state remains: saved139 planning, the 18 disabled configuration
fields, old520 held/published, schema220, and simulator controls OFF. The two
release-only WARN allowances stay visible; they do not waive this failed gate.

### Earlier checkpoints retained (historical)

Earlier November 15 CST checkpoint (historical): c3f900c PR CI43766471670 passes all
16 jobs, including 538 browser passes and 70 reviewed skips. Reuse this unchanged
source evidence. The preserved encrypted capture and native
isolated restore pass. V11 A+C planning/schema rehearsal passed in 138,609 ms;
GPS B startup failed with 472 stderr bytes and an unknown SQLSTATE. That is not
a completed GPS journey or an established product defect. The V12 diagnostic
is review-only and unexecuted. Production remains unchanged; release gates and
owner-only production authority remain in force.

Next action recorded then: diagnose the fixed B startup operation before another long replay. Reuse
an available identity-verified isolated database and unchanged passing receipts;
otherwise prepare a small reproducible fixture. Prove one GPS report through
saved database state, the actual map and stop, then Phone privacy and Capacity,
before the cohort. See [the delivery loop](AGENT_LESSONS.md#practical-delivery-loop-for-this-project)
and existing NR-61/76; this is working guidance, not new automated enforcement.

November 16 CST: LOCAL combined B v2 passed in 93,748 ms with a real 90,680 ms
Capacity wait: seven normal source choices and seven reports, six GPS positions,
obscured Phone, three Capacity first phases and replay/foreign/wrong-transport/
Tracking/stop denials; protected consent/notification hashes match. Generic GPS
(18.285 s) and Phone (7.218 s) passed. Protected receipt SHA256:
`aecc78582a0775969be37f158221f0f6d5f54bfd4b18cd0b6b7522d25a7327be`.
LOCAL baseline: 225 history entries/head 226, with a hash-verified transactional 227
function overlay and no ledger writes; PostGIS public differs from archive extensions.
V11 A+C/native restore and c3 CI are reused; archive B and hosted activation remain unproved.
V12 native restore and positive C passed. Source B passed seven reports, six GPS
positions, Phone privacy and 12 denials, then Capacity failed `POLICY_REQUIRED`.
A three-second focused repeat on the same initialized container matched the
stderr hash and identified normal `require_content_policy` → publish → Capacity
executor calls. No PostGIS cause is established. The original source-B FAIL is
retained; local fixtures already had consent. Synthetic readiness is under audit,
with no hosted consent backfill, guard bypass, later B success or hosted write.
Local modeled policy preparation then reached `PROVIDER_VERIFICATION_REQUIRED`.
Read-only readiness: one independent target has 1 Live/`allowsDiscovery=true`;
two fleets have 9 and 8 Live/`allowsDiscovery=false`, with no qualifying current
ownership or financed licence facts. All three lack policy acceptance; no fake reviews/backfill.
Before/after catalog and table hashes match, excluding only sequence `lastValue`/
`isCalled`; sequence definitions, owners and ACLs remained compared. B FAIL stands.
The exact ID/nonce-owned diagnostic container was removed and absence verified
before expiry; six normal Loadgistic services remain. Production is unchanged.

Earlier November 15 checkpoint (historical): local3100 and the six capped essential services remain
available; the last container snapshot is736MiB combined. Mixed planning,
matching/privacy and actual desktop/phone/Expo reviews pass. Complete local
`npm run quality` at e169fef exits0:1,594 tests pass, zero failures/skips,
63.714s unit duration, followed by TypeScript. The focused PG15/Supabase run
[43765684621](https://github.com/falmata-tech/loadgistic/actions/runs/43765684621)
at that exact source passes security, all Capacity/Manual suites, pilot bindings,
four races/four blocker waits and baseline restoration. Clone removal and
Supabase cleanup pass. Primary verification is explicitly not performed.
The final PR source still needs its full browser/build/release matrix; PR39
remains draft and production remains unchanged. The follow-ups and this
evidence checkpoint are being prepared for its next source push.

The owner approved the limited hosted planning audit. Its private review packet
proposes120 Capacity/19 assigned Preferred plans, preserving seven newer
publications, seven prior rows, ten unassigned plans,13 reserved vehicles and11
catalog evidence rows. Fourteen hosted canonical-coordinate differences are
resolved; two invalid Area proposals are excluded. Two signature/MD5-only reads
match the locally installed consumers exactly and qualify latest selection
without returning hosted function bodies. The broader body read remains rejected.
No hosted data/configuration write occurred. Private review-only forward,
inverse and read-only verification SQL are being prepared offline; they are
unexecuted and unrehearsed. The84-reference canonical guard uses the documented
1e-6-degree tolerance, not exact-byte coordinate capture. Operation-specific
backup, isolated restore, rehearsal and owner execution remain separate gates.
Netlify previewf67 builds/archives pass; its runtime remains unqualified because
the scoped preview handler reports SUPABASE_NOT_CONFIGURED.

### Qualification history and retained failures

Pushed draftPR39 candidatef67db02. Exact CI43754634231 passes the combined
pilot rollback-only SQL (step41) but its new owner-race runner fails in about
0.2s before any race, acceptance, denial or blocker wait. The console receipt
does not retain the private failure stage/code, so no PG15 SQL/restore cause
is established. Clone removal and Supabase stop both pass. Mobile boundaries
and Operations proof43754634230 pass; downstream browser/container/Featured
qualification is skipped/blocked, not green. Diagnose the preflight and retain
typed failure evidence before another complete CI.
The diagnostic-only repair now emits strictly allowlisted stage/code/category
for each preflight boundary, with no raw message, path, account ID or SQL.
Fake-Docker CLI checks prove failure precedes backup/setup/drop. All27 focused
checks pass in11.616s; specs/source/workflow pass (124 scripts,13.454s). Guards,
restore sequencing and time limits are unchanged. Its focused disposable CI
lane is next; this is diagnostic preparation, not a repair of an established
PG15 cause or a green replacement for the failed run.
Diagnostic commit120cb7d was pushed only to the focused simulator branch.
Operations43755913195 stops earlier in `demo-world-atomic-handover`: the held
Manual-lane assertion gets DEMO_HANDOVER_CAPACITY_REFUSED because cap-public-103
now legitimately imports as PARTIAL/Route after removal of size-based forced
Empty status. Migration187's retained Empty baseline guard runs before223's
hold. Pilot steps27/28 are skipped; the original preflight cause is still
unknown. Both cleanup steps pass. Repair the rollback-only fixture's explicit
Empty baseline for the hold test, preserving separate Partial refusal and
unchanged-state evidence; do not restore a category rule or weaken validators.
The repair is confined to the two rollback-only handover suites and their
fixture contract tests. It proves the actual Partial refusal first, then stages
only two exact historical Empty/100% rows for the separate held-lane/replay
checks. Audit and Featured-day facts join the denial snapshot. All26 focused
checks pass in884.8ms and source/diff checks pass. Read-only inspection of the
owned PG17 clone confirms installed guard order and ACLs, controls off and no
handover jobs/receipts, but its retained historical B record is still Empty.
No clone is created or altered and no SQL replay is claimed against that stale
fixture; the next fresh focused CI must exercise the actual repaired SQL.
Fresh d9b1db2 Operations43757362926 passes the repaired Manual suite21 and
pilot rollback-only SQL27. Owner-race28 now identifies the actual pre-race
failure: PREFLIGHT_RESTORE_ROLE / PILOT_RACE_PROCESS_FAILED /
authentication-failed. The strict client/server major check already passes;
no transport/version repair is indicated. The in-container supabase_admin
process lacks its local password. Both cleanup steps pass. Prepare the same
checked local credential for every admin query/dump/restore without exposing it
or changing roles; preserve all target, version, backup and timeout guards.
The same-role repair now wraps every connected admin query/dump/restore in
one validated in-container command. Its existing POSTGRES_PASSWORD becomes
PGPASSWORD only there; no password reaches host memory, argv or logs. Missing
credentials refuse before a client starts. All31 focused checks pass in6.209s,
including real-shell fake-client quoting/negative checks; independent review and
spec/source/workflow checks pass (124 scripts,11.906s). One authorized read-only
PG17 query confirms exact clone/current role through the actual wrapper, with
no data write. It does not prove the pending PG15 authentication/race/restore.
The old unmeasured primaryUnchanged claim is replaced with an explicit
primaryVerification:not-performed; exact clone arguments remain tested.
Focused ea43c73 run43758528135 passes Manual/pilot SQL and admin authentication,
then refuses BACKUP_ARCHIVE_VALIDATE / PILOT_RACE_GRAPHQL_ACL_REQUIRED before
fixture writes or races. The exact-match ACL entry count is not1; that diagnostic
alone does not establish zero versus unknown/duplicate shape. Both cleanup
steps pass. An independent empty PG15.8 probe using a cached official image,
network disabled, capped resources and fresh temporary data completes in8.847s
and is removed. It confirms extension enrollment records current initial ACLs
and a second dump can omit an unchanged ACL. It also proves a counterexample:
matching current/initial ACLs alone does not ensure fresh CREATE permissions.
The pending narrow repair must pin owner/current/initial metadata, refuse any
unknown/duplicate shape, prove same-role/schema recreation on the disposable
clone before fixture commits, and verify ACL/owner before enrollment plus final
body/ACL/membership equality. Keep primary capture read-only. The generic
plpgsql dummy probe is not full Supabase restoration qualification.
The completed helper keeps primary capture read-only, requires exact owner and
initial-ACL facts for the zero-entry shape, and runs a harmless same-schema/role
creation proof only on the verified disposable clone before fixture commits.
It checks recreated owner/body/zero-mode ACL before enrollment and full equality
afterward. All41 focused checks pass; an actual cached PG15.8/pg_graphql probe
passes one-entry restore, zero-entry redump/proof/restore, default-drift and
wrong-database refusals with zero leftover probe functions/fixture commits.
Receipt `pg15-helper-integration-20261115-a/receipt.private.json` SHA256
2f3c84dff7e9d9f4d07f6537f00d79c17c097f23474663240526d43d11885d00 binds
helper SHAe1a7ac31730010a18928983f3654513d99c0d3214ef25f0f9629d29fb9011827.
The owned container/fresh data are removed. Proof-attempt status distinguishes
an attempted refusal from a probe never run. Fresh focused e169fef run43765684621
then passes the actual Supabase scenario: step21 Capacity/catalog/Manual/owner
suites, step27 rollback-only pilot bindings and step28 four races/four actual
waits, one accepted provision/report each and two denied provision/report each.
The zero-entry archive creation proof matches and baselineRestored is true;
primaryVerification remains not-performed. Both cleanup steps pass. This clears
the focused PG15 blocker; the full final PR matrix remains a separate gate.

Netlify builds the exactf67 preview6afa0cf4576519d1f022ab30 successfully in99s.
Its installed postBuild guard checks all11 final function ZIPs: root layout and
nodeBundlerNone true, privateEntries0; one edge function is also deployed.
Actual Chrome public entry shows server exception digest2221522590. The scoped
preview Next handler log identifies SUPABASE_NOT_CONFIGURED. Packaging passes;
preview runtime is unqualified. Production-only credentials were not copied or
configuration changed. The deploy list still shows production520328b at
6af6ac945eb1cff1d55e577c. No production publication or simulator activation.
Three completed task-created review tabs were then closed, including the two
local pages Chrome labelled1.8GB/2.8GB; unrelated tabs/apps remain open. The
kept local3100 server returns200/ok with the expected local Supabase adapters
in836ms after cleanup. This is observed cleanup/health, not an OS-memory delta
or a resolved explanation for earlier latency.

Local gate components now pass:45 specs/42 features,774 source files,124
workflow scripts, all1,572 unit/contract cases (zero skips,303.865s), TypeScript,
nine focused keyboard cases and two desktop/phone keyboard E2E cases without
retries (97.567s). The complete quality attempt passed its checks/tests but
exited2 on two new component typing errors; the correction follows existing
React-shim conventions. A saved transpiled-runtime AST comparison is identical
before/after, TypeScript then exits0 and the nine keyboard cases pass in4.704s.
Reuse unchanged runtime/E2E evidence; exact-source CI must still run its complete
quality command, PG15 database scenario, build and browser matrix before this
candidate is release-qualified. No hosted write or activation is included.

The first full local gate found17 failures (1,550/1,567 tests passed, zero skips,
335.802s; specs/source/workflow passed with124 scripts). Do not treat the earlier
focused pass count as full qualification. Failures group into obsolete small/
observed-location proximity assertions, real Area centers used as boundary
vertices, six rewritten Capacity rows serving as exact simulator catalog
evidence, and stale public fleet route copy. Source repair preserves all11
catalog evidence rows/20 phases, uses actual enclosing settlement rings with
honest radius and Route fallback, retains canonical observed locations, and
derives seven public fleet descriptions from their saved Preferred plan while
preserving the exact profile scenario page/Preferred baseline. All33 focused
repair cases pass in8.245s, including Area, market/fixture/copy and complete
catalog/planner checks. A fresh LOCAL-only correction then rehearsed24 Capacity,
five Preferred and seven page updates with four actual denials and exact clone
rollback. The namespace guard was corrected to the shared trusted pilot marker
before application; the clone test temporarily counted one actual marker,
denied it and restored zero. SQL7c0392963d39b2df7326448788ca37aa6f16a85fa880b22943c494207dfd3a72
was applied once with a durable intent. Independent readback confirms all36
rows, unchanged availability/unrelated facts and untouched other rows, catalog11,
current drivers,85 positions, one receipt and both controls off. Receipt
`planning-repair-apply-v3-1794769211428-receipt.private.json` remains private;
the exact inverse is prepared, not applied. The actual browser/Expo review is
complete; final matching and local gate components pass, with CI pending. During the
review, Gateway401 returned31.5ms and the database had no observed lock wait.
Those facts did not identify the intermittent local API delay's cause.
One controlled owned Next restart then preserved cache/env/data, stopped the
optional Expo preview and recovered the expected local adapter. Startup took
10.5s; API compilation15.6s and root26.5s. The one correct-capacity API check
returns200/one exact record in2.840s. This is unconfirmed dev-request/HMR-state
recovery, not a proven SQL/cancellation repair. Actual Pixel9 review now shows
the corrected Adama Area's Wenji/Welenchiti/Mojo boundary and preserved age.
A native Profile click opened the external call-app prompt; it was cancelled
before FaceTime opened. Actual keyboard focus/activation then opened Profile.
Desktop and Pixel9 Chrome review at3100 verified the selected HyundaiH-1's
saved Area, enclosing polygon, all three boundary labels, age and Vehicle
details, followed the actual Profile link, checked its corrected headline and
About text at both widths, and returned to the saved map selection. Earlier
unchanged long-van, keyboard/canonical-filter and anonymous private-data checks
remain separately recorded; these observations do not claim native-device QA.
The single-worker Expo web preview at8084 verified the same saved Area and
Vehicle details on Pixel9, the corrected Profile description, reload and return
to the selected map record. Its first profile request took15.158s during an
11.2s endpoint compile and showed the visible timeout. An AX click did not send
a request; focusing Try again with Tab and pressing Return did, recovering in
8.086s. Reload then completed in16.197s without another retry. Existing four
development warnings remain. The owned Expo listener was verified and stopped
after review; Next3100 remains running. The subsequent bounded API replay passed
three cases before a15s request timeout. A bounded capture observed one active
PostgREST query, no blockers or lock waits; it did not establish the cause.
With Expo stopped and the database idle, one controlled complete replay passes
all20 cases in57.754s: five real saved-plan matches and15 reverse/conflicting
AND/status/private/anonymous denials. Receipt
`planning-api-final-v3-1794771186245-receipt.private.json` binds the final saved
snapshot and applied repair. The partial failure receipt remains separate;
neither timeout nor assertion was relaxed, and no SQL repair is claimed.
Final saved-snapshot counts for configurations named Mini, van, Pickup or Light
are112 vehicles:87 Routes/25 Areas,30 routes under40km and27 over100km. Preferred
plans are21 Routes/nine Areas. These exact installed-snapshot counts supersede
the earlier source-derived113/88/31 counts below; distances are point-path sums,
not measured road mileage. All saved statuses remain unchanged by the final
planning/copy-only correction.
No hosted correction is applied. Automatic approval review rejected per-record
hosted planning/mapping access and a manifest-joined aggregate; the separate
hosted audit is restricted to cohort-level aggregate queries without that
manifest. Exact hosted correction preparation is blocked by that access scope.

The follow-up to28acf38 contains the independently reviewed ownership, planning
and keyboard repairs below. At this recorded pre-push checkpoint, bbcc3dd is the
remote draftPR39 head. Its CI43730171962
finished with failures in browser shards2/4 (`fleet-onboarding.spec.ts`, desktop
line523/declaration422, and `tracking-route-map.spec.ts`); the other shards and
validation/mobile/container/Featured checks passed. Operations proof43730171992
passed. Preserve these failures and diagnose the exact cases before another CI.

Local follow-up preparation adds atomic migration227 for the existing
production-pilot namespace, a pure binding plan and a bounded server-selected
movement target list. It excludes fleet-03/06/08, which currently belong to
independent providers rather than their originally authored fleet scopes;
eligibility does not restore old owners. Actual rollback-only SQL now passes on
the owned `loadgistic_pilot_ci` clone: unchanged public/auth/source/consent facts,
ten function metadata checks, seven exact virtual devices and reports,
three excluded targets, owner/driver/co-owner/body-drift refusals, replay denial,
source-choice preservation and unchanged engine authority. Controls stop and
history is retained before rollback. The combined rehearsal also applies three
actual Capacity phases. It discovered the global activation guard's old local
Tracking prerequisite; read-only hosted inspection confirms that example absent
and both reservations disarmed. The exact pilot-only activation mode preserves
all other Tracking functions and existing outbox checks, denies arming/forbidden
notifications and leaves every notification queue unchanged. Both CI workflows register this bounded
isolated test. No hosted migration, setting, source or control was changed.

The owner's additional request is realistic planning diversity independent of
the simulator: all smaller vehicles are ordinary transport vehicles and need a
mix of local and longer routes/areas and actual Empty/Partial signals. Audit
confirms every mini/van/pickup/light-truck route in the credential-free fixture
is under40km, with no route over100km. The old geographic generator selected a
`DELIVERY` catalog by size and the importer forced larger vehicles to Empty/100%.
Local source now removes those category rules. An explicit143-record discovery
manifest preserves existing sharing and location privacy independently of size;
saved availability/load facts are retained. Geographic helper choices now mix
city/local/regional plans for every configuration. Exact authored simulator and
handover/private fixtures are reserved inputs, not size restrictions. Their GPS
courses remain separate from the commercial plan.

The source-fixture refresh command is preview-only unless `--write` is passed.
Its first preview refused unresolved Chamuk before writing; selection now uses
the existing verified settlement catalog without inventing substitute points.
The refreshed source is idempotent. A protected snapshot and exact157-row patch
were rehearsed with rollback on the clone, then applied only to local marked
synthetic records:130 capacity plans,27 Preferred plans and16 Partial signals
previously overwritten by the larger-vehicle rule. Scope/current-row drift is a
hard refusal. All other fields,13 reserved plans, privacy, location capture
times and simulator history are preserved (85 positions and one Capacity
receipt remain; both lanes disabled). The exact157-row restore is also rehearsed
in the isolated clone and verifies full original-row equality before rollback.

Saved local smaller-vehicle distribution:113 vehicles,88 Routes/25 Areas;
31 routes under40km and27 over100km, compared with104 under40km and none over100km
before. These are point-path sums, not road-mileage claims. Twenty actual local
API requests pass five route/area matches and15 reverse-direction, conflicting
AND/status, private-data and anonymous account denials. All103 required canonical
planning references exist in the running local place catalog. Forty-four focused
fixture/matching/adapter/binding/diagnostic tests pass; spec/source/workflow checks
pass with122 operational scripts, actionlint1.7.12 and ShellCheck0.11.0. The
original fixture bytes and exact before/after receipts remain private.

Independent review then found two new PILOT qualification blockers (NR-86):
an inherited fleet-provision OR alternative bypassed the new co-owner helper,
and motion's old KEY SHARE/count proof did not serialize a concurrent co-owner.
The corrected227 keeps old alternatives restricted to LOCAL provenance, takes
strong exact-org/member locks before profile/device/vehicle locks at each first
callable boundary, and permits new pilot synthetic devices only on the reviewed
direct transport/profile/protocol identity. Ordinary real enrollment is unchanged.
Final combined SQL and six focused binding tests pass, including direct public
co-owner/wrong/missing-protocol refusals with unchanged device/audit facts.
Four real races/observed blocker waits pass: one provision and one report accept
before the waiting co-owner; owner-first and subsequent operations deny twice
per lane without changing saved state. The owned clone baseline is restored and
verified. Both CI paths register the guarded race runner and cancellation cleanup;
workflow validation passes123 scripts. These ownership proofs apply to PILOT,
not the unchanged LOCAL branch. No hosted operation occurred.

Final runner review found and fixed two additional qualification gaps before a
push: CI uses PostgreSQL15 rather than the Mac's17, and `DOCKER_CONTEXT` overrides
`DOCKER_HOST`. The runner now pins the effective Unix endpoint and immutable
container ID, supports matching15/17 clients and shares the existing exact PG15
GraphQL wrapper/deferred-ACL restore path. Twenty-two guard/restore-order tests
and workflow validation for124 scripts pass. The single actual PG17 rerun
records all four races/four waits and expected accepted/denied counts, but its
baseline restore status is false (`.local/pilot-owner-races-MZNVQg`). Diagnosis
finds the generic30s subprocess limit was incorrectly used for a full catalog
restore; no SQL error/fingerprint mismatch is established. The correction reuses
the existing clone helper's120s catalog-restore limit for that operation only;
security/lease bounds and the three-minute CI wrapper remain. The owned clone's
targeted saved fingerprint check now passes with no changed fields and no active
restore session (`.local/pilot-restore-check-Fr0OS6/receipt.json`). The primary
remains untouched. Retain the failed four-race receipt and separate targeted
restore proof; integrated PostgreSQL15 runtime qualification remains for CI.

The three cases named by CI's failed shards pass unchanged against the local
services in2.5minutes, including both driving-provider signup/publish/cleanup
paths and authorized/revoked Tracking proof. The CI-only causes remain unproven;
new allowlisted stage/code/status diagnostics retain the next failure without
customer data, relaxed timeouts or dropped assertions. Their focused replay
passes all three in1.8minutes; the pre-keyboard TypeScript check also passes.
The first actual Chrome attempt was blocked by `cgWindowNotFound`; the owner's
subsequent go-ahead allowed review to resume. Actual desktop and Pixel9
412×924 views show the van's five-stop Addis Ababa→Assosa plan, separate honest
location/capacity ages, the Area example's five real boundary settlements,
vehicle details, reload retention and the anonymous private-view sign-in boundary.
Screenshots and interactions are captured in the native-CUA conversation; no
call, account, source or location update was submitted.

Review also reproduced a real keyboard bug: Arrow Down/Enter submitted the
surrounding form before selecting a suggestion. The shared place input now has
active-option/ARIA state, keyboard selection, Escape recovery and stale-result
clearing, preserving pointer selection and layout. Nine focused component
tests and both desktop/phone E2E pass (42.5s), using the actual first catalog
identity rather than assuming a built-in ID. Actual desktop Chrome selection,
Escape/reopen and explicit apply pass with persisted canonical query values.
The actual Pixel9 keyboard journey also passes: both canonical places remain
selected in the open form, Escape/reopen works, and explicit Show vehicles saves
the query and shows the matching van. One earlier unfiltered map request returned
503; the subsequent filtered request and saved result recovered. A clean
incognito comparison did not reproduce the normal-profile AbortError messages;
catches and a detached-observer counterfactual do not justify an application
suppression/fix, and no particular observer is attributed. The503 cause is
unconfirmed: the route collapses multiple backend failures to this status.
Actual Expo web on8084/Pixel9 passes long-route and Area selection, all five
route stops/boundary settlements, vehicle details, truthful source/age/privacy,
close/return paths and Area selection after reload. Its existing four development
warnings remain visible; this is not native background/device qualification.
The initial unbounded-worker
process was blank at87.2% CPU/8.9% memory; the verified owned process was stopped
and restarted using the documented single-worker command, without cache/reset
or dependency changes. The initial single-worker bundle took121.2s during high
system load; a later warm bundle took0.867s. Once settled, the owned process
measured496468KiB RSS/0.4% CPU. It was then stopped and8084 confirmed closed.
The local web server stays on3100. Final actual Chrome review also focuses the
empty Area combobox and verifies that one Escape closes the filter dialog and
returns focus to Filter. That full quality attempt's failures and follow-up are
recorded above; current full replay/release gates remain pending.
The web/API is healthy and the six capped Docker containers measure764MiB in
this warm sample. No new push/CI or release is claimed before the actual review. Hosted demo
data and production remain unchanged.

Read-only Netlify review now confirms the existing credit-based Pro plan and
disabled auto-recharge; exact balance/usage stays in private local receipts.
The owner requested only a few demo hours daily with very limited credit use.
The candidate now bounds both native schedulers to09:00–11:00 Addis Ababa
(06:00–08:00 UTC), rechecks hours in dispatch/background/application code and
ends motion's next due report at the closing boundary. Saved records, privacy,
age labels and current controller history remain intact. Thirty-four focused
schedule/adapter/controller and relay checks pass without skips. The full replay
passes all1,539 tests without failures/skips in170.063s, plus spec/source/workflow
checks and TypeScript. Its first run retained one unchanged relay subprocess
timeout at the existing one-second bound; the focused replay passes unchanged.
An intervening restricted-shell run denied local sockets and is infrastructure
evidence, not an application regression. Exact-source CI is next; no deployment.
The final workflow supplement also passes with pinned ShellCheck0.11.0 present
(117 operational scripts, actionlint1.7.12); the first full replay's PATH lacked
that optional shell analyzer. No gate or timeout was weakened.

Before this hours revision, exact36ba420 passed all16 required PR jobs in
CI43698414595 and separate Operations proof43698414651. Actual Netlify preview
6af97855d4747cfd94e846bf at that head deployed11 functions, verified all11 final
ZIPs with zero private entries and passed scanning2,314files. It is preview
packaging evidence, not a production runtime or the revised schedule artifact.
The source-unchanged combined local run accepted one Capacity phase alongside
18 motion updates. An open actual Chrome map then received three fresh source
observations through normal polling with selection, panel and camera preserved.
These later receipts and exact hashes are linked in draftPR39 and private local
checkpoints without invalidating the qualified source through a status-only push.

Current hosted read-only inspection: Loadgistic is ACTIVE_HEALTHY, Supabase Pro,
ledger220, no registered gateway/device/position or motion target, no Capacity
steps; both controls are disabled and never activated. Logical database size is
43,183,251bytes, not a disk-volume/WAL quota measurement. Existing two security
WARN categories remain visible; no advisor/configuration repair is claimed.
Production still publishes520328b. The owner-requested Docker Desktop restart
completed successfully. All six essential local containers resumed; Storage
became healthy after startup without a reset or another restart. Existing caps
persisted: database1.5CPU/1.5GiB, other services0.5CPU/512MiB each. One settled
sample totals about565MiB container memory. Local3100 health returns ok against
the retained Supabase records. Local external-auth/email/scanner production
readiness blockers remain expected; this is development readiness only.

Read-only hosted cohort preflight finds zero matches for the candidate's ten
local fixture vehicle IDs and zero identities marked with its `loadgistic`
fixture source. This is not hidden by RLS: the inspected role bypasses RLS and
sees146 vehicles. The separately approved production-pilot namespace contains
152 marked identities; all ten deterministically mapped pilot vehicles exist,
but fleet-03/06/08 fail the candidate's exact active-owner provenance predicate.
All ten have no explicit source selection. Pilot fleet-02/06 remain PUBLIC,
where the authored Capacity targets require BOTH; the current statuses also
need exact scenario bootstrap review. The installed five Capacity target IDs
match no hosted vehicle. No names/emails were used to grant authority, and no
hosted identity, target, assignment, sharing or source was changed. Deployment
and activation require a tested exact pilot binding/eligibility plan in addition
to the existing backup, security, CI and owner operation review.

Native Chrome hands-on review now reaches the local app after Docker recovery:
at `http://127.0.0.1:3100/`, open Search, find BlueLine, choose Show vehicles on
map, select its GPS Demo marker, read Vehicle and Approximate location, close
the dialogs, switch to Pixel9 emulation412×924, open location, reload and reopen
the same saved GPS Demo attribution. Desktop and phone screenshots are retained
in the computer-use conversation; controls and dialog content fit, and normal
desktop view is restored with the server running. No call, consent, source or
record mutation was made. Earlier automated private/permission/native receipts
remain separate; this hands-on session does not cover signed-in Phone or Expo.
One initial navigation/HMR session exposed an unhandled AbortError pointing to
the feed's request-abort cleanup. The existing loader catches cancellation;
after reload, console has zero messages and the saved map task succeeds, but the
original cause is not established. Keep this finding open for a bounded actual
navigation reproduction; do not claim a repair or suppress ordinary errors.
All30 existing feed refresh/cancellation/denial/recovery hook tests pass unchanged;
they do not substitute for reproducing this actual Chrome observation.

The owner selected the Netlify-only demo simulator. Capacity and fictional
GPS/Phone movement are one experience with separate guarded commands and controls.
The new minute scheduler dispatches one bounded background window; the existing
Supabase database owns the window, due times, leases and accepted history.
No VM or running Traccar service is required for this selected demo. Real tracker
reception and GT06 decoder qualification remain separate. Direct events carry
private `NETLIFY_DEMO` provenance and the existing public Demo label.

Migration226 and the signed adapter are implemented locally, default-off.
Two actual local handler/database rehearsals each saved18 updates (16 GPS and
two Phone), with zero failures; the one course lacking qualified geometry refused.
The final window took32.622seconds with Traccar stopped. Other Capacity records
were unchanged and cleanup restored disabled controls, stopped leases and an
empty active window. These receipts exercise real SQL and handlers with injected
local configuration, not the Netlify provider runtime or production API adapter.
Rollback-only provisioning and window/permission/replay/stop SQL suites pass;
fresh setup preserves every existing source choice, including Manual, and creates
no consent. Twenty focused adapter/auth/workflow checks pass without skips.
Actual Chrome automation passes four desktop/phone checks: saved GPS reaches the
public map with Demo source attribution and survives reload; the private Phone
target stays absent publicly, rejects anonymous account access and remains
visible with its saved Phone source to its authorized driver. No source or
capture timestamp changes during these reads. Initial cold compilation exhausted
the test budget and one original test incorrectly expected this private target
publicly; both failures are preserved. A local unfiltered RPC diagnostic then
returns15 rows in722ms without an SQL error; the earlier server error's cause
remains unconfirmed. Chrome computer controls separately time out twice, so
hands-on review was not claimed from those automation/images. The later native
Chrome Netlify plan and preview readback is recorded above.
Two additional desktop/phone checks wait for the private map's actual Leaflet
geometry and loaded tiles before capturing it; both pass. The strict native
translation audit passes796/796 fixed messages and the actual one-worker Android
Hermes/source-map export completes. Existing unchanged mobile426-test/type/lint
receipts at e21853c remain applicable; no signing, install or Play release occurred.
Migration226's four final local function bodies match source, its local ledger
is reconciled and the unchanged installed-database security gate passes.
Real two-session window/stop testing passes three races with three actual
PostgreSQL blocker waits. Rollback SQL also checks direct-only retention scope.

The initial full quality run passes1,535/1,536 with zero skips; the unchanged
mail-parser five-second process guard times out at5.047s. Its one isolated replay
passes in1.750s without increasing the budget. Preserve the failed full receipt;
it is not a green full gate. The controlled full replay then passes all1,536
tests with zero failures/skips in188.403s, including the parser in1.620s, plus
spec/source/workflow checks and TypeScript. Heavy Android/browser work had
finished; CPU contention is a hypothesis for the earlier timeout, not a proven
cause. Exact-source GitHub CI, hands-on review, account-plan readback and the
reviewed production SQL/configuration/backup/restore remain pending. See the updated
[hosting plan](operations/DEMO-GPS-HOSTING.md). No hosted write or purchase occurred.

The following protocol-stack rehearsal is an alternative transport's historical
evidence, not proof that direct Netlify events passed a decoder:

At e21853c, all three existing bridge/movement/Capacity container images build
on this ARM64 Mac; disconnected worker-image preflights remain disabled.
The46 hosting/topology/protocol/credential checks pass with zero skips.
A credential-free47-entry source archive and immutable local build receipts
are in `.local/simulator-host-20261115/`; x86 artifacts and hosted runtime are
unqualified. The separate local project `loadgistic-telematics-review-20261115`
preserves the old gateway volumes. Its actual fictional GT06 round trip passes
decoding, a synthetic Locate acknowledgement and durable outbox checks. Existing
guarded provisioning registers only ten fixed fictional devices. An explicit
synthetic personal-driver command selects Phone; other exact targets select GPS.

A two-target120-second local run saved fresh GPS through the bridge/application
database and public Capacity API with Demo provenance intact. It paused after
one tick per target with `DEMO_MOTION_REPORT_DENIED`; HTTP409 requests took
8–9seconds against the unchanged5-second capture guard. That timing is consistent
with queuing but actual capture age was not logged, so the cause is not conclusively
established. A warm controlled replay completes four GPS and four Phone ticks,
stops normally, and readback confirms both leases OFF. This is a bounded local
receipt, not sustained hosted timing, all ten targets or hands-on map acceptance.
The first premature bootstrap and protocol invocation are retained; zero gateway
users were confirmed before the readiness retry. The local guide now waits for
health before bootstrap. No production SQL/settings/merge/deployment, host
resource or payment was made. Existing full release and owner authority gates
remain required.

## Active Mac continuation — November14 (CST)

The owner resumed local development and asked to reduce local resource use,
then continue unfinished work. Candidate checkout `.local/scenario-dev` uses
`feat/scenario-local-review` from remote handoff0df8590. The original checkout,
its generated metadata/user settings and old local database history are preserved.
The old local stack had completed simulator history and enabled controls, so it
was stopped without deletion. Fresh local project `loadgistic-review-20261114`
owns the normal5532x ports and has the exact migrations through225, security
gate and verified synthetic fixtures. Its controls remain disabled/unarmed.
No paid development branch, hosted mutation, merge, deployment or activation occurred.

Only six essential local containers run, with per-service CPU/memory limits;
web on 3100 uses Node22.16.0 and its own Turbopack root. Expo8084 uses Node24.18.1
and one Metro worker, stopped after review. Old inactive Next caches freed
about2.8GB; the original11GB mobile install remains preserved and the candidate
installed its exact lock in about634MB. See [LOCAL_SETUP](LOCAL_SETUP.md) and
the candidate's ignored `.local/README.md` for restart and return instructions.

Actual Chrome/database review found the selected publication stayed at80%
after a real60% save. The link kept the old Capacity ID and map detail/camera
state used that changing ID. The local repair resolves the current same-vehicle
publication before the unchanged authorized projection and preserves the open
panel/camera using vehicle identity. Exact lookup still checks supplied vehicle
identity, all filters and current permissions. No schema or grant change.

Focused helper/feed checks pass34/34. Chrome phone and later diagnostic desktop
pass real80→60, original-link reload and private removal; Expo390×844 passes the
same flow. The public Demo label was inspected in actual Chrome using the saved
Sheger fixture. The strict browser fixture preflight passes one/zero-skips.
Screenshots and sanitized evidence are under the candidate's ignored
`.local/review-evidence/`. Initial desktop waits, a private-removal timeout,
Storage startup failure and the failed first quality gate are preserved.
These isolated passes do not diagnose those earlier runtime failures or qualify
repeated reliability or installed Android.

The first quality run found the macOS native-runner expectation and temporary
path fixture issues, two missing renderer-helper bindings, and sandbox-blocked
loopback relay/GT06 tests. Fixture repairs retain native target refusal and all
security assertions;25 targeted checks pass. The full `npm run quality` now passes
with Node22, Python3.14 and authorized loopback access:1,525 tests, zero failures
or skips, plus spec/source/workflow and root TypeScript. Unit runtime364.764s.
Mobile Node24 types/lint and426 tests pass with zero failures/skips. The final
web replay passes both desktop and phone with zero retries (33.5s/32.1s).
A separate390×844 broker-owner/staff journey passes current private publication,
old-link API readback, exact grant revocation and clearing both open selections;
anonymous account reads return401 and public discovery stays empty. Its first
workflow assertions passed but provider teardown failed on an audit-log foreign
key. Exact remnants were removed after scope checks; corrected teardown and the
complete replay pass47.6s. Readback restores154 users/143 vehicles/9 organizations
and zero task-owned provider remnants; world/motion/Tracking remain off/unarmed.
Receipts and the guarded local harness are in `.local/review-evidence/` and
`.local/private-refresh.spec.ts`; the maintained public regression is
`tests/e2e/capacity-live-refresh.spec.ts`. Metro remains stopped, web on 3100 running.

The next local source-control checks exposed two different issues. The web
fixture stored a legacy Manual choice without a historical report; its map
correctly says Not set while the editor retains that choice. Its assertion now
checks exact saved source/revision after Cancel and reload. Expo's installed web
renderer omitted checked state for the source and accuracy radios; explicit
ARIA checked/disabled state now supplements native state without changing
appearance, consent, API or saved-source rules (NR-21/37).

Maintained actual Chrome tests pass the web Manual→Phone journey48.2s,
Expo390×844 journey31.7s and desktop first private phone fix23.6s, zero retries
or skips. Both source-switch tests deny browser location first, prove zero
source/report writes and unchanged database facts, then grant the synthetic
browser fix and complete the real save/reload. Provider override and unassigned
vehicle denials remain covered. Expo also checks accuracy-only edit/Close,
mutually exclusive accessible state and restored saved Phone source. Web's six
and mobile's11 focused tests pass; full mobile426/426 passes19.654s, with types
and lint. Root spec/source/workflow and TypeScript pass. The earlier1,525-test
root quality receipt covers the preceding checkpoint; it is not a new exact-source
full gate for this small mobile accessibility repair.

Sanitized logs and failed first runs are retained in `.local/location-review/`.
The source/denial/saved phone screenshots were inspected. Native Chrome control
opened the local Expo sign-in page but selected the existing user process instead
of the separate headed test browser; the browser access host was unavailable.
The diagnostic headed journey passed automatically after its review pauses were
released with explicit **not reviewed** receipts. That is not completed hands-on
desktop/phone editor review. Actual Android permissions/background movement,
configured GPS ingest and private Expo permission transitions remain unqualified.
Scoped cleanup restores154 users/143 vehicles/9 organizations; world/motion and
Tracking controls remain off/unarmed. Metro8084 is stopped; web on 3100 is running.

Next: finish hands-on source editor review when the correct browser process is
available, configured GPS/native-only journeys, private Expo permission
transitions and the full exact-source candidate CI.
Hosted/device/activation gates remain separate and unfinished. No production
build, package, merge or publication is claimed by this local checkpoint.

## Preserved owner handoff instruction — November14

The owner has stopped environment setup and requested that all existing changes
and continuation details be committed/pushed for another agent. Start with the
current [CLOUD_HANDOFF](CLOUD_HANDOFF.md); the old handoff is archived separately.
No resource/cost prompt, environment recovery, merge, deployment or activation
is part of this handoff. Current executable checkpoint is28afe43f; subsequent
commits through this handoff only reconcile documentation. All implementation
changes are already on `feat/scenario-driven-demo-signals` on GitHub.

## Verified implementation checkpoint — isolated fixtures and native concurrency

The owner approved continuing with Netlify Capacity scheduling and an isolated
managed development backend, subject to safety. New source adds a bounded
development fixture preparer and real two-session Capacity/profile qualification.
The complete local quality gate passes1518/1518 tests with zero failures/skips,
plus spec/source/workflow/type checks. Exact-source native
[run43614507599](https://github.com/falmata-tech/loadgistic/actions/runs/43614507599)
passed on attempt1 at28afe43f. Its real database receipt confirms10 races,
12 observed waits,10 exact denials,2 accepted commits and2 disabled read-only
replays. Clone recreation, subsequent normal-signup isolation, final cleanup and
Supabase shutdown all passed. This qualifies the selected NR-83/84 Capacity/
profile races and competing ordinary-profile save. Full PR/main CI, actual app
review and hosted installation remain separate; immutable history was not edited.

The fixture preparer checks exact branch metadata/keys, Auth and named core-table
emptiness, seven expected private Storage buckets/empty roots and readable
catalog status. Explicit apply needs the exact development ref and a new private
receipt, creates only three marked demo actors/two trucks plus one normal signup/
truck, and uses current lifecycle commands. It resets/deletes nothing and
activates no worker. Owner-only independent controls remain a separate read-only
provider inspection before apply; the service key's ACLs are preserved. Focused
Node22 tests and independent review pass. No hosted fixture setup occurred.

The latest native branch-cost confirmation expired. Supabase's exact organization
quote is $0.01344/hour before other usage charges; no development branch was
created and no cost was approved. Do not repeatedly renew the confirmation or
incur cost for an interactive review before a usable preview route is established.

Connected user Chrome is available. A ready task-owned localhost probe was
unreachable from that browser, a separate executor command and the Cloud desktop
browser. Both probe servers were stopped. The approval policy rejected a
host-level socket-capability check because sandbox escalation is disabled. No
preview/port-forward/request-changes tool is currently exposed. A shared localhost
or supported preview connection is required for agent-led web/Expo review; do
not bypass the restriction through another UI shell or arbitrary tunnel.
Existing Expo session restoration can support downstream synthetic workflow review
without mail, but is not OTP delivery or native-device acceptance. Paid branch
provisioning alone does not resolve preview connectivity. Production/main remain
520328b and all new simulator work remains unmerged/unactivated. Fresh read-only
production inspection found219 migration entries through220, none of221–225,
all eight simulator controls off/unarmed (motion kill on), and zero registered
gateways/devices/positions. Security advisors remain0ERROR,2 knownWARN and1INFO
category covering110 private tables; no finding or gate was suppressed.

## Preserved development checkpoint — Netlify and native database diagnostics

The earlier pre-concurrency feature checkpoint is saved on
[`feat/scenario-driven-demo-signals`](https://github.com/falmata-tech/loadgistic/tree/feat/scenario-driven-demo-signals)
at implementation checkpoint `2b5751133d2060702558d569b4413ef86d87664f`, including
the Netlify/development adapters and duty-authorization repair described here.
That checkpoint was superseded by implementation28afe43f and its1518-test/native
concurrency qualification above; do not treat later implementation changes as
documentation-only. The original three local commits remain on
`checkpoint/scenario-local-e226`. No feature PR, full CI run, merge, deployment
or simulator activation has occurred. The verified published baseline remains
520328b below.

The preferred fast Capacity scheduler is now a default-off Netlify minute
function, with a bounded two-due-actor request through the existing guarded
controller. Per-actor phases remain at least120seconds after actual completion;
healthy spacing is expected120–180seconds, and foreground UI reads every15seconds.
The one-actor/30-second dedicated container remains an alternative, never a second
active scheduler. Synthetic GPS/phone movement stays a separate service. Source
and focused tests do not establish hosted timing or successful database writes.

Normal Next.js/Expo development can use an isolated managed Supabase branch,
without Docker here. The bootstrap validates exact branch metadata and development
keys, makes two read-only API checks, and exclusively creates a private environment;
it does not seed fixtures, configure email or qualify migrations/browser flows.
Only production projects were found. The native development-branch cost confirmation
expired; no branch/resource was created and no cost was accepted. The latest
continuation above records the renewed confirmation and connectivity checks.
Do not use production service credentials or weaken the local-only fixture guards.

The explicit `simulator-db` operations diagnostic runs the disposable Supabase
stack on a native GitHub runner via `diagnose/simulator-db/**`. It applies fresh
migrations221–225, checks inert controls and security, runs the strict browser
fixture preflight and targeted rollback SQL/isolated GPS clone regressions. Its
exact-source [run43560119545](https://github.com/falmata-tech/loadgistic/actions/runs/43560119545)
passed native startup, all five migrations, security/inert controls, synthetic
fixtures, Data API denial and strict browser fixture preflight (one pass, zero
skips). The first SQL suite then found a real source-dependent cross-account duty
denial mismatch; NR-85 records the repair: migration221 now checks active assigned-vehicle
scope before source-dependent work at all three duty entries, retaining the
expected denial and existing lock order. Its SQL matrix expands to36 negative
cases with installation/demo snapshots. Clone cleanup had also assumed creation
started and failed its client-version guard; both workflows now check whether
creation was attempted, retaining partial-create cleanup. Supabase shutdown
passed. Later SQL suites did not run in that first diagnostic. Corrected-source
[run43561193938](https://github.com/falmata-tech/loadgistic/actions/runs/43561193938)
completed successfully on attempt1 at2b575113 in about five minutes. All six
Phone/GPS SQL suites, eleven durable/catalog/paused/profile/Tracking suites,
isolated GPS fixtures and the normal-signup isolation suite passed, together
with startup, migrations/security, strict browser fixture preflight and both
clone and Supabase cleanup. These diagnostics do not replace full PR/main CI,
other unqualified concurrency boundaries or agent-led actual app review. The
selected Capacity/profile two-session checks passed later in43614507599, as
recorded above. See ADR-085 and local setup.

The local container stack remains unavailable in this Cloud workspace. The
checkout-local Docker29.9.3 client is installed; a fresh direct check still
returns permission denied at the standard Docker API socket, and Unix-socket
creation returns `EPERM`. Installing the client does not provide an accessible
daemon. The stopped QEMU workaround proved Engine/hello-world and a separate empty
Docker/containerd store, but never a ready application stack. Its offline import
ended with `unexpected EOF` after three image references loaded; the VM/controller
subsequently stopped holding the disk and the queued diagnostic never ran. The
termination cause is unconfirmed. All fourteen exported Storage layer sizes/digests
match their pinned source, and original/partial stores are preserved. Do not resume
this workaround or treat it as a prerequisite for the app/Netlify work above.

Focused source checks currently pass for the new Netlify adapter, managed branch
bootstrap and diagnostic workflow. The first full unit gate found eleven
failures: an outdated feed mock, a retired Manual-copy assertion and audit/test
catalogs that omitted translations already loaded at runtime. Focused repairs
preserve semantic and localization assertions. The complete `npm run quality`
rerun passes1498/1498 tests, zero failures/skips, specs/source/workflow analysis
and type checks. Independent source review found no material issue in the duty
repair. The selected native SQL regression and the later Capacity/profile
two-session matrix now pass as recorded above. Other required concurrency,
agent-led desktop/phone/Expo review, infrastructure operation,
exact production rollout and installed-device acceptance remain separate and
unqualified. Candidate migrations221–225 have not been applied
to production. Production settings and the SMTP verification pause remain intact.

## Active priority — GPS gateway and signal simulators

The owner's next priority is the GPS gateway and separate dedicated capacity and
location signal simulator services, with periodic phone/GPS verification across
the backend, database, Realtime and UI, followed by a tested production rollout.
This work is in progress. Source now removes new Manual location controls on web
and native while retaining honest, dated legacy reads. Backend retirement,
trusted Demo account projection, normal-signup isolation and explicit holds for
Manual-dependent simulator lanes are being qualified together. Real and synthetic
GPS projects have separate deployment manifests and private readiness checks;
the bounded hosted enrollment connection is implemented but not runtime-qualified. These source
changes are unmerged and not deployed. The verified PR37 baseline below does not
qualify this feature or its service runtime.

The local candidate is on `feat/scenario-driven-demo-signals`, based on the
unchanged published520328b. Its131 focused simulator/provenance/auth/worker tests
pass with zero skips; source/spec/whitespace checks pass. Pending migrations221–225
retire new Manual writes, project trusted Demo account provenance, hold historical
Manual-dependent lanes, install the fast catalog and close demo organization
ownership gaps. Ordinary co-owners, human edits and REAL source takeover refuse
further simulation. Fast/profile control locks preserve in-flight save ordering;
these source checks do not prove actual concurrent database behavior. No new SQL,
service, secret or activation has been applied to production. The selected native
SQL/normal-signup cases and the selected ten native Capacity/profile races now
pass. Actual changed images/UI, other lanes' concurrency where required and
infrastructure/device operation remain to be qualified.

The dedicated movement worker and workflow simulator are currently disabled in
production; read-only inspection found no registered gateways, devices or saved
GPS positions. Existing historical phone/manual reports do not prove a running
GPS service or recurring simulator. Public Capacity currently uses 60-second
visible-page polling, not push Realtime. Hosted operation and physical tracker
acceptance remain separate, outstanding evidence.

The owner's subsequent instruction makes visible early-user activity the
priority: the candidate targets 30-second synthetic source reports, authored
Capacity phases about every two to three minutes per demo vehicle with staggered actors,
and 15-second foreground feed reads. Actual phone capture/background intervals
are unchanged. A separate Capacity-only Netlify function replaces dependence on the
15-minute dispatcher for this fast lane. Its minute schedule advances at most two
due actors. The optional30-second container advances only one and must be stopped
before Netlify is enabled. Neither path catches up missed phases or saves all five
actors together after an outage. Slow profile/team/sharing lanes keep their separate cadence
and activation prerequisites. Jobs must resume one valid next step after interruption,
without bursts, skipped prerequisites or backdated observation times.

The [scenario design contract](operations/SCENARIO_SIMULATOR_DESIGN.md) and ADR-084
define versioned approved routes/states, rather than arbitrary city combinations
or random field values. Offline source verification produced seven local mapped
road courses, two explicit stationary Radius cases and one unavailable course
which stays blocked. These are synthetic protocol courses, not full regional
market journeys. [Road catalog provenance](../resources/fixtures/demo-road-catalog.README.md)
records the source hashes, geometry and privacy limits. Runtime/SQL/UI and hosted
acceptance remain pending; these data checks do not establish active movement.

## Native Android testing — APK complete, device session pending

The owner requested an agent-controlled Android VM/managed device for actual
mobile workflow and parity review. The [Android device runbook](operations/ANDROID_DEVICE_TESTING.md)
prepares one Genymotion Android15 ARM64 device in connected Chrome, with a
60-minute provider stop limit. Current advertised usage is $0.06/device-minute
($3.60 before tax for 60 minutes); the proposed $5 usage ceiling/account setup
has not been approved or purchased. No cloud device, API credential or
managed-device upload was created. The completed test APK has been saved for
handoff; it has not been installed or launched on a device.

Offline CNG and a fresh Android Hermes export passed for `com.loadgistic.app`
1.2.0/code10. The final native input freeze includes the 15-second feed lifecycle
and stable-vehicle selection changes. Current mobile gates pass 426 tests with
zero failures/skips, clean types/lint, 796 translations and the 3,751-module export.
The isolated full JDK 21/SDK 36/NDK/CMake/Gradle 9.3.1 toolchain is installed and
verified. The bounded, single-worker ARM64 standalone build used a
new disposable local test signer; no existing owner key was used. The completed
non-debuggable release-variant APK is 59,110,117 bytes, SHA256
`a7f4e3609e3be8ea9eaa1f4ff0aed8581aea99ecd3d7c2a734279600a1c7b441`.
Packaged-bundle/source-map and native config/asset/lock checks establish executable
input equivalence with `4b7af44b772d92b7c56024613fba7b1a766340aa`; its creation
base 520328b/dirty-input freeze remains a separate receipt. Static qualification
verifies the signature, ARM64-only ABI, minSDK 24/targetSDK 36, all 8 required/zero
forbidden permission checks and 16KB ELF/ZIP alignment. This test signer does not
make the APK Play-ready. MapLibre Native 11.5.0 and attributed OpenStreetMap tiles
are configured; rendered maps and GMS/FCM operation still need device evidence.

The first build failed after 654 seconds while resolving AndroidX AAR dependencies:
official Google Maven HEAD requests returned403, before an application compilation failure was
established. Fresh same-URL HEAD/GET and Java TLS/proxy diagnostics returned200.
A second attempt exposed a task-local Ninja wrapper defect, corrected and tested
against actual ARM64 CMake/restat commands. The third attempt compiled native
libraries, app Java/Kotlin, Hermes, resources and dex, then reached its1200-second
limit during required release lint analysis. Its cache and distinct failure
receipts are retained; the original403 origin remains unconfirmed. The approved
600-second incremental continuation completed in 238.851 seconds with all required
release lint, signing, packaging and assembly checks retained. Build-process
shutdown and cache-lock receipts released the native resource window; current
database runtime status belongs to its ignored resume/active receipts. Native
startup, permission/background-location and notification acceptance remain outstanding.

Current phone Capacity checks each60seconds but captures only when Home is
focused/foreground and 10 minutes are due. Agreed Tracking has a separate native
background service requesting 10-minute fixes. Native tests must verify those
actual boundaries, database observation/receipt times, privacy and web/native
updates rather than claiming continuous reporting from the interval constant.

Connected Chrome inspected the existing published PR37 provider market at
390×844: mobile navigation, the filter sheet, applying Empty vehicle and clearing
it worked; viewport override was reset afterward. This was a read-only inspection
in the owner's existing account, with no account/location/capacity mutation. It
qualifies that older phone-web surface only, not the changed local UI or native
Android. Current local visual/workflow review still depends on the new stack.

## Verified delivery baseline — PR37 published

[PR37's final qualification and production receipts](https://github.com/falmata-tech/loadgistic/pull/37)
supersede the preparation checkpoints below. PR37 merged as
`520328bd61c70a7d278fd183c6a25ffde248ab7a`; its PR CI43358107986 and separate
[main CI43374713806](https://github.com/falmata-tech/loadgistic/actions/runs/43374713806)
each passed all 16 required jobs. [Source workflow43378172030](https://github.com/falmata-tech/loadgistic/actions/runs/43378172030)
advanced production and confirmed the ref at that exact SHA. The automatic
[Production deployment6af6ac945eb1cff1d55e577c](https://app.netlify.com/projects/loadgistic-473/deploys/6af6ac945eb1cff1d55e577c)
is Published: source verification, mailbox_fields=2, all 8 final function ZIPs and
secret scanning passed. Canonical/immutable health, images and public Chrome
tasks passed; `6af4f16a16aab2cef815c573` remains the rollback target.

PR37 also records later unchanged-source local quality: 1,377 root and 424 mobile
tests passed, alongside types, lint, translations and the web production build.
Those results do not relabel older timings or establish fresh authenticated,
private-file or physical-phone acceptance.

Local Docker has since progressed beyond the rootless-host limitation:
task-owned QEMU 10.0.13 / Alpine 3.24.4 runs Engine 29.9.3 through mTLS; a no-certificate
request is denied and the official hello-world container exits 0. Full local
Supabase/Auth/Storage/mail, fixtures and browser qualification remain pending.
Current process status is recorded in the ignored runtime resume/active receipts,
not in a permanent session number. Captured container events correct the earlier
startup inference: Realtime's schema/seed/health job exited0; the next
Storage1.67.20 setup container exited255. PostgreSQL's137 came from subsequent
CLI cleanup, with no observed OOM event. A network-disabled, built-in-only Node
probe in the cached Storage image also exits255 with
`exec /usr/local/bin/node: input/output error`, before application/database code.
All 14 raw image layers pass compressed SHA/CRC and uncompressed DiffID checks.
Their resolved musl loader is 666,216 bytes, while the original and never-started
container materializations contain a regular zero-byte loader. This establishes
a local image/cache materialization discrepancy; physical I/O damage and an
application defect are not established. Supported public-image export and an
isolated fresh Docker/dedicated-containerd recovery are being prepared; recovery
has not completed. Migrations 221–225, local SQL/UI acceptance and production
activation remain pending. No candidate migrations or fixtures have run. Fresh
read-only hosted
inspection confirms ledger219/max220 and all eight installed-function pins used
by the candidate. The existing advisor categories remain unchanged.
Use the [restricted local Docker setup](operations/RESTRICTED_LOCAL_DOCKER.md)
for that separate dependency; container startup is not full application readiness.

The owner paused Google verification for the proposed
`loadgistic.support@gmail.com` sender migration. Existing production SMTP/Auth
settings, credentials and mailbox scan policy remain unchanged. The separate
strict advisor monitor still lacks its scoped credential; its two known WARNs
remain visible. Google-key hardening and native/device acceptance remain separate
open work. Reuse the completed source-bound receipts above when resuming.

## Historical mailbox checkpoint — before PR37 qualification

[PR36](https://github.com/falmata-tech/loadgistic/pull/36) merged normally as
ab899497befdcf5e699cb436de41c4bdb449fb63/tree5f86efd9a3a6104d73956def8ab03f33ef41668c.
[PR CI43348321656](https://github.com/falmata-tech/loadgistic/actions/runs/43348321656)
and separate [main CI43352081887](https://github.com/falmata-tech/loadgistic/actions/runs/43352081887)
each passed all16 exact required jobs on attempt1. Main's12 isolated Supabase
starts passed with the reservation guard. The independent Operations proof and
earlier admin focus each passed three desktop/three phone repetitions, no retries
or skips. PR36 preview6af66dd67c93c0214a4ce0fa verified all 8 final function ZIPs
on adapter5.16.6, zero private entries, and passed scanning2257 files.

[Source workflow43355866914](https://github.com/falmata-tech/loadgistic/actions/runs/43355866914)
created/read back production atab899497 using its short-lived Actions token.
The actual Git webhook triggered production6af67d14b459c7cc43f7212c. It failed
before application build with NETLIFY_MAILBOX_REVIEW_REQUIRED; no new production
publication occurred. Old6af4f16a16aab2cef815c573 remains live/rollback, with fresh
health200/ready and no blockers. Automatic transport is observed; successful
automatic publication/runtime is not yet established.

NR-80 identifies the source bug: the SMTP-user digest included Markdown's opening
backtick, and its test repeated that parser/digest selection. Removing that one
formatting byte yields the already-reviewed bare Reply-To digest. The repair
binds both named fields to that exact bare identity, uses independent Markdown
and JavaScript literals/real CLI tests, and requires both fields in production.
Configured formatting/whitespace/case changes still fail; values are not trimmed
or normalized. Focused local tests pass15/15. Pinned Node22.16.0 full quality
passes1,377 tests, zero failures/skips, types/spec/source and actionlint/ShellCheck
for113 scripts; unit38.46s. An isolated actual-CLI comparison proves ab899497's
guard rejects the same bare inputs that the repair accepts with mailbox_fields=2,
without printing either value. Exact PR/main/provider qualification remains next;
final provider/runtime receipts belong in the repair PR.

Provider secret values are not readable in the UI/API/CLI. The inspected edit
forms were cancelled without saving. No diagnostic branch, publishing pause,
mailbox/SMTP value/scope change or scanner waiver was applied. Netlify remains
production branch production, main alone tracked for previews, auto-publish ON,
untrusted previews require approval, private production scopes retained. The
seven-day/project-only/two-read-capability advisor proposal is prepared in tab29,
with the empty named GitHub secret form in tab30; no token was created/stored.
Fresh hosted readback02:52UTC remains ACTIVE_HEALTHY,0 ERROR/2 WARN/1 INFO.
The strict monitor is unchanged. Local Docker is still unavailable; application,
native, schema and runtime source are unchanged. Earlier browser/private-byte
receipt limits below remain explicit.

## Historical port-reservation checkpoint — before PR36 qualification

[PR35](https://github.com/falmata-tech/loadgistic/pull/35) merged normally as
63cbb868b6521e2c02a94e893013eaaa847ef3b5 after all16 exact-head jobs in
[CI43340452362](https://github.com/falmata-tech/loadgistic/actions/runs/43340452362)
passed. Its actual Netlify preview6af65f2dee0414fbc504e277/adapter5.16.6 verified
all 8 final function ZIPs before deployment. Main/tree readback matches the
qualified tree683324acaf01b19864794b3f47e002f69ddb3ae5.

Netlify production branch is now production, saved and independently read back;
main alone is additionally tracked for non-production branch builds and PR
previews. Without that tracked base, Netlify stopped creating previews for PRs
targeting main. This narrow correction is saved/read back; untrusted-preview
approval, private production environment scopes and automatic publishing remain.
Arming before first ref creation lets the real qualified push
exercise the Git webhook. Every source/CI gate remains enforced. Old published
6af4f16a16aab2cef815c573 remains live and rollback; no new publication occurred.
Main CI43344733398 then failed Featured team setup/job131624126011 before any
migration. Retained diagnostics show a normal exit1,76.176s,19,128 stderr bytes,
containerStart/portConflict true, and no migration/process/capture error. The
exact port and binding owner remain unisolated; no flaky claim or blind retry.

NR-79 adds early fixed-port reservation only on disposable GitHub-hosted Linux
runners, preserving all previous reservations and verifying the exact union.
It excludes55320–55329 from automatic allocation before dependency/container
network setup. Unknown listeners are never killed and retry rules stay unchanged.
Safe startup diagnosis names only reviewed local service enums. The ephemeral-
allocation actor is a prevention target, not an established historical cause.
Local pinned Node22.16.0 quality passes1,374 tests, zero failures/skips, types/
spec/source checks and actionlint/ShellCheck for113 scripts (unit36.49s). The
fake-kernel entry integration changed only a disposable test file, not this host.
Actual hosted [focused run43346969178](https://github.com/falmata-tech/loadgistic/actions/runs/43346969178)
on4b17173f passed reservation/readback, startup, catalog/API checks and all three
independent desktop/phone repetitions, zero skips/retries. The following doc-only
reconciliation changes no tested executable input. Exact-source PR/main and real
production handoff/runtime qualification remain pending; their final receipts
belong in the PR release record rather than another status-only CI commit.

Supabase dashboard sign-in succeeded through the owner's secure GitHub choice.
The project-only seven-day token with Project Settings Read + Advisors Read is
at final provider review; it is not created/stored and still requires action-time
confirmation. The strict monitor stays unchanged; fresh metadata gives zero
ERROR/two WARN/one INFO. Public Data API denial passed all3 probes. Production
health after branch arming remains ready/no blockers with the existing warnings.

Application/public/function source, root dependency/lock, Next/Node and build
inputs match886691b across891 Git entries. Prior November11 authenticated/private-
byte and desktop/phone review is retained in the history, not relabeled as a fresh
login. Current cloud Chrome exercised old-live public filters/details/Featured/
private sign-in denial; images384/640 and guest private photo/proxy denials pass.
The qualified preview still has a server exception/health503 with private
production-only configuration absent; packaging success is not runtime readiness.
No private credentials were copied into previews. Docker remains unavailable here.
The existing high-zoom/short-height map issue and lack of fresh portrait/native
review remain recorded in PR35. No product/schema/native/Google/Auth change.

## Historical gate preparation — before provider activation

PR32 is merged as `c957a60e6fe491c52a34f99c92037e7f06df3347`.
Its [PR CI43292221647](https://github.com/falmata-tech/loadgistic/actions/runs/43292221647)
and [main CI43298031258](https://github.com/falmata-tech/loadgistic/actions/runs/43298031258)
each passed all16 jobs. The separate
[focused proof run43292221500](https://github.com/falmata-tech/loadgistic/actions/runs/43292221500)
passed three desktop and three phone tasks with zero skips/retries. The original
failure did not recur; its cause remains unisolated. The diagnostic gap is repaired
and qualified, without weakening image-byte/privacy assertions or classifying
the historical failure as flaky.

Current Netlify production remains the manual scheduler deployment below.
Automatic [main build6af61dc3ec2aa1b4a433776c](https://app.netlify.com/projects/loadgistic-473/deploys/6af61dc3ec2aa1b4a433776c)
for c957a60 failed scanning. Its current log names `LOADGISTIC_SMTP_USER` in
recorded mailbox identities and the Android client file; earlier attempts also
named `LOADGISTIC_EMAIL_REPLY_TO`. Values are omitted.

Later signed-in Chrome inspection matched the Android key to source by SHA-256.
It has a25-API allowlist, including Firebase-related APIs, and **no application
restriction**. No Generative Language API is selected. The app-restriction gap
and unused APIs need their own certificate/compatibility review; no key setting
was changed. Firebase plugin installation remains declined.

The merged PR33 source adds byte/value-locked scan exceptions and a
delivery workflow that advances `production` only from a complete successful
current main run. Netlify independently checks that same source through public
read-only GitHub metadata before a production build. Missing metadata, wrong
branch/source, failed CI, changed client bytes or mailbox values fail closed.
The read-only dry run verified actual c957a60/all16 jobs and reported that it
would create production; **no reference was written by that dry run**.

Activation and exact provider fields are in the
[release runbook](operations/NETLIFY_RELEASE_VERIFICATION.md#reviewed-delivery-correction-and-activation).
Source preparation, PR/main CI, provider activation and real publication remain
separate evidence. The scoped Supabase token is prepared at its final review:
project tpwyyzoqijjmbvsmmvcm only, Project Settings Read + Advisors Read, seven-day
expiry. It has not been created or stored. Creating a credential requires the
owner's action-time confirmation. The strict monitor's existing WARN findings
are not waived by provisioning access. Docker remains unavailable here.

## Completed Operations proof diagnostic follow-up

Housekeeping PR31 merged as `c33221845fa68ada66927b4409ecc24464bc5478`
after all16 PR checks passed. Obsolete release-record PR27 is closed as
superseded, with its original history preserved. The merged Git tree is the same
reviewed tree; no application artifact was republished.

Post-merge [main CI43275978371](https://github.com/falmata-tech/loadgistic/actions/runs/43275978371)
failed one desktop Operations single-proof case in shard4 (76 passes,27 reviewed
skips,1 failure). The other13 substantive jobs passed; E2E/release-ready correctly
failed. The runner kept only the wrapping helper at line100 and discarded the
original source/checkpoint evidence. No diagnostic artifact was uploaded. The
underlying cause is unisolated; no flaky classification or blind retry is claimed.

PR32 retains only validated typed proof checkpoints and the
original failure site, with negative tests against private/malformed output. A
separate focused CI workflow runs the same synthetic proof task three independent
times on desktop and phone with zero retries, local-only Supabase and ordinary
catalog/API checks. It cannot substitute for the unchanged full release matrix.
No application, authorization, image-content assertion or timeout is relaxed.
Local browser replay remains blocked by unavailable Docker; the successful
focused and full runs above supply isolated runtime evidence. The original
cause remains open if it recurs. BASE-DEP-001 / NR-76 own this boundary.

The merged Netlify automatic build
[6af5ff9d5f8c5d65281778b4](https://app.netlify.com/projects/loadgistic-473/deploys/6af5ff9d5f8c5d65281778b4)
failed the same reply-to and Firebase client-configuration scan; Deploying was
skipped. Manual6af4f16a16aab2cef815c573 remains published. Post-merge live health
and public Capacity return200; private workspace/photo endpoints return401.
At that checkpoint Firebase installation was declined; the later Chrome review
above supplies its restriction readback. No hosted key setting was changed.
Scoped advisor credentials and
a Docker-capable development environment remain open prerequisites.

## Completed documentation housekeeping

The owner requested local setup, actual browser use, pipeline inspection and
reconciliation of recorded versus implemented/released work. Merged PR31 changed
documentation only. It changed no application behavior, dependency lock, migration,
production setting, secret, signing key or published application artifact.

### Verified source and checks

- Repository `falmata-tech/loadgistic`, default branch `main`, baseline
  `c9260926cbd5ccb3f69b27ab2aac057f2a877b94`. Housekeeping uses a short task branch.
- Baseline GitHub [CI43119585046](https://github.com/falmata-tech/loadgistic/actions/runs/43119585046)
  succeeds on all 16 jobs: validation, mobile boundaries, container, all eight
  ordinary browser shards, three isolated Featured jobs, E2E and release-ready.
- Fresh local `npm run quality` on pinned Node 22.16.0 passes 1,334 tests,
  zero failures/skips, specs 45/features 42, source 766 and TypeScript. The unit
  portion took 43.778s. The separately installed, checksum-verified actionlint 1.7.12
  and ShellCheck 0.11.0 pass workflow analysis of 108 operational scripts.
- Fresh mobile Node 24 gates pass typecheck, lint, 424 tests with zero failures/skips,
  and strict translations 802/802. These are source gates, not installed-phone proof.
- The optimized web build passes (164 static pages). Existing CSS alignment
  warnings remain; compilation does not qualify an authenticated workflow.
- `886691b..c926092` changes only two documentation files and
  `tests/e2e/unified-capacity.spec.ts`; application/native/runtime inputs are
  unchanged. This Git comparison does not independently compare hosted ZIP bytes.

### Production and deployment pipeline — independently inspected November 12

| Boundary | Actual state | Limit / next action |
| --- | --- | --- |
| Supabase | `tpwyyzoqijjmbvsmmvcm`, `loadgistic`, ACTIVE_HEALTHY, eu-west-1; 219 migration entries through 220 | Do not replay 209–220 because an older checklist says 208. Ledger presence is not every function's execution proof. |
| Database catalog | Zero public tables missing RLS; zero browser-accessible application relations; zero unexpected browser-callable definers; zero first-party functions missing search_path | Metadata-only read in a read-only transaction; live role/write regression was not rerun. Caller-bound `current_user_projection()` remains the explicit authenticated exception. |
| PostGIS |3.3.7 in `extensions`; no `public.spatial_ref_sys` | Earlier provider-repair proposals are history, not unfinished current repair. |
| Security advisors | November 12 read: 0 ERROR, 2 WARN; informational service-only RLS/no-policy notices remain | Identity-function execution and leaked-password warnings require explicit disposition; no blanket security clearance. |
| Health/performance advisors | Health has no notices. Performance reports 58 Auth/RLS init-plan and 48 multiple-policy warnings, plus informational indexes/connections | A warning inventory is not a demonstrated app slowdown; inspect the applicable query before proposing a change. |
| Daily security monitor | [Run43155032336](https://github.com/falmata-tech/loadgistic/actions/runs/43155032336) advisor job fails before reading findings: scoped token missing; independent Data API guard succeeds | Owner provisions only the approved project-scoped Settings Read + Advisors Read credential. ChatGPT's Supabase connection does not populate a GitHub secret. |
| Protected main | Browser readback: PR required; strict `release-ready`; conversation resolution; administrator bypass forbidden; force-push/delete disabled; approving review requirement off | No independent second-human approval is claimed. No protection was changed. |
| Netlify continuous deployment | Repository reference present, build Active, production branch main, only production-branch deploys; **automatic publishing is ON** | Recent Git-triggered production and preview builds are blocked by secret scanning. A repository label saying manual does not describe the entire pipeline. |
| Latest automatic main attempt | [Deploy6af4f92d516c70141eddfe3a](https://app.netlify.com/projects/loadgistic-473/deploys/6af4f92d516c70141eddfe3a), source c926092, fails secret scanning | See NR-75 below and the [deployment runbook](operations/NETLIFY_RELEASE_VERIFICATION.md). A green GitHub check does not make this Netlify build pass. |
| Published web | [Deploy6af4f16a16aab2cef815c573](https://app.netlify.com/projects/loadgistic-473/deploys/6af4f16a16aab2cef815c573) independently shows Published / Production, titled scheduler consolidation 886691b | Automatic main failure did not replace it. The title identifies the recorded source; this inspection does not compare the hosted ZIP bytes. |

Netlify's current developer settings show `npm run build`, base `/`, publish `.next`,
functions `netlify/functions`, public build logs, all deployment methods allowed,
and untrusted fork previews requiring approval. UI dependency selection shows
Node 24.x while checked-in `.nvmrc`, package engines and `netlify.toml` select 22.
The failed automatic build's initialization log resolves Node 22.16.0 / npm 10.9.2,
so that UI selection is not evidence of build-version drift. The published
artifact's runtime remains a separate release check. No setting was changed.

The source CI has no Netlify promotion job, and Netlify auto publishing has no
observed wait for main's same-commit `release-ready`. PR protection and production
promotion are distinct. Before repairing automatic publication, review both its
scan findings and the owner/exact-source release boundary; do not silently change
production authority or turn scanning off. See NR-75.

### Secret-scan blocker — diagnosis, not a waiver

The failed build reports `LOADGISTIC_EMAIL_REPLY_TO` matches in three dated
operational documents and the telematics manifest/tests. A second likely-secret
finding points to `apps/mobile/google-services.json:18`. Source inspection confirms
that JSON is the intended Android Firebase client configuration for
`loadgistic-f082a` / `com.loadgistic.app`, with one client API key and no service
account/private-key fields. Values are not copied into evidence or this document.

The email is a mail-header configuration value, and a Firebase client API key is
not a private FCM credential. These classifications alone do not prove correct
Google API/application restrictions. Review the exact client key restrictions
before authorizing a narrow exception. Do not alter synthetic identity allowlists,
remove security assertions or omit entire docs/scripts/build trees to pass a scan.
No exception, credential rotation or production environment edit was applied.

### Local environment and actual browser review

- Installed locked root/mobile dependencies, checksum-verified Node 22.16.0,
  Supabase CLI 2.111.0, actionlint 1.7.12 and ShellCheck 0.11.0 in this checkout's
  ignored cache. The mobile runtime is the provided Node 24.22.1. No global tool,
  owner setting or other project was modified.
- Node 22's initial workflow-tool download did not use this workspace's proxy.
  A command-scoped Node 24 proxy-aware bootstrap installed the exact pinned archive;
  the normal Node 22 workflow check then passes. No TLS/checksum check was disabled.
- **Full local backend is blocked:** this execution environment has no Docker or
  Podman executable/daemon. The pinned CLI reports
  `LegacyDockerLifecycleInspectError` / `docker: command not found`.
  Rootless prerequisites `newuidmap`/`newgidmap` are absent too. No hosted key was
  copied locally and no alternate/mock database was substituted.
- Therefore local fixture import, authenticated web/Expo saves, SQL, scale and
  browser E2E are not qualified here. Bring up the documented isolated Docker
  stack before calling the local development environment ready for product work.
- The Next development server starts on 3100, but a same-process HTTP probe
  returns 500 / `SUPABASE_PUBLIC_CONFIG_MISSING` in session middleware because the
  blocked local configurator has not generated its public settings. This is not
  a ready API or authenticated application. No placeholder key was invented.
- The cloud browser's loopback is separate from this execution workspace and
  returns connection refused for that URL; no local Chrome acceptance is claimed.
  Expo's first startup hit unavailable network-interface enumeration. A
  command-scoped `EXPO_UNSTABLE_BONJOUR=0` permits startup and HTTP 200 HTML by
  disabling only local discovery advertising. This is not actual bundle/screen or
  saved-task acceptance. It changes no app permission or production setting.
  The bounded startup probes stop their own processes afterward.
- Actual Chrome on the live public site passes Capacity load, Empty filter apply,
  selected-vehicle focus, Vehicle details open/close, Back to map, and the private
  Capacity redirect to account sign-in. No account, OTP or business write was used.
- Featured renders eight provider accounts with 10:30PM–11:59PM EAT timing and a
  schedule control. English, Oromo and Amharic headings render. The Scheduled badge
  remains English in the two translated views; this is a bounded copy follow-up,
  not proof of complete localization or fluent-speaker review.
- These are desktop public tasks. No phone viewport, authenticated role journey,
  native camera/background/notification, Play track or real tracker was exercised.

## Released work versus remaining qualification

The October 27 release record is in
[historical PR27](https://github.com/falmata-tech/loadgistic/pull/27), closed as superseded by housekeeping PR31. Its ledger 220 statement is independently confirmed above.
It records the approved 209–220 rollout and web deploy 6ae129c4d2c21b0956250e05,
now the November 11 release's documented rollback target. Its private restore,
permission-parity and synthetic photo receipts are not in this fresh clone and
were not recreated. The preserved historical checklist keeps the earlier failures.

| Area | Current conclusion |
| --- | --- |
| Account Network/private Capacity | Account-bound sharing is current source/schema. Email-only Capacity OTP is retired. Public-link Tracking keeps separate email authorization. |
| Provider discovery and offer matching |209–217 are recorded on the hosted ledger; the historical local-only rollout labels are obsolete. New private-workflow and full filter-matrix acceptance still need their own runtime evidence. |
| Featured | Account rotation and 210 evening window are installed. Today's live public page independently displays eight accounts and the evening timetable. A scheduled programme is not a confirmed running TikTok broadcast. |
| Reported free space / cargo photos |218–220 installed. PR27 records a synthetic hosted API upload/read/remove test. Physical Android camera, current role journeys and scheduled physical-object cleanup are separate. |
| Busy native buttons | Current Button retains its action label and busy/disabled state. All three locale regressions pass in the 424-test run. WEB-MOB-047's deferred-source status was stale; physical assistive-technology acceptance is not claimed. |
| Android | Source corrections and current gates are real. 1.2.0/code 10 artifacts, prior emulator/phone receipts and store builds are different candidates. Requalify exact installed owner/admin/staff, invitation, Back, camera, permissions and recovery before signing/testing-track delivery. |
| GPS/demo workers | Source/schema are present; registration, controls, hosting, observed movement and hardware qualification are separate. No always-on hosted simulation or engine capability follows from migration presence. |
| Commercial plans/payments | Planned; no enforced subscription/payment workflow. Do not restore retired billing gates. |

## Next ordered work

1. Diagnose and qualify the Operations proof boundary using safe evidence and
   isolated CI. Housekeeping PR31 is merged; publication and remaining provider
   changes retain their own exact-source/security prerequisites.
2. Review exact Netlify scan findings, Google client-key restrictions and the
   same-source promotion gate; prepare a narrow owner-reviewed correction and
   qualified preview before any production publication. Keep scanners enabled.
3. Restore unattended advisor monitoring with the approved scoped credential,
   then record its actual run and current warning disposition.
4. Provide a Docker-capable local environment, start the isolated stack and
   complete normal synthetic-account browser/Expo transactions and SQL/scale gates.
5. Resume exact installed Android qualification and remaining broker filter
   combinations, then separately review Play delivery and hosted GPS/demo rollout.

Eight open dependency PRs need compatible, individually verified review; none
was merged or upgraded by housekeeping. The seven-day post-November 11 Netlify
usage comparison is not due yet; invocation estimates are not paid savings.

Owner-only production authority and exact artifact/backup/rollback controls in
[AGENTS](../AGENTS.md) and [PRODUCTION_AUTHORITY](PRODUCTION_AUTHORITY.md) remain.
The current Netlify automatic path is an installed-state discrepancy to resolve,
not permission for the agent to promote an unreviewed change.
