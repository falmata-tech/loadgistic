# Release scope and decisions

## January 1 — Local release review

The owner authorized starting web and Android release work after the local review.
Keep all earlier production and signing approvals scoped to their original
artifacts. The working branch starts at the deployed web baseline
`c09bab34`. Android 1.4.5 (21) is already in Play. The next candidate is
1.4.6 (22). The local Android export cannot be uploaded as an app bundle.

- Include the initial metadata and language fix from `fec5453c`. Check real
  document navigation, prefetch and returning from a profile in all four
  languages. A background request may render in a different language
  without changing the next page.
- A driver must see the missing photo requirement before saving loading or
  unloading proof. Recheck both transitions when capture is cancelled.
- An Android preview link for direct freight, express parcels or depot
  transfers opens the selected group. Check a second link, clearing the
  selection and switching to a team. Only signed-out previews use this
  parameter. A real team's assignments and access are unchanged.
- Before rollout, check existing requests that need driver reselection
  under migration 425 and older coverage records without deadlines under
  431. Preserve contact permissions, shipments and active reporting.
- Check the five English listing screenshots against an actual Play install.
  Keep previews, team assignments, proof and shift status consistent with
  the version testers receive. Review any replacement assets before posting.

## January 1 — Local dispatch desk and customer tracking

Based on main `c09bab34` after PR 66. Review migrations 401–441 in order.
- 441 filters approved preview vehicles by configuration before expanding
  routes. Check the planned multi-select, the next page and membership
  limits. Capture the prior function definition and grants before rollout.
  Both the refresh and recovery compiler now require the ledger through 441.
The example refresh and recovery generator checks through 441, retaining
the 365–400 prerequisites. Use the previous reviewed packet for schema 400.
The saved stops, morning run and dispatch groups are local fixtures.
This work grants no production access or publication approval.

- 416–420 protect active GPS assignments and reconcile work hours, device
  alarms, explicit fleet consent and limited review access. Verify isolated
  review permissions, recovery and overlapping loads before rollout. Old
  accepted agreements retain their original disclosures.
- 421–423 add selected team workload, dispatch types and driver prioritization.
  Existing groups default to General dispatch. Check legacy clients alongside
  requests that opt into dispatch types. The new vehicle detail route needs
  the matching database function.
- 424 enables courier cars and motorcycles. Match the directory and
  registration clients to this list. Refresh synthetic examples only on
  the verified local database. Never rewrite a customer's vehicle or reuse
  approval for a new make or model. Preserve the new configurations and any
  existing records if a client has to roll back.
- 425 binds a pending request to a continuous driving assignment. Count pending
  offers with an ambiguous start time before rollout. Have the office resend
  those offers. Preserve the assignment periods across any client rollback.
- 426 keeps the driver's home response shape and shows named pickup and delivery
  stops on same-city jobs. Review the active driver's view alongside another
  driver and the dispatch map. The map should still show city names only.
- 427 applies the same stop names to paginated transporter Tracking. Complete
  one job, check that its labels revert to cities, then open the second
  job to verify that its own labels remain available.
- 428 records the operation chosen for one shipment and includes EAT
  windows in the eligible driver's inbox. Deploy the schema before the
  clients. Existing records keep their original meaning. Retain the field
  on rollback. Test manager detail with and without terms version 2 and
  confirm that customers receive neither the operation nor private stops.
- 429 adds an optional pause flag on pending requests. Verify a previous
  request during a different team's reservation, a tracking review hold,
  withdrawal, decline and eligibility after release. No rows are backfilled.
  Previous clients may ignore the flag. Keep the existing database checks
  in force. Reverting the UI does not require undoing the reservation.
- 430 keeps the original active shipment response and adds a private
  opt-in driver brief. Check both API versions, expired permissions,
  vehicle handover, time windows and private-field exclusions. Revert
  the client query first on rollback. No shipment rows are rewritten.
- 431 adds time-limited local availability. Check switching from an area
  to a route, expiry while the app is in the background and pausing with
  active shipments. Preserve independent shipment tracking. Verify older
  readers with an area-only vehicle before rolling out the new editor.
- 432 records exclusive or shared use per shipment. Test overlapping offers
  from different teams, acceptance after a change and another delivery on
  the same exclusive trip. Keep the database checks and original terms
  through a client rollback. Groups select vehicles and guide dispatch.
  They do not set the shipment's exclusive or shared terms.
- 433 records a handover between two shipments. A pending or disputed receipt
  holds the next assignment. Check both directions of navigation and that
  the driver's view and customer link stay specific to the assigned leg.
  Keep the receipt history and assignment hold if clients are reverted.
- 434 adds courier delivery and local distribution to business services.
  Check profiles with multiple services and the matching directory filters.
  Do not clear profile choices if reverting a client.
- 435 limits Dispatch search to transporters with matching vehicles on
  the selected roster. Install this read function before deploying the clients.
  Verify that guest search includes only the managed Dispatch roster and
  a staff member loses access when their group grant is withdrawn.
  Keep the function when rolling back clients. It adds no vehicle data.
- 436 signals when a shared vehicle cannot take new work for the current
  team. Verify both teams' map and assignment paths, direct shipments,
  withdrawal and expiry. The reason for another team's reservation stays
  private. Recheck on reassignment. Retain database guards if reverting
  clients. Rehearse refresh and recovery with the schema 440 packet.
- 437 adds pickup slots and depot status to current capacity. Check
  missing, expired and zero values on the map and during assignment.
  A visitor gets illustrative readings from managed examples only.
- 438 exposes the reservation deadline only to its authorized team.
  Recheck holds and expiry. Keep reservation enforcement on rollback.
- 439 adds private shifts for reserved vehicles, current-driver replies,
  and activity alerts. Test a batch spanning partners, a changed driver,
  early release and assignment from an active plan. Remove plan entry
  points and commands together on rollback and retain private history.
- 440 optimizes the existing provider capacity read. Rehearse on the
  exact preceding function definition. Compare projections for owners
  and drivers before and after reassignment. Restore the previous function
  definition and access settings if its output changes unexpectedly.
- New drafts with pickup hours require a pickup day. Ship the matching
  web and mobile validation. Older clients sending a dayless timed pickup
  will receive an input error. Previously accepted times remain legible.
  Verify interrupted shipments both before collection and after loading.
  The vehicle timetable must stay separate from shipment promises.
- 401–403 cover private stops and staff dispatch.
- 404 and 406–410 cover dedication, GPS monitoring, private staff decisions,
  recovery checks, trip evidence freshness and manager tasks. Check the
  continuity switch, scheduler and both review queues before taking offers.
- 405 stores delivery order and instructions independently of proof and
  customer links. 411 limits group filtering to current vehicle grants.
- 412 and 415 bind work hours and shipment checks to separate phone
  permissions. 413 and 414 separate private records from requests for staff
  review. Drain prior strict API readers before changing response shapes.
  Stage compatible readers and apply the migrations in sequence before
  enabling writes. Check both legacy and version 2 reads, old GPS receipts,
  fresh permissions, loss of consent and queues. Rehearse installed phone
  reporting and the scheduled worker with controlled devices before enabling
  `LOADGISTIC_TRACKING_CONTINUITY_ENABLED`. Keep driver revocation available
  on rollback. Preserve the database evidence and review policy.
- Embedded tracking remains disabled without an explicit list of trusted
  origins. Use the [widget handoff](TRACKING_WIDGET.md). Exercise the
  nested site, fallback and revocation before enabling each host. To
  withdraw embedding, remove the allowed origins and redeploy. Keep
  ordinary private tracking links available.

Before rollback, stop new proposals and check active commitments with
both parties. Preserve agreements, outstanding assignments, reviews,
delivery evidence, access history and grants. A client rollback alone
cannot release a vehicle or reverse a staff decision.

Check owner and staff sessions, access after revocation, transporter handoff,
private stop redaction and same-city tracking on both clients. Existing
clients still send city-only commands. Their sessions need no backfill.
Deploy the database before enabling the new forms. A client rollback should
retain the database guards and all private snapshots.

## December 30 — PR 66 follow-up for web and Android 1.4.5 (21)

The December 29 decisions still apply. Reconcile against the previous
PR head `b75d0e7d` and main `d67c0dfe`. Older worktrees and Android
packages are historical. Keep migrations 365–400 together. Keep private
reviewers, live reporters and customer records out of the example refresh.
Check newly eligible Solo vehicles and their partner grants on a current
restore before cutover. Keep the separate directory import outside the
refresh until there is an exact roster and recovery plan.

Do not leave a previous deployment able to serve the old public directory.
Stage the replacement web build before applying 400. Keep the server change
and the five permission withdrawals together at cutover. Check anonymous,
signed-in and opted-out access, including the previous deployment URL. A
rollback must retain these restrictions. Android 20 makes anonymous requests
for some signed-in screens. Direct testers to the updated app or web for
member discovery while Play distributes the update.

The tracking overview now distinguishes a pending shipment from a request
sent to a transporter. Terminal shipments have no next step. Self-managed
drivers can tell which reviews are optional. The platform team list names
unassigned staff and the account detail uses the signed-in profile label.
None of these changes grants permissions. The local example refresh covers
the marketplace and the logistics directory.

Recheck the Android export against the new lockfile. The updates to
minimatch, node-forge and ua-parser-js and two transitive dependencies
preserve the runtime exclusion checks. Repeat the signed-in Play captures,
including Tracking, and verify the store description against the new link
rules. No earlier package or approval packet identifies this candidate.

## December 29 — Verification for customer links and Solo vehicles

This change supersedes the December 14 first-vehicle proof rule for Solo
Owner Operators. Only the first active vehicle personally driven by its
owner may qualify without proof. Display Unverified vehicle. Require current
vehicle authority for any additional vehicle and for Multi Fleet Operators.
Self-Managed Drivers retain one active vehicle including drafts. Vehicle
sharing still needs its normal visibility, grant and assignment checks.

Require current verification of all three logistics team documents for
new customer links, including a shipment handed off by a transporter or
a request awaiting a vehicle. Preserve receipt, existing jobs, valid links,
revocation, driver permissions and the separate three-vehicle fleet rule.

Qualify migrations 398 and 399 with the earlier release changes. Check the
exact newly eligible vehicles and existing grants before cutover. Recheck
the scoped refresh on schema 399. The earlier web approval packet and
unsigned Android 21 bundle do not cover this revision. Prepare a new
artifact and repeat affected Play-installed and listing checks before release.

## December 28 — Dispatch controls on Android

The local Android check after 84eaf124 exposed a sizing regression in guest
Dispatch. Search and Filter need their label widths on the guest map.
The signed-in team map shares the same row with saved lanes. Keep the
compact sidebar spacing, web runtime, example scope and migrations unchanged.
Recheck both toolbar states on Android and package only the corrected source.

## December 28 — PR 66 browser corrections

The December 27 menu order and spacing still apply. Keep the ordinary
divider between resources and downloads at every desktop height. The
browser release checks cover visitor, logistics, fleet, driver, support
and admin access. They also cover keyboard focus and a narrow tablet menu.

For the delivery email, a logistics team with Tracking permission opens
business Tracking directly. Personal recipients retain personal Tracking.
The email carries no bearer token and does not grant workspace access.
Verify the recipient's session and team when checking the return path.

The first Android 21 bundle predates fixes to mobile filter placement
and private vehicle labels. Exclude it from signing and upload. Reconcile
the corrected source before packaging again. Recheck the browser flows
and required CI on the new head. These corrections do not expand the
database, example refresh or distribution scope.

## December 27 — navigation, verification and release scope

The owner clarified that downloads follow the resources group immediately.
Use the normal divider spacing on tall screens. Keep the work, account and
support items first for each role. The owner requested a production web
release and Android distribution to the existing Internal and Closed Alpha
tracks after verification. Keep Google Play public distribution unchanged.

PR #66 includes migrations 365–397. Match the approved migration packet
and fresh backup to the hosted ledger before writes. Keep the two private
reviewers and active reporting vehicles out of the example refresh.
The twelve directory additions remain local until separately reviewed for
hosted provisioning. Recheck the final Play-installed build before
replacing listing images or advancing the second track.

## December 26 — account entry, email codes and preview speed

The owner removed the signup link from the shared introduction. This replaces
the December 25 inline link on all six guest workspaces. Keep distinct
**Sign in** and **Sign up** actions in the public header on web and Expo.
Sign up selects the audience. The form still offers the other choice.
In onboarding, check the verified identity before showing the chooser and
hide guest actions. Keep carrier invitations and customer tracking on their
original access paths. Never infer a role from an audience parameter.

Validate an invalid code, delivery refusal, a real code received in the local
inbox, both role choices, expired state, sign-out and denied token reuse.
Check origin and workspace boundaries, including migration 395 below.
The development compiler changes only local preview startup. Keep web, Android,
Auth settings and any production data changes under their existing release
reviews. No previous exact release approval covers this working tree.

## December 24 — partner workflow in six public views

The Logistics Teams preview now includes Manage partners between Discovery
and Dispatch. The Transporters preview places Manage partners between
Manage Fleet and Discover logistics providers. The same vehicle access
is visible from each side. Account signup starts with a role choice.
Logistics teams use Assign shipment for a request. Transporters keep
Start Tracking for agreed loads. Check the return from Vehicle sharing to
the selected vehicle on the filtered fleet map. This supersedes
the four-view layout of December 21. Keep Manage partners separate for
signed-in accounts, retain actual connection checks on profiles and keep
per-vehicle access independent. Do not infer permissions from an origin link.
Verify both member roles before the public journey.

Local changes only. The example roster endpoint depends on the existing
capacity and owner-document functions. This interface adds no new migration.
For release, verify the managed counts against Dispatch, sign-out, withdrawn
and pending connections, blocked examples, partner-specific sharing and
the installed app on both Play testing tracks. Recheck listing screenshots.
If rolling back, restore the previous compatible web and app clients before
removing the example roster endpoint. Existing grants need no conversion.

## December 21 — two audiences, four tasks

This replaces the December 20 programme decision. The earlier migrations
remain in order for existing installations. In an isolated rehearsal, stop
old programme jobs and callers, then apply 375 and 376 before serving the
new application. Do not run the December 20 publishing steps. Check for
stale clients, obsolete cache entries, grants, staff access and directory
visibility. The old mobile endpoint returns 410 without data or caching.
Only a database owner can recover the archived records. Run the matching
rollback files in descending order with the compatible app version before
allowing any previous callers. Check the restored triggers, grants and staff
access. Neither rollback changes directory accounts.

Local only. The 12 directory additions use the local fixture provisioner.
A hosted release needs a reviewed record list and rollback for any data
refresh. Recheck the Play listing for obsolete navigation, screens or
claims with the signed build before release. No Android upload, CI run,
production migration or external messaging is part of this local review.

## December 20 — record badges, mobile layouts and TikTok LIVE

Local follow-up after 371. Apply 372, 373 and 374 in sequence before the new
server. Confirm the guest programme uses managed profiles, both account
directory versions respect listing visibility before totals, and private
dispatch search returns badges without widening vehicle access. Run the
transactional checks in `tests/sql/partner-directory-visibility.sql` with
local fixtures. Verify the original directory response on an older app.
For recovery restore compatible clients and server, review each audience gate,
then rehearse SQL rollbacks in reverse order on a restored copy. Keep private
records protected throughout.

The five signed-in Android frames and English copy are candidate review
material. Capture the approved Play-installed build before publishing new
media. Web, database, Android and store changes need a new release review.

## December 20 — member profiles and Featured transporters

The previous entry covers 365–368. Apply 369–371 next, before the candidate
server. These add audience-aware profile and media reads, a service-only
workspace context including the owner-derived example flag, and a demo phone
search restriction. The older workspace RPC remains valid. Verify real and
sample handles, alternate URLs, hidden examples, expired sessions, sign-out,
image reads, sitemap, both Tracking menus, programme dates and sponsors.
Check detection of missing or withdrawn profiles from installed apps. Remove
obsolete profile responses from edge caches and request a crawl refresh
where appropriate. Old external copies may outlive the change.

For recovery restore a compatible application first. Retain the audience
protections during rollback. Rehearse the matching SQL rollbacks in reverse
order on a backup. Avoid reopening real guest access through older clients.
No hosted data or publication action is included in this local check.

## December 20 — private customer links and audience menus

The local candidate spans migrations 365–368 in order. Preflight 366 on a
restorable copy. Check terminal link counts, role grants, current partner
access and older mobile clients. Rehearse completion, cancellation, expiry,
single-link revocation and the permanent customer cutoff on separate test
shipments. Confirm that private data clears on recheck and the internal
shipment remains available. Roll back clients first and retain the database
cutoff so closed credentials cannot reopen. Review visitor navigation,
tracking and the fleet screenshots in both Play tracks before release.
Migrations 367 and 368 enforce transporter and vehicle authorization and
separate real and example relationships. Before a hosted release, audit
pending requests, older sharing grants, staff test fixtures and mixed pairs.
Exercise inbound and outbound invitations and connection decisions. Check
authorized ongoing shipments after removing a share and after disconnecting.
Keep the database protections in force during a client rollback.
No publication or hosted migration has been performed for this scope.

## December 20 — transporter roles and vehicle sharing

Local web and mobile follow-up. Single Owner Operator and Self-Managed Driver
open the one-vehicle reporting map in the demo. Multi Fleet Operator retains
the roster and fleet map. Keep sample edits in memory, gate writes at sign-in
and keep connection management in Manage partners. Check first vehicle setup,
driver permissions, sharing for the selected vehicle and retired links. Review
the role picker and both map layouts against the Play listing before release.
This change adds no migration or production action.

## December 18 — fleet maps and demo directories

Local implementation for web and mobile. Visitors explore managed directory
examples and a fictional fleet. Members discover eligible real accounts with
optional examples. No private operational records are generated at signup.
The default fleet map supersedes the old list-first fleet entry. Preserve the
single-vehicle reporting home and all owner-only controls. Check the directory
migration and inverse, signed-out and member scope, phone sheet and desktop
roster, plus Play listing screenshots before a future release. Earlier release
approvals apply to their recorded versions.

Coordinate migration 365 with the web and Android updates. Android code 20
sends anonymous Discovery requests even from signed-in accounts. Those clients
will see only the demo directory after the server switches. Verify member lookup
with the new build and keep existing private grants intact during rollout.

## December 15 — public transporter workspace and launch language release

Release the public transporter workspace, owner-published logistics directory and
four-language copy and email update from the current follow-up to PR 64. Keep the
three illustrative transporter roles in the public preview. Operational changes
require sign-in. Search the directory by published business name, handle or
optional public phone. Keep directory data owner-controlled and exclude private
workspaces, review workspaces and unpublished details. Transporter connection
requests use the existing approval flow. Preserve public shipment Tracking and
prior Android app links. Use **transporter** for the carrier role and
**logistics provider** for the business arranging freight.

Migration 364 defaults existing profiles to private. Any initial publication
must be individually scoped to operator-managed example logistics profiles.
Keep Capacity and marketplace simulators disabled. Confirm the exact managed
example refresh and local and hosted readback separately. Update only the three
changed hosted Auth templates, with their existing required approval, rollback
and delivery checks. Application mail and Auth use one code or link with brief
instructions in English, Amharic, Afaan Oromo and Somali.

The owner requested web and Android deployment. Qualify the protected web gate
and Android 1.4.4/code 20 from the same source. Use local Android packaging and
the existing Internal and Closed Alpha cohorts. Preserve Ethiopia and the United
States on Closed Alpha. Compare the actual listing with the new navigation and
screens before submission. Prior Android 19 and PR 64 approvals apply only to
their recorded release. Bind the current publication and signing approvals to
the exact candidate and reviewed artifacts.

## December 15 — Discovery layout, example controls and pilot release

On desktop, keep the map around two thirds of the Discovery workspace and
align the result, overview and vehicle panels with the map. On phone, keep
Results and Details as deliberate steps. Preserve filters, camera and selection
on return. The full transporter profile has its own embedded map layout.

Keep private Practice and marketplace profiles independently dismissible.
Practice is an illustration tied to the current role and creates no operational
data. Hiding example profiles changes browsing preferences while preserving
existing relationships and records.

Release the accumulated candidate with migrations 346–363, the exact reviewed
managed example refresh and the private Play reviewer continuity check. Verify
the existing production cohort before writing. An isolated preflight found 76
managed fleet examples and two private reviewer vehicles without the authority
required by the new projection. Use the exact example-fleet enrollment for
public previews. The authorized Play reviewers can use the existing private
vehicles to exercise synthetic shipments without adding ownership badges. The
normal authority rules govern real shipment work. Submitted Android code and the shared
listing must agree. Use the existing Internal and Closed Alpha cohorts and keep
Ethiopia and the United States on Closed Alpha.

Load the active fleet and assignment results a page at a time in PostgreSQL.
Web and Android keep the full roster count without sending the full rows to
the list. Use bounded personal/provider Request history on web and bounded
business document history in the current clients. Keep authorization and
exact document readback across every page. Preserve handset compatibility
through the existing API defaults during rollout.

Public transporter profiles show the published story and video poster. Long
stories have a short excerpt and a focused full-story action. Playback is
explicit and closes back to the poster. Account documents and detailed ratings
stay in their own tasks.

## December 14 — transporter and vehicle details in Discovery

The transporter overview contains the base city, reviewed account documents,
connected logistics providers and delivery history. A selected vehicle shows
its own identity, preferred coverage and reviewed vehicle documents. The
transporter’s name above the vehicle returns to the overview and the fleet list.
The full public profile keeps its own account overview above the vehicle map.

## December 14 — one active vehicle for Self-Managed Driver

A Self-Managed Driver can register and keep one active vehicle at a time.
Draft vehicles count. They can retire it and register a replacement or
restore a historical vehicle once the slot is clear. Existing unfinished
Tracking prevents retirement and the old record stays available after a
replacement. The one-active-assignment rule still applies to every driver.
Single Owner Operator and Multi Fleet Operator retain their existing roster
workflow and vehicle-specific proof rules. Migration 357 applies the
single-vehicle limit at the database. Its preflight identifies legacy accounts
that need their active roster resolved before the migration can apply.

## December 14 — transporter types and vehicle-specific visibility

Transporter signup records Multi Fleet Operator, Single Owner Operator or
Self-Managed Driver. Fleet employees keep their assigned Driver role. Use the
saved type on Discovery, Dispatch, public profiles, connections and staff
workspaces. Existing personal accounts keep their identifiers. Where the old
signup collapsed the two personal types, an approved owner-operator application
or a declared owned/financed vehicle identifies the historical owner-operated
account. A declared use basis never counts as proof.

Every Multi Fleet Operator and Single Owner Operator vehicle requires reviewed
ownership or permission before Discovery or partner access can show it. A
Self-Managed Driver can share their one active vehicle under the normal
sharing rules. The selected account type remains stable as an owner manages
vehicles privately. A lapse
pauses external access and blocks new or still-pending Dispatch Tracking
agreements, while keeping agreed Tracking and historical records.

The local example refresh uses explicitly fictional proof. Hosted synthetic
examples and private Play reviewer grants need exact production readback before
this scope can be released. Migrations 351–356 are part of the candidate.

## December 14 — retire standalone shipper workspaces and keep the phone map visible

The two customer account audiences are Logistics providers and Transporters.
The production inventory found two SHIPPER business workspaces. Both match
synthetic cohorts, one managed example and one private Play review workspace.
Prepare their exact retirement for owner review. Keep historical records and
recipient access. Existing internal profile roles continue to support logistics
owners and team members. Migration 350 rejects new standalone SHIPPER and
RECEIVER business workspaces at the database command boundary. The seeded local
second network becomes a logistics workspace with its existing links and history.

When a phone map cannot separate a cluster by zooming, show a compact group
summary with View list. Keep existing pin separation and the map visible while
previewing. The expanded list and Back preserve the selected group and camera.
The desktop Discovery results panel remains available alongside the map.

These changes extend the unshipped PR 64 candidate. Requalify the specific
source, hosted scope and Android artifact before any release action.

## December 13 — two public audiences and logistics registration

The owner chose Logistics providers and Transporters for acquisition. Use the
plain label **Logistics providers** with brokers, freight forwarders and 3PLs as
examples. Describe self-managed drivers and owner-operators individually under
the independent transporter audience. Keep Fleet operators distinct. The words
used to describe independent work do not prove vehicle ownership or change
the existing fleet authority rules.

New signup offers one logistics workspace form. Retire the new enterprise
creation choice. Keep existing enterprise workspaces, invitations, Tracking,
recipient access and private grants. Preserve the stored dispatch capability
kind and existing response shape for older mobile clients. Migration 349
records explicit logistics registration separately and binds the business
licence review to that class. The actual owner ID, qualifying business licence
and proof of business location remain required. Existing broker evidence and
workspace identities retain their original meaning. Exercise new creation,
legacy enterprise access and denied unsupported creation before packaging.

## December 13 — audience copy and private practice release

The owner asked to release the accumulated clarity changes with a stronger
message for brokers, shippers, fleet operators and independent drivers. Use
truck for actual trucks, cargo van for that configuration, and trucks and vans
when describing the mixed fleet. Keep vehicle for shared controls, search and
records that apply to every configuration. Keep **Dispatch Vehicles** and the
public/private distinction consistent across clients.

New customer accounts should have relevant practice records to explore before
adding their own data. Practice stays in a private workspace, with a separate
account control to dismiss it. Marketplace examples and **Hide example accounts**
retain their existing purpose. Practice must not create real vehicles, capacity,
location reports, partners, invitations, shipments, reviews or notifications.
Business document approvals and fleet authority rules continue to apply to live
operations. Verify signed-out and cross-account boundaries with ordinary accounts.

The owner added a loading-state review before packaging. Use content-shaped
placeholders for initial pages and panels. Preserve the existing navigation,
search and return controls wherever their state is known. A map already in view
keeps its map during a refresh. Pending saves, searches and permission requests
use the progress treatment appropriate to that action. Verify transitions from
loading to data, empty and retry states, including a narrow phone.

Release the complete candidate through the protected web workflow and a locally
packaged Android build. Use Internal testing followed by Closed Alpha for the
existing external tester cohort in Ethiopia and the United States. Keep current
Closed enrollment intact. Recheck the shared Play listing and replace captures
where the depicted UI changed. Record the exact source, schema changes, example
data scope, signed bundle checksum, local/CI/device evidence and rollback before
production execution. Earlier exact approvals cover their recorded releases.

## December 13 — full copy and visual review extension

The owner requested app-wide text and visual review, including hidden feedback,
all supported languages and all roles. Keep the previous clarity changes in
the same local cohort. The [full review](FULL_EXPERIENCE_AUDIT_20261213.md)
records source inventory separately from actual browser/Expo task evidence.
New wording distinguishes email verification from document review, future space
estimates from confirmed reservations, private signals from public basic
listings, duty from free space, and document submission from approval. Mobile
staff rows and focused route readers retain all actions with clearer hierarchy.
Extend localization checks to the common corrective-error registry, not only
literal screen labels. Local qualification includes the full 2,281-case web
gate, the 796-case native suite and multilingual browser/Expo task replays.
The local production-mode web compilation does not deploy an application.
No hosted write, CI, signed Android build or publication authority is added.

## December 13 — sign-in, public graphics and phone map choice

Extend the unreleased clarity/About batch with the owner's current requests:
polished sign-in, region-appropriate believable vehicle artwork, public-page
structure, performance/bug/language review, and a phone map that does not lose
most of its space to a selected provider's panel. Preserve the prior current
route/one future route, optional transporter documents, mandatory business-owner
documents, camera proof and Tracking/privacy decisions.

Phone Discovery/Dispatch work is choice-based: keep the map available, make full
results/details a deliberate task, and retain filters, selected vehicle/provider,
nested return context and camera. Desktop panes remain task companions. Do not
rename a provider search as a complete vehicle list or invent unfiltered results.
The existing idle phone maps already hide their overview lists; the confirmed
space loss is in selected/expanded states.

Artwork uses the conventional 4×2 cab-over stake-body configuration offered in
the pilot market, with closed bodywork, a secured tarp and devices facing users.
The scene remains region-neutral in public copy. Inspect full images and every
active crop. Use optimized replacements for the existing large static public
backgrounds without changing their actions.

The initial mocked Capacity scan issue was ruled out by the installed SQL's
trusted-example predicate; no repair is warranted for that hypothesis.
Measured directory identity work is a real performance target. Migration 347
prefilters cheap existing eligibility candidates before the unchanged authority
check, preserving results/order, private/moderation denials and pagination.
Only local qualification is authorized. Hosted schema remains 345.

The focused phone Search task also exposed a misplaced map-only location action.
It moves to the visible map controls with translated action/feedback text; the
explicit permission, retry, local exact fix and obscured nearby filter contracts
remain unchanged. Installed Android hardware Back remains owned by the existing
focused-screen handlers; no parallel Back framework is added.

Phone Search excludes its covered map controls from keyboard and accessibility
interaction, restores trigger focus, and keeps the map mounted. Viewer-location
controls belong to exploration; they must leave the selected vehicle exit clear
and restore their retained feedback on return. The actual intercepted-exit
regression has an action trace and needs the original camera/return replay.
Verified transporter setup also suppresses its redundant guest Sign in action
after the existing identity guard, without granting an inactive workspace access.

The next Android release must recheck published Play screenshots against the
changed phone Discovery/Dispatch and sign-in views, using the exact installed
artifact before store publication. This task prepares source and local evidence;
it does not reuse Android 18's native acceptance for changed JavaScript/assets.

Local qualification is complete: 2,270 root unit cases, 789 mobile cases,
strict web/mobile typing, mobile lint, 1,090 explicit native translations,
production-mode web compilation and the selected browser matrix. All 143 active
managed examples have fresh latest reports and at most one future route, with
an idempotent second startup. The standalone nine-request API probe passed;
these local timings do not establish hosted capacity. The review preserves
initial failed attempts, exact repairs, source boundaries and Android limits.

See [the December 13 review](READINESS_REVIEW_20261213.md). No exact new source,
signed Android artifact or production change is approved by this task. No merge,
CI, release build/upload or deployment should be inferred from local completion.

## December 12 — About and signup polish added to the local candidate

The owner requested a stronger, truthful About narrative for shipment owners,
independent drivers and fleet operators, improved signup graphics, and explicit
inspection of all graphics. This extends the local clarity batch below; it does
not replace it or authorize publication. Four benefit cards per audience now
separate the main story from sharing/setup details. Signup keeps its real role
selection and verification flow. A confirmed business-signup recovery defect is
fixed: choosing another email preserves the business audience.

The first generated scene was rejected for incorrect devices and implausible
loading. The replacement has full-image and rendered-crop review, no invented
UI or metrics, and optimized web/native assets. The permanent graphic-review
rule is in AGENTS.md. Verification and remaining limits are recorded in
[the About/signup review](ABOUT_SIGNUP_REVIEW_20261212.md). Prior migration 346,
local recovery fixes and all earlier release boundaries remain unchanged.

## December 12 — local clarity review; no new release authorized

Current local branch: `fix/clarity-workflow-review-20261212`, from main
`5cd7025e5923c2390749139abc9874269b13516e`. The owner's current request is to
find and fix confusion, language, presentation and functional defects across
roles. Preserve finalized workflows and permission boundaries; this is not a
redesign. See [the task and verification record](CLARITY_REVIEW_20261212.md).

Included: natural and consistent task wording in all four catalogs; shared
generated location labels; truthful route legends; draft and confirmed-read
recovery on Account, Support, preferred coverage, fleet actions and shipment
updates; selected city validation; and Admin record return context. Migration
346 prevents a fresh permitted browser fix from inheriting disconnected native
phone provenance. Local SQL apply, inverse, permission and sibling regressions
passed. There is no historical proof backfill and no hosted 346 write.

Previous release reconciliation: the December 11 closeout records candidate
`714964cd` merged to main/live `5cd7025e`, with identical trees, schema 345,
Netlify `6b1b9e5b7976673aee4d6cb9`, and Play Internal 1.4.2/code 18 accepted.
The same bundle was submitted to Closed Alpha. A refreshed, visible December 12
Play observation confirms 18 **Available to selected testers**, released December 11.
Ethiopia/United States and the existing 12-person allowlist were retained;
enrollment count was not established. No upload, review submission, notification,
example refresh or production migration from that completed rollout should be
replayed. The December 10 preparation notes below are historical.

This batch has no signed artifact, CI run, production write or new release
approval. Qualify changed web and Expo tasks before the full gates; request an
exact new release approval only after the reviewable candidate is ready.

## December 10 — corrective code 18 replaces the unfinished code 17 rollout

The latest finalized scope includes returning-phone recovery. Live/main stay
`81a4b086`, deploy `6b1ac3d4ffda0dd0e856c1e4`, locked at schema 344. Code 17 from
`7e4bc457` is available on Internal and passed actual Play installer/certificate/
Hermes and the approved private Expo delivery/tray/tap check. Closed stays 16.
The exact-payload QA17 stationary/moving background GPS and fresh-camera checks
passed; actual returning-phone reporting on Play 17 failed. These are distinct
observations. Do not claim Play 17 GPS acceptance or promote it as the final batch.

An ordinary same-phone Auth-session renewal A→B followed by B's normal release
reproduces the historic SUPERSEDED guard rejecting that phone's fresh valid login.
It is not a QA-only condition. Version metadata is prepared as 1.4.2/code 18 after
the refreshed Play inventory confirmed a maximum of 17. Combine the following
in the corrective release. The unsigned local code 18 build is qualified; final
signing, new PR/full CI, exact18/345 approval and publication remain pending.

| Corrective item | Scope and completion boundary |
| --- | --- |
| Native recovery | HTTP 409 identifies a verified phone conflict. A focused **Connect this phone** confirmation scopes explicit recovery to the signed-in actor and selected eligible vehicle. Background/automatic registration cannot take over. Preserve cancellation, foreground/permission checks and truthful partial outcomes. |
| Database345 | Use latest unambiguous same-installation history for the historic fence; timestamp ties fail closed. Preserve Auth/session/secret, assignment, current-phone locks, lease/revision/Tracking checks, function identity/grants and retained observations. Isolated SQL failure/recovery/inverse/security regressions passed; production345 is not applied. The selected release-generation compiler requires schema345 before refreshing the approved examples. |
| Presentation | Existing blue-palette recovery banner, short error/retry and focused phone confirmation only; no broader redesign. Published screenshots retain code 16 provenance, with new installed parity review where affected. |
| Source and approval | PR62 is unmerged and will be superseded. Its duplicate attempt 2 was cancelled for defect supersession, not passed. Finish the full new `fix/**` PR CI before release; normal separate main CI remains required. Existing17 approval does not authorize18 or345. Existing local signing permission is preparation authority, not new upload authority. |
| Delivery order | Exact new source/artifact/SQL/backup/recovery review, normal merge/main CI, qualified web/API and guarded345 rollout, then Internal 18 upgrade and returning-phone reconnect acceptance. Use the same qualified bundle for Closed Alpha; preserve Ethiopia/US, roster and uninterrupted Closed enrollment. |
| Data and limits | The same approved 145-example scope persists separately. Refresh only after native tests are quiescent using new protected capture/SQL/seal/rehearsal/drift guards. Never fake freshness or overwrite phone/GPS observations. Normal A/B cleanup passed; both owned QA emulators are off and Play app data is preserved for the repro. Physical/OEM/battery and new-binary acceptance remain unproven. |

Local unsigned18 qualification passed in 26m 7s for four ABIs: 341 authored runtime
sources, 43 routes, four generated entries, and 50 packaged 64-bit ELF libraries with 16KB alignment and a
zipaligned derived QA APK. Actual QA18 A foreground/background-after-Home passed;
B's 409/Cancel held a distinct 20km draft for over 60 seconds with saved 10km
unchanged. Explicit B confirmation saved 20km and revoked A; A's ordinary retry
was denied without a saved change. B background privacy passed at
`2026-12-11T05:11:10.812Z`, with 20km Capacity and separate 10km Tracking permission
(`.local/qa18-prep/B_PRIVACY_OBSERVATION_3.actual.json`). Both isolated SQL proof
sets and owned-container cleanup passed, including atomic ledger/inverse guards.
Normal A/B signout, lease/service cleanup and owned emulator shutdown passed. These local QA-derived installed checks
are distinct from pending Play18 acceptance and reused17 push/camera/screenshots.

Seven nonlocation simulator lanes remain off and GPS motion remains on. The
future example-only marketing staff role stays deferred. Earlier17-preparation,
web-pending and held-work entries below are historical; use this scope for the
next pre-build reconciliation. Capture actual final evidence before claiming
closure rather than treating a written plan as a completed migration or release.


## December 10 — earlier approved web closeout and code17 scope

Latest owner decision after web completion: finish everything requested,
including mobile. This resumes the held Android GPS correction; the earlier
instructions to hold it for the next mobile batch no longer mean stop work.
The completed web source is `81a4b086` (owner-approved PR61 head `02ddd1a3`,
identical tree), published/locked Netlify deploy `6b1ac3d4ffda0dd0e856c1e4`.
Separate main CI 48571458976 passed all 16 jobs, normal promotion 48579529985
passed, and security 48572913138 passed. Canonical public/private and actual
desktop/phone readbacks completed. The detailed closeout is in the operator
checkout at `.local/post-release-readiness-20261210-main81a4/RELEASE_CLOSEOUT.json`
and [PR61](https://github.com/falmata-tech/loadgistic/pull/61).

The same approved 145-example cohort was refreshed and verified at schema 344:
144 reports refreshed, one protected inactive retained, two private reviewers
isolated; rollback equality, apply and repeat readbacks passed. Seven nonlocation
simulators remain off and GPS motion remains on. The first packet stopped during
a transient provider login 502 before SQL/apply. Its evidence is unchanged; one
explicitly reviewed new packet completed. This is no broader account enrollment,
control change or data-simulator restart.

| Mobile item | Current scope and completion condition |
| --- | --- |
| Android background source | Apply only the held `0108a4ee` correction to the current baseline: Android High accuracy, iOS Balanced, unchanged consent, privacy radius, source timestamps, cadence, cooldown and lease fences. Qualify actual installed background delivery and cleanup before claiming behavior. |
| Version and artifact | Play Console confirms code 16 is the latest uploaded version; use 1.4.1/code 17. Complete source/mobile gates before local packaging and signing. Bind the final release to the actual commit, version and artifact hash. |
| Testing tracks | Upload the qualified artifact to Internal and reuse that same Play bundle for selected Closed Alpha; keep Ethiopia/US and the established allowlists. Protect continuous Closed enrollment: moving an enrolled account to Internal can interrupt its Closed test. |
| Store presentation | The December10 descriptions, branded graphic and four corrected screenshots are published in Console. Review their parity against the new installed candidate; update only assets affected by a real screen change. Console publication and tester-facing availability need separate readbacks. |
| Evidence limits | Code 16 push/camera checks do not establish code 17 behavior. GPS-only background delivery on the new candidate remains unproven. Emulator acceptance cannot establish physical reception, battery life or OEM policies. No new Android artifact or track publication is claimed yet. |

Earlier pending web-release and held-mobile entries below are historical states.
Do not merge the held branch's superseded listing drafts over the current published
assets. Reconcile the final mobile inputs and remaining owner decisions before
builds and full release CI; preserve exact-source approval and publication gates.


## December 10 — follow-up after the approved cleanup's main gate

The owner approved e6136877 and PR58 merged as 4aebe035 without a tree change.
Main run 48480967305 failed an initial Capacity API precondition; its single
controlled failed-job retry passed that case and failed Tracking after a locale
switch. Publication stays locked to 91780f17; no further retry or gate exception
is authorized by this follow-up.

The new candidate changes tests/CI diagnostics only: wait for language commitment
before locale-sensitive Tracking helpers, separate Capacity API preconditions,
retain only fixed sanitized request method/reason and add a four-case focused
desktop/phone check before broad CI. Controlled stale-locale reproduction fails
before the fix and passes after it; final normal Tracking and Capacity cases
each pass2/2. Original CI causality for both failures remains bounded by the
retained evidence. No app, API, schema, credentials, locks or native build input
changes are included. See current PROGRESS and issue60.

Completed hosted refresh 344 (145 existing identities; 144 new current reports;
one preserved inactive; two private reviewers) remains separate. No reapply or
new generation is part of this test repair. Source approval must be refreshed
for the final immutable candidate under the existing owner-only release rule.

The owner's Play listing/graphic request is prepared on the held mobile branch
at d6ba5e0f, together with the previously held GPS-only accuracy correction.
That branch records the actual listing comparison, one screenshot styling
replacement, proposed text and a branded 1024 × 500 feature graphic. No store edit,
review submission or Android rebuild/upload occurred. Keep this work for the
owner's next mobile batch; it is outside the web-only test candidate.

## December 10 — exact unused SVG CSS dependency disposition

PR58 mobile tests and Android export passed, then the fresh audit failed on three
newly expanded css-what advisories. The narrow follow-up reviews only those IDs
at the existing single 6.2.2 lock path, requiring absence of any css-what module
from the actual Android export. It reports this unused optional react-native-svg
CSS path separately from tooling, keeps raw findings and unknown/runtime denial,
and changes no dependency, lockfile or app runtime input. See NR-93 in the
[security register](../SECURITY_REGRESSION_REGISTER.md). This is a source/audit
qualification change; the separate GPS High-accuracy branch and owner's next
mobile packaging batch remain separate. No AAB, signing, upload or device
qualification is implied.

Local qualification passes all 750 mobile tests without skips, native types,
full lint, 1,080 strict translation checks and the actual Android Metro export.
Its 3,843-source map excludes css-what, css-select and the SVG CSS entry. The
fresh audit's nine raw findings remain visible; the bounded disposition passes.
Workflow syntax and spec links pass. Final exact-source CI remains separate.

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

Keep this record current for the active release. Use the available conversation, owner decisions, specs, and release receipts to reconstruct intent. Never treat an older prompt or an interrupted implementation as the final decision. Use plain language and link to the exact work or evidence. Keep credentials, tester identities, private data, and session details in protected operator records.

## Before the first release build

1. Record new requests and material changes of direction as the owner makes them. Retain the earlier decision when it explains why an item was withdrawn or replaced. Link existing specs and PRs instead of copying a transcript.
2. At the start of release work and after a handoff or context compaction, reread the available owner prompts in order. Compare the latest decision for each affected workflow with this record, related branches, and unfinished receipts. Record any missing work, superseded instructions, or limits in the available history. Resume incomplete work from its last verified state.
3. Before starting a web production build, an Android test or production release bundle, or the full release CI run, check current remote refs, local branches and active worktrees for related work. Compare the final decisions with the exact planned commit, migrations, fixture scope, and web and Android build inputs. Include confirmed missing work in the candidate. When intent or release scope is unclear, ask a focused question and finish the independent checks before building.
4. Verify the affected role journeys and existing-record and permission-denied cases with focused checks. Exercise native-only behavior with a focused installed Android session during qualification.
   Reconcile existing browser assertions with changed labels, controls, and navigation. Run the affected specs on desktop and phone before a release build or the full release CI run.
   Keep a source-bound review receipt with the prompt reconciliation, actual visual checks, and remaining gaps. Reopen the check if a later request changes the candidate before a build or full CI run.
   Before full release CI, run the fixture import and the CI rollback SQL suites on a clean database when migrations or managed data changed. Refresh the dependency audits against the current registry and check the mobile audit with the exact Android export source map.
5. Before asking for approval, state what the release includes and what remains on a branch, partially delivered, deferred, withdrawn, or unverified. Bind approval to the exact candidate and scope. Distinguish local implementation, web publication, Android submission, and tester availability.
6. After publication, verify the actual web deploy, hosted data and tester track against the same record. Keep an open row until its agreed completion condition is met. Play review, enrollment, and installation have separate evidence. See the [web release procedure](NETLIFY_RELEASE_VERIFICATION.md) and [Play release procedure](GOOGLE_PLAY_SETUP.md).

## Current release baseline

As of December 9, 2026, the pilot source was merged in [PR #56](https://github.com/falmata-tech/loadgistic/pull/56) as `1ec213bfb2cb49b9b2dbd04fc0cf472fcfe6fda4`. The exact released source is its parent `91780f1791b96cfbc6e0636eb680b3e081873d11`; `production` still points there while the new protected-main CI run finishes. The released web deploy `6b1790393f5f217abe25ea7b` is published and locked at loadgistic.com. Canonical health is ready with no blockers, public pages load, and unauthenticated private API calls are denied. See `.local/release-20261206/WEB_B2_RELEASE_CLOSEOUT.json` in the operator checkout. Do not call the merge commit published until production ref and Netlify readbacks confirm it.

Hosted migrations 328–344 were applied and independently read back on December 8; schema version 344 and `ACTIVE_HEALTHY` were independently confirmed on December 9. Hosted Capacity, profile, business-sharing, team and duty controls are disabled; both Tracking demo controls are disarmed. Separate GPS motion is enabled. Existing Netlify cron wrappers can still wake but these nonlocation database lanes cannot advance. Remove unnecessary wakeups in a reviewed later release without restarting the data simulators. The attempted 145-vehicle example refresh was **not** committed: its compare-and-swap guard correctly rejected seven newer location observations. A fresh bounded capture and rehearsal is still needed after native reviewer testing ends. Preserve those live observations and every nonlocation guard. Existing example data remains; do not describe it as a completed release-time refresh.

Android 1.4.0/code 16 is active on Internal and was installed from Google Play with the expected signing certificate and executable bytes. On December 9 the same bundle was read back as **available to selected Closed Alpha testers**, with Ethiopia and the United States targeted and the existing Loadgistic 12-person list selected. Play-installed guest map, filters, and English/Afaan Oromo Tracking entry were checked. The saved reviewer session restored on the installed build; Android granted background location and notification permissions, and the driver's Phone location controls, notification inbox and fresh camera entry opened. Background GPS delivery, push delivery and submitted proof acceptance were not completed in the recorded session. See `.local/release-prep-20261206/mobile/release16/4e5801b42cd2/signing16/PLAY16_TRACK_PUBLICATION_RESULT.json` for the initial submission and the dated console readback in the operator checkout.

The exact PR-head CI run [47981685795](https://github.com/falmata-tech/loadgistic/actions/runs/47981685795) passed every required job. Protected-main run [48434069067](https://github.com/falmata-tech/loadgistic/actions/runs/48434069067) is the separate post-merge gate; record its terminal result before calling the ordinary promotion path restored. The daily security-advisor workflow had failed with `ADVISOR_READ_HTTP_401` because its prior seven-day token expired. The owner authorized replacement; a new Loadgistic-only seven-day token with Project Settings Read and Advisors Read was stored directly in the GitHub Actions secret. Manual monitor run [48436744259](https://github.com/falmata-tech/loadgistic/actions/runs/48436744259) passed both the advisor and anonymous Data API jobs. Renew that restricted token before its next expiry; never suppress the monitor.

The former `4d68dcde` web, schema 327 and Android code 15 entries below are historical preparation snapshots. Apply the release-scope and screenshot checks above to the next candidate, not to those old baselines.

### Historical baseline before the current publication

These earlier source, artifact and availability observations are retained for
traceability and do not describe the current baseline above.

- Web and main are `82a4a03`. The [main CI](https://github.com/falmata-tech/loadgistic/actions/runs/47399942801) passed all 16 jobs. The published web ID is `6b1310b21d3c3f42996a7fcd`. The hosted ledger is at 312. This release applied migrations 311 and 312 and refreshed the reviewed example scope.
- Android 1.3.1 (14) was produced locally from `741d02a`. Three web-only test files differ from `82a4a03`. The submitted signed bundle hash is `a42ddbf373652abddb45d997e375a87c74a1ebb5fa9c52c04fb8c0e745ba0f7d`. The December 4 Play Console check showed build 14 in review and build 12 active in Closed Alpha for Ethiopia and the United States. Confirm current availability before directing testers to install it.
- The marketing handoff and old script removal are separate from the released runtime. [PR #52](https://github.com/falmata-tech/loadgistic/pull/52)

## December 7 — current test-only follow-up

The executable product and reviewed hosted scope are unchanged. One controlled
`5f5edad` retry produced a different browser failure, so broad retries stopped.
Both original cases passed the measured `0de07998` diagnostic; their earlier
causes remain unproven. Current work hardens visible-camera and fleet-publication
checks, preserves real outcome/privacy assertions, and qualifies both phone and
desktop variants before final CI. No new Android build or generic owner approval
is required for unchanged executable inputs. The latest publication instruction
covers the known release; source/main CI, exact hosted operations, signing and
actual track availability remain separate gates. Earlier pending-approval text
below is retained as historical preparation, not a request to ask again.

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

Latest owner steering restores the agreed **Tracking ID** and **Tracking code**
manual entry. An opened shared link remains code-only. Tracking ID is the
privately issued opaque ID, not a public `LGT-…` shipment reference, and the ID
alone does not grant access. The correction is pinned in `9206255ec83f3d5dc476de8648933a4cd297689f`.
Six actual Chrome journeys, 31 focused root checks and full native qualification
(742 tests, zero skips, types, lint and 1,079 translations) pass. Installed
Android checks confirm English/Oromo Tracking ID/code and opened-link code-only
entry, with the original keyboard-avoidance layout, single footer, Go action,
quiet fresh-entry state and security boundaries. The owned emulator is closed.
The R5 qualification and cleanup receipts are in
`.local/release-prep-20261206/mobile/tracking-id-final-r5/` and
`.local/release-prep-20261206/mobile/dev16-r5-closeout.json`.
Prior `7b2ebbc5`/R4 results remain historical and do not establish final release
CI or signed/Play-byte qualification.

The superseded `7b2ebbc5` CI completed with 83 browser failures across eight
shards (635 passed, 98 project skips, zero flaky) and one failed Featured team
job. Operational proof, validation, container and mobile boundary jobs pass.
Confirmed obsolete task/navigation selectors and proof fixtures are being
repaired in one coordinated batch and replayed locally at the relevant desktop
and phone sizes. Preserve all actual authorization, persistence, privacy and
recovery assertions. Unreproduced or unclassified failures remain open; final
packaging and another full CI await resolution of the known findings.

The earlier guest-entry repair is pinned locally in
`40979fce4dbb5d91f95f29adf1de9e5f9d956d97`. Opening a fresh valid Tracking link displayed an incorrect access-ended
notice; the keyboard also covered **Open tracking**. The
visitor entry now measures keyboard avoidance locally and keeps one action
footer outside the scroller, with Go submitting the code. That checkpoint labeled
the input **Tracking link**: paste the copied link and enter its Tracking code. Existing
raw 43-character access tokens remain supported; the public `LGT-…` reference
is an identifier, not an access grant. Six focused web Chrome cases pass across
desktop and narrow/short phone sizes, including invalid access, retained drafts,
Somali text and the owner/provider/guest handoff. Native gates on that source pass
742 tests, types, lint and 1,079 translation keys; the canonical Android export
binds 291 authored inputs and digest
`ea73a3f7d3ce21904d40911882caf5ec1d18a11365204ed4bbb945ccaa8516d4`.
Actual Expo guest qualification passes at 320×450: one 50px Open action remains
above navigation, only the body scrolls, and the map accepts a real pointer
gesture without overflow. An invalid code returns401 and retains the draft;
correcting it and pressing Enter returns200 for the exact shipment, with exactly
two POSTs and normal Close behavior. The initial incorrect canvas-locator
diagnostic is retained. Installed Android on `40979fce` now separately passes:
the fresh link has no false ended-access notice; Open and the code remain clear
above the settled keyboard; invalid tap returns401 and preserves the draft;
corrected standard keyboard Go gives one200 for exact three-city completed shipment
`LGT-CA66A99D`. Oromo no-link fields and both footer actions fit above the IME:
Open occupies y=710–841 and Sign in y=873–1005, above the keyboard at y=1048.
The provided-link Open action also ends at y=966, above that IME. The primary
agent inspected English and Oromo empty-field images and the unfocused final
listing capture. Normal guest Close returns200; the original1080×2400/420 display
is restored, owned AVD/Metro/Expo processes exit0, and ADB has no remaining
device. The sealed receipt is
`.local/release-prep-20261206/mobile/dev16-r4-guest-device-qualification.json`
(SHA256 `c50962062e11f0e9c25d774b6180ee03477512087d0a7aa35182bac5ff705e16`),
with `dev16-r4-guest-closeout.json` binding the cleanup and screenshot manifest.
Installed runtime is `40979fce` on the unchanged `f4e9b63` debug carrier; actual
signed/Play-byte qualification remains separate.

The test-only descendant `c5d55205564b6f0ae68ac07f1d37393cae15fa99` reconciles one
stale GPS harness expectation without changing application or native inputs.
The final full local root recheck passes 2,145 tests with zero failures or skips,
TypeScript, 971 source files/41 production CSS modules, 45 feature specs/42
bases-links and 142 workflow scripts/actionlint. Four explicit local Mailpit
integration cases pass. The fresh Next production build exits 0, compiling
in 36.1 seconds, completing 189/189 static pages and build traces, and restoring
generated TypeScript metadata. Its ignored output uses local configuration and
is explicitly not deployable. Final exact-head remote CI, unsigned packaging,
signing, store and live publication remain pending. Evidence is
`.local/release-20261206/guest-entry/root-quality-qualification.json`,
`production-build-qualification.json` in the same guest-entry directory, and
`.local/release-prep-20261206/mobile/guest-entry-final-r4/qualification.json`.
Older checkpoints below retain their scoped history; nothing is published by
this local qualification.

The mobile current-capacity editor now keeps its single Save action outside the
scrolling fields for Driver Home and fleet vehicle editing. Existing route,
space-confirmation, permission, busy and uncertain-save checks remain in place;
the planned-route subtask hides this action. Actual Expo driver and fleet checks
on `6c7187a3` pass at 320×720 and 320×450: one 50px Save stays outside the form scroller,
planned-task return preserves the draft, cancel returns to the published value,
and an uncertain save requires saved-state review without resending. Each
disposable fixture was removed with exact-scope readback. The installed Android
check on `433f0aba` found Save covered by the keyboard despite adjustResize.
The corrected local candidate, `051ce659`, places one keyboard-avoidance container
at the full-modal root around the safe area, header, form and footer in each
caller; the inner editor uses a plain View. The 64 focused editor checks pass.
Installed Android checks on `051ce659` now pass for both callers. Save ends at
screen y=1593 for the driver and y=1592 for the fleet editor, above the keyboard's
y=1634 top edge. Headers and inputs remain visible, and longer Oromo labels fit.
The earlier constrained browser viewport was not used as native keyboard proof.

- Driver: invalid zero-percent Partial input is rejected. A valid 66% draft
  survives a real local Next service outage; explicit saved-state readback and
  **Continue editing** retain 66% without refilling or automatic resubmission.
  The final explicit Save creates one report: scoped report counts are
  5 → 5 → 6. Provider and broker both read 66%; the future reservation stays 55%.
- Fleet: invalid zero-percent Partial input is rejected; valid 63% saves once.
  Provider and broker both read 63%, with the future reservation still 25%.
  Fleet Map → Manage → Android Back preserves the selected vehicle.
- The primary agent visually inspected both keyboard screenshots. Background
  tracking, push, signed release packaging and full release CI remain pending. This is local
  installed-runtime evidence, not web publication or Play availability evidence.

Receipts: `.local/release-20261206/native-capacity-footer.json` and
`.local/release-20261206/footer/QUALIFICATION.json` retain the earlier source and
Expo checks. Final installed Android evidence is in
`.local/release-prep-20261206/mobile/dev16-051ce-keyboard-evidence.json` and
`.local/release-prep-20261206/mobile/dev16-installed-acceptance.json`, with each
scenario's runtime identity. The corresponding
`dev16-051ce-current-readback.log` and `dev16-051ce-fleet-readback.log` record the
provider/broker and report-count readbacks.

Two additional findings from the installed Android review are in the local
candidate, pinned locally in `433f0aba`: provider shipment foreground revalidation after owner
approval, guarded around editing, pending actions and terminal lifecycle state;
and compact map fit padding bounded by the measured viewport, with an initial
layout-ready fit. Six refresh and twenty camera checks pass, including idle
completion, appeal-draft retention and three new viewport cases. Installed Android
compact-map fitting and actual pan → Refresh preservation pass. The subsequent
`3344680d` installed check also passes automatic owner-approval refresh, as
recorded below; it remains part of the repaired-runtime R3 qualification scope.
The commit includes the earlier
`6c7187a3` footer as an ancestor; its additional fixes were not part of that
earlier footer-only source identity. None of these changes has been published.

The subsequent push check found a real registration loop: the installed Android
SDK emits a token event when fetching its existing token, and our listener
reacquired that token. Alternating REGISTER and unnecessary GUEST removals hit
the unchanged rate limits. The source repair consumes the supplied native token,
deduplicates events and coalesces real rotations while preserving actor/session,
opt-in and durable cleanup checks. Nineteen focused native checks (15 new) and ten
server siblings pass, along with native types and focused lint. The old-runtime
background watch was aborted before any post-Home samples qualified; normal
sign-out left zero active phone/push bindings and Tracking leases. Final installed
registration/idle traffic, background intervals and tray/tap checks must use the
repaired source. No server, SQL, limit or provider configuration was changed.

The registration repair is committed locally as `168cfb48`; the subsequent stable
shipment-focus dependency correction is `3344680d`. On that source checkpoint,
727/727 native tests pass with zero skips, along with TypeScript, lint and
1,079/1,079 explicit translation keys. The canonical Android JavaScript export
and its source binding also pass. This is a new automated/export checkpoint,
separate from the earlier 696-test About checkpoint and the scenario-specific
installed-runtime receipts above. It does not qualify installed registration,
idle traffic, background location intervals, tray delivery or notification taps,
nor a signed store bundle or Play availability. Those gates remained open at
this automated checkpoint; subsequent scoped installed results follow below.
Current automated evidence is
`.local/release-prep-20261206/mobile/fixed-native-final-r2/qualification.json`,
whose state is `GATES_AND_CANONICAL_JS_EXPORT_PASS_NOT_DEVICE_OR_PLAY_QUALIFIED`.

The actual `3344680d` R2 check subsequently confirms registration ON and a
90-second quiet-idle interval without the old registration loop. With Android
Home entered at10:50, the first background LOCATION is recorded at10:58:52.823900.
At11:08:51 the next authorization receipt arrives about1.46 seconds before the
event cooldown, and the unchanged server correctly returns HTTP200 with
`{recorded:false,reason:THROTTLED}`. The client incorrectly consumes another
600-second interval despite no recorded location. Therefore the first location
and registration results pass, but repeated background cadence does not.
The second genuine post-Home LOCATION is recorded at11:20:52. The measured gap
is1,319.962622 seconds (about22 minutes), confirming the known cadence defect
rather than a passing10-minute interval. The narrow client task repair is now
frozen and uncommitted: ten actual-task tests plus25 siblings pass (35 total),
with types, lint and spec checks. No SQL, API or configured timer is changed.
Fresh full native gates/export and new installed R3 qualification remain pending.

Other actual `3344680d` results pass independently: the owner's unloading
approval automatically changes the open provider record to Completed without
manual Refresh; scoped readback shows zero active Tracking leases and the native
tracking service stops. One controlled exact-token push is accepted and delivered
by Expo, appears in the actual OS tray, and opens the correct Completed shipment
when tapped. This does not prove default outbox-worker delivery: its PENDING row
was left untouched. The primary agent visually reviewed the photos, Completed
map and tray. Keep these positive results separate from the failed cadence
interval, and retain earlier aborted-watch and keyboard/map receipts with their
own runtime IDs. Complete repaired-runtime acceptance, final exact-head CI,
signed packaging and Play publication remain open.

The repaired `9bf66456a01cb5adb3735cdb851604c34ea51b97` checkpoint now passes737
native tests, types, lint,1,079 translation keys and the canonical Android
JavaScript export. Its genuine Android Home transition is
`2026-12-07T11:38:31.990715+00:00`; accepted events follow at
`11:49:58.764576+00:00` and `12:01:58.716194+00:00`, a measured719.951618-second
interval (about12 minutes). The early11:47 throttle is successfully retried on
the next normal11:49 sample. This qualifies the repaired background task for
the observed emulator run; it is not an exact10-minute scheduling guarantee.
The unchanged `3344680d` camera, automatic Completed and OS tray/tap evidence is
reused through exact input comparison. See
`.local/release-prep-20261206/mobile/cadence-final-r3/qualification.json`,
`.local/release-prep-20261206/mobile/dev16-background-r3-progress.json` and
`.local/release-prep-20261206/mobile/dev16-9bf-device-qualification.json`.

Temporary SQL/file cleanup completed. Auth cleanup then required a child-first,
Auth-only recovery after the existing `driver_permissions.updated_by` foreign
key returned23503; this was fixture cleanup, not a product or schema repair.
Final readback confirms all11 exact entity counts zero, both protected phone
signatures unchanged, and30 curated public providers with zero owned technical
handles. Evidence is `dev16-r3-auth-only-recovery.private.json` and
`dev16-r3-public-cleanup-readback.json` in that receipt directory.

Four actual Android9:16 screenshots are captured as proposed store replacements,
with raw1080×1920 images recorded in
`.local/release-prep-20261206/mobile/play16-proposed-screenshot-manifest.json`.
The final unfocused04 image has SHA256
`3e69d6a171d7c6f466200e7a92ab221c6ca49d84c2afb6010966263fa71d9d7c`.
These are captured proposals, not uploaded/approved Play listing changes.
The temporary
guest Tracking link for existing example shipment `LGT-CA66A99D` is issued through
the normal owner action with no location and a one-day expiry; history and prior
links remain intact. After capture, the normal owner action revokes the exact
temporary link with200, logout returns200, and subsequent guest access returns401.
The cleanup journal is `REVOKED_VERIFIED`; earlier links and shipment history are
preserved. Final exact-head
CI, unsigned package, signing, Internal/Closed Play and live publication remain
open. The currently published Netlify deploy `6b142bb6c0cf9b59044efc67` at
`4d68dcd` stays locked: publish only the reviewed production deploy after approval,
without silently unlocking automatic publication. Follow the
[Netlify release procedure](NETLIFY_RELEASE_VERIFICATION.md).

The provider lists a December7,1:57:34 AM UTC PHYSICAL backup; this is a listed
backup, not a performed restore or logical export. Three SMTP Keychain item
names await owner text following macOS Accessibility denial. This does not prove
that the credentials are missing; no credential replacement is implied.

The managed local generation `local-20261207T102033589Z` refreshes all 143 existing
example vehicles: 143 current fresh reports, one future route each, 141 synthetic
locations and two preserved genuine phone locations. Independent repeated-run
readback keeps report history/plan identities unchanged, preserves both genuine
phone states and all three disposable native-test vehicle states, and finds no
missing location provenance. Hosted examples remain a separate approved cutover.
Receipts: `.local/release-20261206/examples-final/RESULT.json` and
`.local/release-20261206/api/PUSH_REGISTRATION_RESULT.json`.

The owner explicitly resumed emulator qualification, local Android packaging,
Internal and Closed Alpha publication and web deployment after About and Android
beta copy polish. This supersedes the earlier publication/build/push/CI holds for
this combined cohort. Preserve exact target/source, CI, backup/recovery,
security, signing and readback gates; no unrelated credential or provider change.

- Latest remote main and production refs: `4d68dcdee5e677220c9eda1f996b682af8d0595c`
  (PR53). The hosted ledger is327. Current Console inspection confirms Android
  1.3.2/code15 available on both Internal and Closed Alpha, approved12-person
  Closed list preserved and Ethiopia/United States unchanged. These supersede
  the older baseline statements above.
- Prepare the full qualified local cohort from `feat/pilot-launch-20261206`,
  including migrations328–344, the workflow/layout/recovery/verification work,
  shared About copy, browser access from the beta page and the already approved
  email sender repair. Existing feature-branch history must be reconciled by
  source contracts; old squashed commits are not blindly replayed.
- Next Android selection:1.4.0/code16. Reconcile all affected tests and clean
  fixture/SQL gates before the release CI and signed packaging. Run new native
  permission/camera/location/push/App Links checks in the qualified emulator;
  do not reuse installed15 evidence as16 acceptance.
- Prepare compatible web/API and Android artifacts together. Stage Android
  drafts, publish its compatible backend before testers receive16, then verify
  the actual Play-installed bytes and Closed review/availability separately.
- Replace affected shared listing images from the qualified installed candidate.
  Preserve both tester lists, Closed enrollment and ET/US. Internal opt-in links
  stay private. A roster count is not continuous opted-in participation.
- Simulator retirement beyond GPS/phone and the special example-only marketing
  staff role remain deferred by the owner's earlier decisions.

Current preparation evidence is `.local/release-20261206/`. No new source has
been published merely by updating this record.

December 7 copy refinement stays in this cohort. Discovery explains how shared
vehicle signals help select a vehicle for each load and serve customers. About
uses the existing three audience tabs for the complete business, independent
provider and fleet workflows, including privacy, current/future estimates,
Tracking, team work and the different verification requirements. Its duplicate
install row is removed. Signed-out phone navigation now exposes the existing
More menu so Google Play remains reachable there. All three translated catalogs
are updated. Focused copy/navigation checks passed29/29. Actual final web review passed8/8
at desktop and320px; Expo reviewed all four languages and three audiences,
including the final fact and signup action. That review repaired a native-only
About action whose Link wrapper dropped its pressed-style callback; the actual
action now retains its blue background, white text,48px minimum and correct
signup destination. At that About-copy checkpoint, native gates passed696/696 tests, types, lint and
1,079/1,079 translation keys. The canonical Android export and source-map audit
are recorded; installed-build acceptance and complete release gates remain
required. This copy refinement does not change the deferred scope above.

## Next combined batch

### December 6 task layout extension

Latest owner instruction applies the focused Tracking organization to other
mixed-job, long-scroll pages. Review all route/screen implementations and reuse
unchanged evidence where valid; fix confirmed clutter in admin account and
Tracking records, public provider profiles, document history/submission,
business Team management and native fleet editing. Preserve APIs, permissions,
pagination/return context, source/map selection, drafts and uncertain-write
checkpoints. Do not hide urgent approval, activation or incident decisions.
Record actual changed browser/Expo outcomes separately from source inventory.
This extends the held local candidate; no release build or production operation
is authorized by the layout request.

The [task-layout review](TASK_LAYOUT_REVIEW_2026-12-06.md) records85web/39mobile
source entries separately from actual changed workflows. Final web 12/12,
profile/admin/language 6/6 and settled-locale 2/2 passed; exact temporary fixtures
are absent. The managed 143 refresh passed twice, preserving both real-phone
observations. The full owner/staff web/Expo parity journey passed with exact cleanup. Final
gates passed: 2,126 web/shared and 694 mobile tests, zero skips; web/mobile types,
native lint and 1,079/1,079 translations. The source receipt covers 2,727 inputs
and was checked unchanged after qualification. Installed Android and all
publication remain held.



### December 6 Tracking task layout and pilot confidence

The owner rejected the long shipment-detail scroll. The held candidate now
keeps reference/cargo, current/next action and a bounded map on the overview.
Details, progress/proof, agreements, owner customer links and provider completion
records use focused tasks with visible return paths. Unloading proof and owner
approval remain together. Web owner/shared and provider screens and native owner/
provider siblings retain their authorization and existing capabilities. Pending
exits and unknown saves preserve state. A video-discovered stale provider
Unloading projection now refreshes on an exact authorized hint/focus/manual read,
without retrying writes or replacing active drafts.

The [pilot review](PILOT_LAUNCH_REVIEW_2026-12-06.md) recommends a supported first
brokerage and small driver cohort after the coordinated release gates. Actual
local desktop/320px owner and full proof→approval→email→review recordings passed;
provider role/camera recovery journeys passed. Final native/integrated checks
are recorded in `.local/launch-pilot-confidence-20261206/`; installed Android
remains a separate gate. Examples are refreshed and phone observations preserved.
No new schema or product-policy change is introduced by this layout work.
Existing production, commit/push/merge, remote CI, release-build and Play holds
remain. Historical live/public evidence does not qualify this local candidate.


### December 6 business verification decision

The owner requires current approved business-owner National ID, business licence
and business location proof for brokerage and enterprise SHIPPER workspaces.
Transporter identity/business/location evidence remains optional and encouraged.
The owner explicitly retained the separate additional-Live-vehicle authority
safeguard. Migration 344 changes only the existing network activation predicate;
web/native checklist, account recovery, managed examples, test fixtures and
operator preparation are reconciled with that rule. Existing agreed Tracking,
Support, relationship history and authorized security revocations remain
available. [Local qualification](BUSINESS_VERIFICATION_POLICY_2026-12-06.md) passed: 2,067
web/shared and 686 native tests without skips, types/lint/translations, 42 SQL
rollback suites, actual web/Expo policy and recovery tasks, and fresh populated
map readback. Receipts are under `.local/business-verification-policy-20261206/`.
All 143 examples and both phone observations are preserved; disposable scopes
are cleaned. Installed Android remains a separate held gate. Earlier licence-only broker
and automatically active enterprise expectations are superseded. The existing
production, push/merge, remote CI, release-build and Play holds remain in force.

### December 6 additional first-customer pass

The [additional review](FIRST_CUSTOMER_RECHECK_2026-12-06.md) repairs current and
planned capacity recovery, strict acknowledgement checks, confirmed parent
readback, same-assignment draft retention, compact search accessibility,
business identity in licence forms and native Fleet Map return selection.
No migration or product-policy change. Actual new-customer, driver/fleet,
delivery and local backend continuity journeys passed. Final gates passed
2,059 web/shared and 674 native tests without skips, types, native lint and
translations. The 143 managed examples were refreshed/read back and actual phone
observations preserved. Exact fixture teardown and final fresh projections
passed. Installed Android acceptance and all existing release holds remain.

### December 6 second whole platform review

The additional [review](WHOLE_APP_RECHECK_2026-12-06_R2.md) repairs sibling business
document forms, workspace creation, native Support/sharing recovery, pending
task exits, Updates, temporary Auth errors, private file delivery, calendar
validation, GPS setup, staff dialog composition, planned-route Tracking context
and shared-shipment Back navigation. It adds no migration or product redesign.
Local qualification is complete: 2,042 web/shared and 649 native tests passed
without skips, types/lint/translations passed, affected actual web/Expo journeys
and final fresh visual checks passed, and all 143 managed examples were read
back with one future plan while preserving phone observations. Installed Android
acceptance remains separate. The existing production,
push/merge, build and Play hold continues. Use the
[workflow verification procedure](WORKFLOW_VERIFICATION.md) to distinguish route
coverage, saved outcomes, actual visual review and installed-device acceptance.

### December 6 Tracking ownership follow-up

Owner correction: only the shipment owner shares customer Tracking links;
transporters and assigned drivers view the activity instead of sharing a second
link with an owner already attached. Preserve unclaimed-shipment Add partner,
provider agreement controls, and pending request/vehicle selection. The local
candidate adds migration 340 and read-only, per-shipment access history for
customer links and opposite-side account openings, with server timestamps,
retry idempotency, 90-day cursor history and no link secrets or guessed customer
identity. Proof delivery also rechecks permission after reading Storage. Web
and mobile must qualify together; no hosted mutation or build is authorized by
this local follow-up. See FEAT-TRK-001's December 6 section and the new focused
Tracking test receipts for actual verification status.

The local 340 transaction and post-apply SQL replay passed owner and entitled
administrator issuance, provider/driver restrictions, removed issuer denial,
expired or revoked access, exact same-vehicle shipment separation, explicit
open idempotency through legacy shipment binding and provider acceptance, polling
exclusion and cursor paging past 100 events. The manager keeps every active link
within its saved-link limit, including an older link surrounded by 101 newer revoked
links. The test also revokes that active link and verifies guest denial. Existing
session links, single-partner and continuity terms SQL suites passed against the
installed local migration. A separate synthetic fleet verified distinct fleet
owner and assigned company driver openings, plus read and write denial after
the driver lost Tracking permission. The 36 focused HTTP, service and refresh
tests passed, including strict legacy projection compatibility. Local Supabase
advisors reported existing findings outside the new schema and affected RPCs.
The manually installed development SQL is verified separately from the local
migration ledger, which still ends at 333. See
[Tracking access SQL](../../tests/sql/tracking-access-activity.sql) and
[NR-90](../SECURITY_REGRESSION_REGISTER.md#nr-90--shipment-operation-allowed-customer-link-issuance).

### December 6 API and database recheck

The owner's additional screen-by-screen repeat pass inventories 85 Next page
entries, 39 Expo screens and 251 API route files. Its source inventory, settled
browser journeys, synthetic write/recovery scenarios and device limitations are
tracked separately in `.local/whole-app-recheck-20261206`. It restores the
existing read-only **Shippers & brokers** directory for providers, including
unassigned fleet drivers, without allowing provider-initiated connection
requests. Discovery aliases retain their directory intent and repeated Dispatch
filters survive compatibility navigation. Shipment-to-Tracking retries validate
the exact shipment/workspace instead of becoming permanently disabled after an
uncertain response. Bounded editors keep their Close and Cancel controls
reachable; business personal edits preserve save progress and focus return.

The pass also repairs verification drafts crossing document subjects and
translated compact navigation. These are local candidate changes. No deployed
web version, signed Android artifact or Play availability is implied by a
source audit or a browser screenshot. Production and packaging remain held.

The subsequent local screens and API review includes migrations 341 through 343.
Normal capacity reports no longer accept an old photo attachment. The current
trip camera workflow still saves its own authorized image and history stays in
place. Verified personal shipment owners can register for eligible alerts on
their own Support conversations. Existing membership, session, staff and
recipient restrictions still apply. No push was sent.

Mobile Auth now distinguishes temporary failures from revoked access. The app
can retry its saved sign-in after a temporary failure without authorizing an
expired actor. If upstream Auth rotated credentials while account validation
was temporarily unavailable, the next retry can recover the active token pair.
The hosted services, app bundle and Play tracks are untouched by this local pass.

Manage partners now requests eight connections at a time, showing pending and
accepted relationships before past requests. Authorized vehicle sharing and
Tracking handoffs can reach accepted relationships beyond the old 100-record
ceiling. The private pages resolve the current workspace and membership
revision. Existing unpaginated clients and public Discovery keep their existing
responses. A rollback-protected development fixture verified 221 relationships,
117 accepted partners and exact workspace isolation against migration 343.


The owner requested one batch and a hands-on visual review of the affected workflows. Reconcile the final decisions, fix issues found in web and Android, and verify the API and database outcomes before packaging. Bind hosted and Play approval to the exact candidate after these checks.

Local Tracking qualification receipts: full web/shared quality passed 1,994 tests
with local Mailpit and protocol loopback enabled, plus 17 final UI/lifecycle
checks after the duplicate sibling-key repair; full mobile passed 629 tests.
Web/mobile TypeScript, focused native ESLint and workflow validation passed.
The owner/provider/guest browser journey passed at desktop and 320 px, including
current external-party/load-owner wording. Expo passed the same actual role
journey and Amharic 320 px layout. Installed Android API 35 passed actual OTP sign-in, exact assigned-shipment
entry, Activity, physical Back, and one additional driver opening after a real
Home-to-foreground return. The final browser replay passed loading/unloading
camera proof, private image decode, owner approval, completion email, review
persistence and duplicate-review denial. Pending request refreshes and customer
link dialog return retain exactly one vehicle-request panel. Evidence is in
`.local/tracking-link-activity/{MOBILE.md,SCREEN-AUDIT.md}`. The owned emulator,
Metro and browser workers are closed; the normal local web/database stay ready.

The latest local example refresh is `local-20261206T214813016Z`: two applications
of the same generation passed. Readback confirms
143 fresh reports and locations, exactly one upcoming route for each managed
vehicle, 141 freshly simulated locations, no missing source provenance, and zero
excess plans. Existing actual phone observations and saved histories remain
intact. No artificial historical customer-opening records were seeded.

The next local Android candidate is 1.3.2 (15). The earlier code 14 bundle is
already in Closed Alpha review. Keep the existing Closed enrollment in place
and confirm the bundle inventory again before upload.

The December 4 production roster readback found 152 marked marketplace examples
and three private Play-review identities. All 155 had unique owner-controlled
aliases in the requested pattern. Two additional driver aliases lacked trusted
example markers and were excluded from the testing handoff. The confirmed cohort
contains one private reviewer brokerage and no marked ordinary business owner
or platform staff login. The alias list and exact relationship snapshot are in
the protected local production roster. The app work resumed after the roster
handoff.

The December 4 local schema rehearsal contained migrations 313–328, including
shipment-linked Support. Later local rehearsals are recorded below. That refresh recorded
143 managed vehicle reports and verified the populated brokerage and enterprise
scenarios. Directory, example visibility, saved-lane and Tracking continuity
SQL passed against that local schema in rollback-only tests. Hosted refresh
and recovery packets must be rehearsed against the exact approved release data.

The follow-up visual review covers the guest, broker, enterprise, independent
driver, fleet and platform-operator flows. It fixed the current and planned
route terminology, short-desktop navigation overlap, same-day sponsor dates,
and Discover's preferred-area filters and profile return. Tracking Trust cards
now fit on narrow phones and keep the shipment, vehicle and review state easy
to scan. The Featured save now rechecks only the selected providers and vehicles.
All 30 local provider projections matched and the rollback test passed for eight
selections and revoked eligibility. The same directory query fell from 9.4 to
2.2 seconds with identical ordered records. The phone browser saved and published
an isolated Featured programme in roughly two seconds per request, then scheduled
and disabled its sponsor. The full Admin and Staff permission scenario passed
in the same browser. These are local timings.

The December 5 launch recheck rolled back a 5,000-vehicle synthetic market
after the database scale gates passed. The unfiltered first Capacity page took
about 1.0 second and the route match about 2.0 seconds. Expanding one synthetic
fleet with 5,015 vehicles took about 3.4 seconds and returned 1.1 MB. This is a
single-query local measurement. Record a separate representative fleet detail
and concurrency check before depending on that workflow at higher traffic.

The Dispatch review reproduced a mobile capacity save whose response arrived
after the client had stopped waiting. The editor now keeps the draft and reads
the current authorized report before offering another save. If the revision
changed, it shows the latest report for review and prevents a stale overwrite.
The mobile capacity and fleet workspaces now display the same canonical vehicle
number as web. Current-capacity journey times open on demand. Dated planned
routes show their departure, arrival and estimated space. Undated plans remain
available for corridor matching and are excluded when a date is required.

The Android development client rendered the guest Discover and Dispatch maps.
After an emulator System UI stall, the local driver signed in by email code,
opened the current-capacity editor, checked two dated planned routes, and opened
a completed shipment from Tracking. The route-only map keeps its itinerary
caption and shows the location disclaimer only when a location is displayed.
Expo web and desktop and phone Chromium checks provide separate evidence.
Signed Android App Links, background location and push delivery still need
candidate verification before the Play release.

| Decision | State and acceptance evidence to carry forward |
| --- | --- |
| Repeat full-screen and localization audit | Recheck every web and Expo screen entry and its interactions, fixing confirmed defects while retaining current role and privacy rules. Include missing/failed-page recovery, More-menu focus and translated accessible names, bounded lifecycle and Support return paths, native focused-task Back, saved-selection acknowledgements, localized feedback and narrow translated layouts. Source census and actual browser/device evidence are recorded separately in `.local/screen-recheck-3`. Keep this work local until the remaining qualification and owner release gates pass. |
| Camera-only Capacity photos | Apply migration 329 before the web and Android clients. The assignment- and route-scoped camera attempt expires after five minutes. The buyer sees the derived proximity result when the fresh reading matches the driver's reported area. Keep historical and synthetic photos readable without a new verification badge. Exercise a matching capture, an outside-area rejection with the request still pending, a camera-only result, and grant revocation. Recheck camera and foreground location on the installed signed Play build. |
| December 5 pilot workflow corrections | Include Dispatch-to-Tracking city and exact vehicle handoff with retry, clear pending and completed states, driver recovery after a delay, direct business-licence submission with consistent review and expiry status, preview-only actions on example providers, and Support cases linked to an authorized shipment with a saved resolution. Returning to completed guest Tracking rechecks revocation. Support preserves transporter, captured owner, and selected business workspace authority through case creation. Apply migration 328 before these clients. Recheck the brokerage, fleet, driver, recipient, and Support journeys on the exact hosted web and signed Android candidate. |
| December 5 camera proof | Capacity photos and Tracking loading and unloading use a fresh camera session. Capacity compares eligible photos with the shared approximate vehicle area. Shipment milestones require the assigned driver's capture and work on status-only agreements. Historical proof retains its receipt and permissions. Verify camera permission and retry, cross-route and cross-shipment isolation, and compatibility with the signed Android candidate against migrations 329 and 330 before release. See [workflow edge cases](WORKFLOW_EDGE_CASES.md). |
| December 5 map consistency and handoff review | Discover and Dispatch share the blue loading indicator on web and mobile. Discover preserves the same public results after a recoverable read failure and offers Retry. Both maps and public Tracking share accessible zoom controls on web. Discovery filters keep a draft until applied, and the mobile Dispatch summary names its selected configurations. See the [workflow edge case register](WORKFLOW_EDGE_CASES.md). |
| December 5 guest Dispatch and map filters | The signed-out Dispatch heading explains the example network and points to the existing Sign in action. Remove the signup footer from that preview and keep signed-in return navigation. Give Discover a visible example-visibility control. Keep results behind the filter dialog and retain search, filters, and selection on dismissal. Use a light backdrop on both maps and keep departure and arrival dates and 12-hour clocks readable on phone and desktop. Verify these interactions against refreshed examples before packaging. |
| December 5 network and vehicle actions | **Add to Network** belongs to the provider card or full profile. **Dispatch Vehicle** belongs to a selected vehicle or an eligible route. Guests start at sign-in, and a signed-in user's workspace checks the requested provider, vehicle access and role permissions. An example action opens the user's own workspace without carrying a sample account or vehicle into the operation. This replaces the earlier shared connection label for both levels. |
| December 5 partner, Featured, Tracking and Support follow-through | Include the selected transporter through business signup, explicit two-way partner links with existing Network permissions, and Featured example map links scoped to matching vehicles. Provider Tracking history can page and find older shipments by reference. A refreshed manager clears revoked one-time link credentials. Support retains the exact authorized Tracking interruption and shows the closure in the open chat. Migrations 331–333 passed local rollback rehearsals and were applied locally. Recheck invite entry and sharing in the Play-installed candidate and the GPS interruption handoff in its continuity environment. |
| Negotiated Tracking continuity | Integrated into the local combined batch from [the original feature branch](https://github.com/falmata-tech/loadgistic/tree/feat/tracking-continuity). Migrations 305–309 were skipped in the live release. The rebased change uses 318–322, passed rollback rehearsals against schema 312 and was then applied to the local development stack. Keep the scheduler/proposal flag off until reviewed. Active tracker assignment protections and scoped location behavior take effect with the schema. Qualify per-agreement consent, missed reporting, multiple shipments, staff review and recovery on the exact candidate. |
| Specific response to suspected freight fraud | [Tracking continuity's spec](../../specs/features/FEAT-TRK-001.md) records authority referral and voluntary sightings as an open workflow with case-based authorization, limited disclosure and a private review trail. Lost connectivity alone does not establish fraud. |
| Web links into Android | Candidate source covers business and provider Tracking lists and details, business Account, support and fleet detail. Focused manifest, email-code return, workspace, role and Back tests passed. Verify cold and warm links in the installed signed candidate and preserve web-only operator destinations. |
| Routine example refresh and preferred coverage | All 145 reviewed vehicles passed the release-time refresh readback. One inactive example and both private reviewers kept their intended status. Production received 74 fleet vehicle corridors. Four reviewed fleet vehicles were outside that packet. Reuse the authored corridors for `LG-VEH-F0102` and `LG-VEH-F0108`. Preserve and verify the existing Addis Ababa preferred area for `LG-VEH-6F3C48777D`. Review the existing Lekwuanda–Addis Ababa trip as the proposed preferred corridor for `LG-VEH-4841B152BB`. Local schema 323 shows the two authored corridors and existing area in Discover. Any hosted coverage follow-up requires its own exact before-images and review. See the [preferred coverage readback](EXAMPLE_NETWORK_REFRESH.md#four-vehicle-preferred-coverage-follow-up). |
| Nested navigation and compact details | Contextual returns and several redesigned panels shipped. Review the remaining high-value nested workflows in the consolidated batch with populated records, an obvious return path, and state restoration. Track concrete missing screens and role variants in the release evidence. |
| Production role and installed Play verification | Public live web and local signed-in role checks passed. Verify a populated, authorized synthetic network on hosted web and the correct Android version on the closed track once available. Keep native link handling, applicable notification delivery, and emulator or physical hardware evidence distinct. |
| Discover Transporters | Replaces the previous tab label. Grow the selected operator marker, provide a clear close action, and reveal smaller owned-vehicle markers. Use one connection action and a short explanation when a visitor tries private dispatch signals. Show preferred coverage without exposing current location or trips. |
| Discover inclusion and public Dispatch separation | Eligible operating transporters get one canonical listing without turning on public capacity or publishing a full profile. Keep account restrictions, private reviewer scope, chosen contact disclosure and ordinary listing safeguards. The signed-out Dispatch preview accepts only verified example capacity. Ordinary capacity and live shipment signals use private grants and signed-in workspaces. |
| Dispatch Vehicles | Replaces the previous dispatch tab label. Compare current, upcoming, and preferred coverage independently. Test direction, reverse matching, intermediate stops, radius coverage and a selected subset of connected providers. Remove Full from the dispatch filter picker while preserving existing saved values and vehicle states. |
| Saved lanes | Preserve reusable Dispatch criteria, including available space, vehicle city, verification, and photo age, across web and app. Reopen in the owning workspace and run a fresh search. Dates, device coordinates and selected vehicle IDs remain part of the current search. Migration 337 extends the existing workspace-authorized allowlist. The shared API rejects unknown fields and non-string filter values. |
| First-use examples | Offer a separate public-data example preview to signed-in businesses and transport providers. Keep new real networks empty and preserve normal invitations and grants. Verify that opening a preview creates no relationship, shipment, or private request. Use existing connected local example roles for rehearsal. |
| Owner-managed example cohort and visibility | Added after the discovery and dispatch work. Inventory the exact marked production and local accounts and their provider, vehicle, business, staff and private reviewer roles. Reconcile ownership and authored data before changing credentials or publication. Give owner-operated identities distinct aliases under the approved mailbox and require normal proof of mailbox access. Keep privileged review and automated fixture identities bounded to their purpose. Make trusted example provenance available to the app and fixtures. Test the user preference to hide examples across discovery, dispatch, partner lists and other relevant surfaces, including existing example relationships. Preserve real records, grants and historical Tracking. Keep audit and delivery receipts separate from user-visible example data. |
| Featured and entry navigation | Restore the desktop sponsor section and test active, missing, and disabled schedules with permitted Admin and Staff. Show Install to desktop on desktop and the official Play closed-test badge where there is room. Use the transporter wording for drivers joining through web sign-in. |
| Android Internal and Closed tracks | Qualify one locally signed bundle, verify both allowlists against the approved 12-person roster, distribute Internal privately and reuse the approved artifact for Closed Alpha in Ethiopia and the United States. Preserve continuous Closed enrollment. Compare every Play screenshot with the candidate and verify both tester-facing listings. Share the opt-in link with approved testers. See [the Play release procedure](GOOGLE_PLAY_SETUP.md#internal-and-closed-release-workflow). |
| Public Android testing requests | **Get it on Google Play** opens the Android beta invitation form in the Loadgistic web shell. Explain the initial goal of up to 100 testers and how selected applicants receive their invitations. Retain the equally sized desktop install control. Deliver valid submissions to the developer inbox and add approved testers through Play Console. Verify a hosted request against the configured delivery provider when releasing this batch. |
| Driver reporting workspace visual pass | Keep the reported space and freshness in a compact strip above the map. Use the editor and vehicle workspace for vehicle details. Give publishing drivers current capacity and fleet-managed drivers duty status within the signal controls. Check shared map colors, route line patterns, location, preferred coverage and photo reachability, dialog focus, saved readback, and narrow phone layout on populated web and mobile driver workspaces. Installed Android device behavior remains a release verification step. |
| Driver signal review and mobile navigation | The driver layout gives signal actions equal weight and opens saved details before Edit. Map controls open the matching signal review. Explain private visibility with **Who can see it?** and offer management where the role can manage connections. Keep role-specific global destinations in the bottom bar and More. Keep legitimate workspace tabs, including **Discover Transporters** and **Dispatch Vehicles** for brokers, within the workspace. Provider Network remains the place for existing broker/shipper connections and invitations. |
| Fleet management and signup | **Manage vehicles** stays the fleet owner's workspace for the roster, assignment and vehicle records. Check fleet search across pages, Live/Draft and Reported space only, preserved return filters, a 320px tab bar and the exact vehicle in Start Tracking. Fleet organization provisioning through the legacy public signup command is denied on both clients. Standard transporter signup and the first unreviewed vehicle remain available. The existing reviewed authority gate controls additional Live vehicles. A self-serve company application and approval flow is separate work. |
| Focused records across web and mobile | Business Tracking separates the collection, selected shipment, create form and shared shipments. Progress, link management and review open from the selected shipment. Guest Tracking has a separate status timeline. Apply the same focused-task rule to provider Tracking, verification, fleet sharing, Support, workspace creation, and Admin Operations, GPS, Featured and privacy. The source review covers all web and Expo entries. Check nested dialog Escape and focus return, and separate narrow Tracking map labels without moving their route anchors. Keep browser evidence separate from installed Android checks and qualify the exact release candidate. |
| Standalone Manage partners | Use the existing Network route as the relationship workspace for eligible businesses and transport providers. Business users find new providers in Discover Transporters. Preserve the connection request for a specific provider, accepted connections, invitations, provider vehicle sharing, role restrictions and old links. Shared vehicles opens Dispatch Vehicles filtered to the selected provider, with a clear return to Manage partners. |
| Interaction and structured-data audit | Qualify city catalog selection and failure/retry on both clients, canonical office city persistence, reusable saved-lane filters and exact workspace application, and journey-time validation. Recheck the full action through authorization, save, readback, recovery and the next actor. The follow-up source audit includes all web and Expo entries and their shared interaction components. Include committed workspace-edit recovery, permission changes in Connections and Tracking Team access, provider upload confirmation, Add driver/vehicle draft retention and operator queue return context. Keep browser-tested cases separate from source coverage and installed Android Back/lifecycle checks. Include local migration rehearsals 336 and 337. Production migration and installed candidate acceptance remain release gates. |
| Signed-in vehicle actions | In a shared vehicle's private detail, show Call and Start Tracking to authorized planners. A whole-vehicle action opens a draft for the verified physical vehicle with blank shipment cities. A current or planned trip action carries its exact route. Discovery uses the public contact and rechecks access before private actions. Retain Dispatch Vehicle for signed-out visitors. |
| Exclusive vehicle sharing | Apply migrations 334 and 335 before clients. A transporter can limit an exact vehicle to one accepted business connection. Only the permitted recipient workspace sees the badge. Verify competing shares, older clients, permission changes, cleanup of a paused share, no badge in public Discovery or the example Dispatch map, and existing Tracking after revocation. |
| Driver location paint | Use the Dispatch Vehicles blue outline and translucent fill on the driver's saved approximate location circle. Keep the source, age and radius visible. Verify web and Expo from the recorded position and a public preview. Native Android System UI stalled before current code loaded in the local AVD. Recheck the installed candidate. |
| Transporter discovery detail and return | Place base city, reviewed documents and available history directly beneath transporter identity. Keep a labeled return action above the detail content. Verify vehicle-to-fleet and transporter-to-results returns at populated desktop and phone sizes, with selection and filters preserved. |
| Gmail sender cutover | On December 6, the owner approved the standalone Supabase Auth SMTP change to `loadgistic.support@gmail.com` and held the live web release for further UI and experience checks. The exact Auth settings were saved and independently read back. The owner-controlled demo inbox received the test sign-in code from the new address. [Draft PR 55](https://github.com/falmata-tech/loadgistic/pull/55) at `a5e0769` passed exact-source CI. The Netlify transactional and form sender still requires a qualified web deployment on explicit release resumption. Verify application delivery separately after that change. |

An earlier December 6 local rehearsal refreshed and read back all 143 managed example
vehicles. Each then had two future trips; that route count is superseded by the
later one-upcoming-route decision and refresh recorded above. Desktop and
320-pixel browser checks exercised a real private share, its exclusive badge,
and turning the badge off while keeping the grant. The rollback SQL exercised
competing recipients, old clients, inactive eligibility, reassignment and
revocation. Expo browser checks covered the private vehicle profile, the
driver's blue area circle and the assignment return. The managed Android
emulator stalled at System UI before the current bundle loaded.

The local December 5 map review exercised guest and signed-in handoffs, exact
current and planned Tracking route identifiers, example preference isolation,
and filter apply and dismissal in desktop and phone Chromium and Expo. The
Android development client preserved Discover results after Back and exercised
the Dispatch weekday calendar, 12-hour clock, and system Back. MapLibre logged
a view-resolution error during development startup, and the map and dialogs
remained usable. Recheck startup in the signed Android candidate.

## Decisions excluded from the next batch

- Recurring capacity and marketplace simulation retirement is deferred. The later change will preserve GPS and phone location simulation and curated seeds.
- The example-only marketing staff role is deferred. The marketing agent can use the existing isolated local fixtures and scoped operator procedures.
- The interactive mockup was withdrawn. The actual app received the scoped changes to discovery, private dispatch, and responsive panels.
- Broker capacity reservation requests were superseded by transporter-maintained estimates. Keep current space, dated future reservations, preferred corridors, and agreed Tracking separate.
- The earlier step that moved Manage partners into Dispatch Vehicles was superseded by the standalone partner workspace.
- The existing place catalog was kept after the GeoNames comparison. New accepted location reports can resolve a nearby name from the already shared point. Historical generic labels can remain until a newer accepted report.

## December 6 fleet-map and map-selection follow-up

- Vehicles retains List as default and adds the owner's same-roster Map, with
  same-map selection, explicit management, and exact-vehicle Tracking handoff.
- Route and preferred-area display lanes must remain distinguishable and easily
  selected on desktop and phone; approximate-location circles must not steal
  route taps. Coordinate data, source consent and privacy radii remain intact.
- Driver Home opens Current, Upcoming, Preferred and Vehicle Location from its
  visible map signals. Inherited fleet coverage is route-based. Preferred route
  or area saved for the vehicle and driver remains independently readable, with
  editing governed by its existing authority. This uses the existing database
  schema through migration 339.
- Latest owner decision permits one current and one future planned route only.
  Future percentages represent reserved space, never cargo loaded. Continue or
  Start next remains explicit, with current-space confirmation and no automatic
  shipment completion. Cargo-space proof belongs only to the current route.
- Managed examples refresh locally with this contract. Ordinary legacy plans
  retain their review/removal path and historical files remain stored.
- Preparation and local verification only: production remains on hold.

December 6 local verification completed for this follow-up: 1,978 web/shared
tests passed with local Mailpit and protocol loopback enabled; source, specs,
workflow validation and web TypeScript passed. The final mobile suite covers
622 cases, with mobile TypeScript and focused lint recorded separately. Actual
desktop/phone/Expo map taps and Android driver/fleet navigation are documented
in `.local/screen-recheck-3`. The final managed refresh is
`local-20261206T195237624Z`: 143 fresh reports, one upcoming route each, 141
refreshed simulated locations and two preserved actual phone observations.
That map-only pass needed no new migration and used schema 339. The subsequent
Tracking ownership follow-up above installs migration 340 locally. The standard
Vehicles chooser avoids dependence on Android's painted-marker accessibility
tree. Production, signed builds and store publication remain held.

## December 10 — finish approved Play listing work

Owner requested completion/publication of the reviewed network graphic and
improved app description, plus clean local/remote handoff. The listing-only
change updates canonical assets/export, descriptions and exact screenshot
inventory. Actual Console copy/assets were read back; Google review remains
pending. No new Android binary, GPS-only follow-up, hosted schema, credentials,
track, testers or targeting changed. Full-size parity caught and replaced the
old Dispatch signup footer in addition to the Discovery label and filter style.
Use [the listing review](PLAY_LISTING_REVIEW_20261210.md) for exact scope/evidence.
Keep the separate unresolved main-CI cleanup visible; store submission is not
evidence that the web candidate was deployed.

## December 10 — remaining CI failure families

The prior PR61 full gate failed native Featured's local provider GET with a
typed connection reset and the mobile map zoom-change wait. Preserve that
failure; no retry was issued. The repaired test boundary waits for Leaflet
settlement and avoids pooled local API sockets without retrying requests or
changing application behavior. Controlled mechanisms are reproduced; original
CI causes remain unproven. Eight exact focused cases and full local quality
pass. The integrated candidate also contains the completed Play listing work.
Keep full PR/main gates, immutable production artifact checks and final web
readback distinct from successful listing submission. The held native GPS
correction is excluded from this source, with no new binary or upload.

The integrated focused run 48538064056 also exposed runner-image drift before
browser execution: Ubuntu 26.04 lacked required Chromium font packages. Pin all
five browser-install jobs to Ubuntu 24.04 and retain ordinary dependency install,
all case/gate counts and no-retry checks. The new workflow regression validates
all five jobs across CI, focused diagnosis and Operations proof. No app, schema,
package version or native build changed.

Google Play's later December 10 readback confirms the listing update published,
with no unsent or in-review changes. The current desktop canonical store link
returned Not Found, so tester-facing propagation is not claimed. Record the
publication separately from binary/track availability and retain the original
submission receipts as timestamped historical evidence.

## December 15 — provider profiles, paged workspaces and discovery

- Widen the desktop Discovery map and align the details rail. Keep the
  transporter story and playable video preview on the profile. Open the full
  story on request when the preview would run long.
- Page large fleet, driver-assignment and verification reads. Keep Discovery
  map coverage across bounded provider requests, and verify filter completeness,
  stable cursor order and record focus against a populated fixture.
- Distinguish private practice data and shared marketplace examples. Refresh
  the exact managed examples before a reviewed production cutover and verify
  visibility, grants and workflow history after it.
- Verify the public search surface and keep protected records out of its
  sitemap. Preserve older Play-installed clients when adding language routes.
  Open exact Tracking session links in Android and retain the destination
  through sign-in, with the usual authorization on the record read.
- Include installed-link verification and indexing readback in the
  [launch checklist](LAUNCH_CHECKLIST.md). These checks are pending on the
  qualified Play install and published web candidate respectively.

## December 25 · Local map and route changes

The single planned route decision supersedes the December 6 exception for older
plans. Migration 388 retains the planned route partners could already see and
archives the previous records outside the API. It rejects a second plan and
keeps current-route proof separate. Inspect existing route counts, affected
assignments, proof and preview dependencies and rehearse recovery on the
intended data before any hosted rollout. Save an approved pre-change backup.
Check the same partner visibility, route IDs and proof after migration. Use
[workspace checks](RESPONSIVE_PERFORMANCE.md) before release.

Migration 389 rejects distances outside 5–300 km when saving a lane. It
removes 1–4 km fields that previously used the default. Confirm the affected
field count, check for other invalid values and compare saved search results
and locations before and after the change.

## December 26 — selected team in Tracking

Ship migration 395 before the API that forwards the optional workspace ID
on customer link creation. It changes one existing service-only function,
preserves the actor checks, and requires no backfill. Preserve the check
when reverting clients. Before hosted changes, capture and rehearse restoring
the target's previous function definition and permissions.

Locally, the wrong-team read returned 200 before the fix. The corrected API
rejects a mismatch with 404 and an ambiguous team selection with 400.
The database rejects link creation for the wrong team even when the same
person owns both. An omitted workspace remains valid for eligible owners.
The rollback rehearsal checked applying 395 twice, restoring the previous
routine and preserving service-only execution. Repeat the two-team and driver
checks in `tests/sql/tracking-single-partner.sql` before release. See NR-99.

Local desktop and phone Chrome completed the team request, customer code,
driver acceptance, progress update and customer access cutoff. A fresh
read found no matching synthetic shipment, workspace, manager or session.
The phone walkthrough included the compact customer summary and 320px
code entry in all four languages. The final desktop pass verified the same
summary, customer refresh, status changes and access cutoff while the
shipment stayed active. Recheck the handoff on the installed Android candidate.

## December 27 · Local release readiness

- The owner subsequently requested the remaining tests and production rollout. Prepare a reviewed PR and the unsigned Android candidate. The previous exact approval covered code 20 only. Require current review for production data, publishing, signing and Play.
- The latest navigation correction keeps resources below work and account links, then both installation options. Keep these groups together with even dividers and fit the sidebar height to its contents. The tablet and phone menus keep their existing role-based grouping.
- Reconciled 33 local branch refs, 69 remote heads and 15 worktrees. Main and production point at d67c0dfe. Older diverging heads cover previous releases, experiments and archived work. The three newer Dependabot heads are separate reviews. The pending changes are in this working tree. Do not merge those older heads into the candidate.
- Preserve the signed-out demonstration, member-only real profiles, optional marketplace examples, one planned trip, driver shipment handoff, tracking permissions and the removal of Featured. The parcel draft and request flows belong to another product.
- This pass groups navigation by task and role, keeps resources and installation actions separate, updates administration screens, search metadata, social cards, Android links and database regression checks. Compare authenticated navigation with the public shell across phone, tablet and desktop. Include local migrations 365–397 in the database review.
- Android 1.4.5 code 21 is a development test target. Check a clean installation, links, permission recovery, push, location and background behavior. Review five new Play frames against the installed release before submission. No permission to sign, deliver notifications to external users, change the store, or deploy is inferred from this test pass.
- Release gates remain open until a reviewed source revision passes CI, its production environment and migration recovery plan are verified, and the matching Play installation passes device and link checks. Keep test evidence for development builds separate.
