# Architecture Decisions

## January 1 · Delegate planning for a reserved vehicle

A group helps the dispatcher decide what to check. Membership can overlap.
An accepted reservation allows that team to send a plan to the current
driver, including drivers from different transporters in one batch.
Use one time window within all selected reservations and store each
vehicle's reply separately. A driver change invalidates the old answer.
Keep the shipment decision, actual operating reports, location consent
and fleet ownership separate. A dispatcher can ask for four pickups even
when the driver has space for two. Never turn that request into a capacity
reading or an acceptance. Keep dispatch notes out of public views and
notification text.

Use the same private endpoint and validation model for web and mobile.
Confirm plan eligibility again at read and write time. When a plan is no
longer available, fall back to the ordinary checks on the shipment. Stop
showing the plan and the previous driver's answer.

## January 1 · Agree vehicle use on each shipment

One van might be exclusive for three bakery drops in the morning and carry
two customers’ orders on the return trip. Keep the business's services,
shared vehicle access, reported space, and the terms of a job independent.
This lets a brokerage offer courier deliveries without changing staff
permissions or the driver’s workspace. Dispatch groups are shortlists.
Older shipment categories remain readable on earlier jobs only.

Only the driver or an authorized manager reports the vehicle's capacity.
A time-limited local area gives a courier a way to offer work before a route
is known. The dispatcher proposes vehicle use and the driver accepts it.
An exclusive trip can have related deliveries. Record a receipt before
requesting the next vehicle on a linked handover. Each leg or recipient
keeps its own customer access, reference and evidence.

## December 31 · Earlier vehicle reporting and dispatch design (superseded)

The dispatcher can choose a job type on each shipment. A vehicle can be
doing two kinds of work in a single day. Keep group names private. Share
the shipment type and scheduled pickup and delivery windows before the
driver makes a decision. Open exact stop directions after acceptance.

Each dispatch group describes the team's intended work. A vehicle can
serve multiple groups. Drivers and authorized fleet managers retain the
actual report. Keep work counts separate from load volume and isolate the
team's shipments. Preserve the one-off transporter handoff. These choices
follow the separation of [dispatch teams](https://support.onfleet.com/hc/en-us/articles/360047022552-Organization-Structure),
[assigned work](https://kb.samsara.com/hc/en-us/articles/360041258291-View-Start-and-Complete-Routes)
and [vehicle limits](https://developers.google.com/maps/documentation/route-optimization/concepts/load-demands-limits).
We do not infer physical fit or automate acceptance.

A reported GPS incident can grant limited area review within the agreed
scope. Loadgistic controls assignments and new work in its own system.
Keep vehicle controls outside staff tools. Hardware alarms depend on
device support and power. See [device unplug detection](https://wiki.teltonika-gps.com/view/FMB122_Accelerometer_Features_settings)
and [vehicle cybersecurity guidance](https://www.nhtsa.gov/sites/nhtsa.gov/files/2022-09/cybersecurity-best-practices-safety-modern-vehicles-2022-tag.pdf#page=19).

## December 31 · Optional review of missed location updates

A missing report has several possible causes. Save an interruption
privately after the agreed window. Only an authorized request puts it in
a new staff review. Either manager can request review for an active
work-hours agreement. Only the actual shipment owner can request it
for a connected shipment. Keep the policy and text of existing proposals.

Phone consent is separate for work hours and each trip. A fresh report
establishes readiness. The assignment and current phone authorization
determine whether the agreement remains valid. Neither a change of device
nor a second shipment inherits agreement. A phone interruption can never
authorize a hold. See [pilot operations](operations/DISPATCH_PILOT.md).

## December 31 · Relationships, groups and delivery runs

One office can manage several freight services. Keep one set of shipment
permissions. A single-job handoff uses the existing registered logistics
team email and creates no connection. A connection and a vehicle grant
support repeated work. An optional, time-limited agreement reserves new
assignments on that vehicle for one team. Keep the original grant identity
so restoring a revoked share cannot reactivate a previous commitment.

A dispatch group is a private filter for vehicles a team can already see.
It is independent of staff authorization, dedication and shipment history.
Use a manifest to order accepted shipments on one vehicle. Preserve a
separate owner, evidence, link, access history and decision for each stop.
A retry or return is an instruction. Completion still needs shipment proof.

GPS during shifts requires separate agreement. Treat missed reports as
interruptions for review. Keep them separate from enforcement of an agreed
trip condition. A recovered report is relevant to decisions made later.
Revalidate authorization and current evidence on writes. Keep guest access
limited to the individual shipment in both a browser tab and an approved
embedded frame. The parent never needs to read the customer's code.

## December 31 · Private stops and staff dispatch

A logistics team can use two different doors in the same city without
putting either door on a customer map. Preserve the catalog city on each
route point. Save the pin, name, delivery window and driver instructions
in a separate shipment snapshot. The team can reuse a named point, while
times and instructions belong to one job. Customers get the existing
city route and the location sharing agreed for the trip.

A passing stop can represent a transfer yard. It carries no separate
proof, custody transfer or recipient. Create separate shipments for
consignments with different recipients or completion outcomes. Avoid
inferring travel time from straight-line distance. Require feasible
ordering of windows only when the dates establish a single day.

Authorize assignment independently of workspace administration. A
manager grants an eligible member permission at their current membership
revision. Each write rechecks those permissions. A retry carries the same
command ID and content. This covers an unknown response to a single
request. It does not prevent two people entering the same job separately.

## December 29 · Evidence and access

Keep receipt of an assigned shipment separate from authority to share it
with a customer. Check the saved team's existing activation policy when
issuing any new link. A carrier handoff, a staff role or an old client
cannot substitute for approved documents. Keep prior credentials subject
to their original cutoff rules.

Use an internal server-maintained order of active personal vehicles to
identify the Solo Owner Operator's first vehicle. Assignment and publication
changes cannot move this exception to a newer vehicle. Unknown legacy order
with a tie cannot confer the exception. Keep evidence summaries derived
from actual reviews. See FEAT-VER-001, FEAT-FLT-001 and FEAT-TRK-001.

## December 6 — focused record tasks

Keep record identity, operational state and the next required action on the
overview. Put secondary jobs in existing nested routes or a shared bounded
`RecordTaskDialog`, according to their navigation needs. Paginated administrator
collections use whitelisted URL tasks so child-record Back retains their page
and filters. Dialog children retain drafts and uncertain-save checkpoints;
media previews explicitly unmount on Close. Pending writes prevent exit, and
launchers wait for client readiness. This changes presentation, not authority,
API contracts or persisted workflow state. See FEAT-UIX-001 and the December 6
task-layout review for scope and actual qualification.

## ADR-096 — Negotiated GPS reporting and interruption reviews (2026-12-03)

Tracking keeps the exact vehicle and GPS assignment for each unfinished
location-sharing shipment. Capacity may use a separate location source and
public discovery remains separate. A shipment begun from a capacity report
can keep its linked route. A direct shipment keeps its independently agreed
pickup and delivery without requiring a capacity report.

An optional, mutually accepted reporting term sets a per-shipment window with
a 30-minute minimum. Different shipment owners sharing one vehicle can have
different deadlines. A case records the reporting gap and its time. Staff
review evidence before holding new work, and an approved restoration leaves an
audit entry. Active shipment updates and Support remain reachable. The same
minute scheduler evaluates current interruptions when enabled.

Reporting gaps neither establish fraud nor send a public message. A verified
authority request and an approved, case-specific legal basis govern any
disclosure. The staff review includes no automatic location export or volunteer
dispatch. Human review and a way to challenge significant decisions are part of
the response process. [Ethiopia Personal Data Protection Proclamation, articles 6, 7 and 31](https://pdp.eca.et/files/pdfs/pdp-proclamation/pdp_personal_data_protection_proclamation_No_1321_2024.pdf).

## ADR-095 — Transporter discovery and multiple private routes (2026-12-02)

All Transporters is a separately opted-in directory. Public route markers use a
published corridor's geometric midpoint or a published base city. The fleet pin
uses its base city. Tracking, available space, planned routes and cargo photos
are available through their existing private permissions. The signed-out private
map uses operator-managed examples and a simulated photo request.

A preferred corridor describes regular service in either direction. Owners can
apply several to a fleet or a selection of vehicles. A planned route has an
ordered set of cities. Its start and end are independent of other routes. Time
windows are optional and may overlap between trips. A transporter may report
an approximate reserved percentage for each future trip, including zero or
100. Blank means unknown. An inquiry creates no booking. On starting a trip,
the transporter confirms actual estimated space. Only then does the current
marker change. Search checks the dates, direction and space on the same trip.
Preferred routes describe service coverage and never establish availability. Vehicle reassignment and Off Duty retire the old assignment's plans.

Apply the directory, route, evidence and reminder migrations before the clients. A withdrawn directory listing
drops out on the next read. A private truck profile rechecks the selected
workspace grant each time it opens. Rollback preserves saved routes by
rolling clients back first and leaving the additive tables in place.

## ADR-094 — Capacity during shared-load Tracking (2026-12-02)

An agreement can be made before the truck reaches pickup. Loading opens one
space review for the vehicle. Shared-map users see the last reported space with
a prompt to confirm it directly. Only the current review recipient can renew
that estimate against the current event. Normal edits, location updates and
Tracking milestones retain their separate meanings.

A broker-requested shipment derives its workspace from the agreement. A
provider-started shipment derives its business from the registered owner's
active sharing decision. Check the captured owner and current licence on each
assessment. Other customers see a combined state for onboard loads, with their
own shipment excluded from Tracking detail. The public sample message can
illustrate the feature. A private result always uses the assessed records.

Apply migrations 256–259 before the clients. A vehicle index bounds the search
for onboard loads as shipment history grows. These migrations change read projections and
confirmation validation without rewriting historical loads or estimates. For
recovery, keep the database guards and roll the compatible clients back first.
Observe stale confirmations through the Capacity conflict response. The focused
rollback regressions are in `example-private-network.sql` and `capacity-reported-space.sql`.

## ADR-093 — Example and Private Networks (2026-12-02)

Migrations 252–255 make public Capacity an operator-managed Example Network. The
public map, search, and vehicle reads require trusted example-account provenance.
Real transporters publish privately and explicitly share each vehicle. Existing
partner grants from the old combined mode remain valid. Legacy public-only
vehicles become unshared until the provider saves private sharing and grants access.

Enterprises and freight brokers land in Private Network. New brokers activate
network access through a current, approved freight broker licence for their exact
workspace. A licence reviewed under the older generic document category requires
a new freight broker licence review. Transporters handle incoming requests and
select which vehicles to share. Historical shipment participants retain their
authorized Tracking. New signup offers Freight Broker and Enterprise.

The partial-capacity warning reports whether current other Tracking loads have
verified shipment owners. A shipment owner qualifies through an active, approved
business licence for the workspace. The warning has an explicit unconfirmed
state and advises users to work with a transporter they trust. It excludes the
current shipment and exposes no other shipment details. Example Network shows
this scenario as an illustration. The signed-in map starts with live private
data or an invitation guide when empty.

Apply schema 252–255 before publishing clients that use the new contracts. Retain
vehicle, connection, and Tracking history during recovery. Resolve a rejected
rollout with a forward migration that keeps the example-only public boundary.
See [current release status](PROGRESS.md) for local and hosted evidence.

## ADR-092 — Public provider fleet maps and video covers

The provider profile uses the public Capacity feed filtered by its canonical handle, including all cursor pages. The fleet directory retains entries without a public map location. Independent and fleet owners can explicitly attach a YouTube cover. A separate optional ID preserves the privacy of historical personal media. Migration 237 adds that field to the existing profile commands.

## ADR-091 — Sponsor schedules on Featured

A regional sponsor placement can appear on its scheduled dates even when the provider roster is empty. Web and Expo show one placement at a time. Admins and staff with the Featured grant manage the same catalogue. Migration 236 adds optional artwork to a placement. FEAT-SPN-001 covers public fields, expiry and playback.

## ADR-090 — Route signed-in Support by open workload

Registered shippers, broker workspace members and Transport Providers can contact Support. New conversations use the active workspace or the member’s own account. An available agent with Support permission receives the next conversation according to their open-chat count. The longest idle agent wins a tie. There is no per-agent ceiling. When no eligible agent is available, conversations wait in arrival order and assign when staff return. Admins manage team availability and permissions. FEAT-SUP-001 and migrations 232–233 cover this change.

## ADR-089 — Per-load links and codes replace anonymous email Tracking (2026-11-17)

FEAT-TRK/SHP/ENT/IAM/MOB-001 / BASE-FE/BE/DEP-001. The owner requires BOTH an
expiring unique URL and a separate generated code. Brokers can create Pending
provider sessions or share existing authorized shipments. Pending sessions have
no vehicle position and are private agreed-work preparation, never demand posts.
The broker selects a discoverable assigned truck through network-first search. Migration 231 binds a request to the truck and its current driver. The signed-in authorized fleet owner or assigned driver with Tracking permission can accept it. Guest credentials grant viewing only. New fleet drivers start with Tracking permission enabled. Fleet owners retain control of it.

Migration229 adds private sessions and hash-only revocable links. Tokens and
codes are independent random credentials with separate keyed digests. Link life
defaults to7days, bounded30days; unlock grants only that session for at most
5minutes, with saved expiry/revocation/consent rechecked on every read. Guest
grants carry no proof, approval, review, sharing or account ownership. Anonymous
email OTP/lookup and old email-wide grants are retired; account sign-in stays.

Actual registered customer owners and authorized business members retain account
shipment lists. A provider can select one registered shipper or broker at creation, or add that
single partner later under migration230. Only new explicitly unpartnered records
accept that command. It locks the shipment/session, binds the account ID once and
preserves operational history. A broker's customer follows the guest link on an
external record. Broker-first connection opens the same provider shipment detail,
with the same assignment, location and status permissions. Neither starting order
queues anonymous Tracking mail. Broker sessions retain actual account owner
IDs and separate proof-backed authenticated approval/review. No fake email,
recipient digest or customer account satisfies a historical command.

NR-13/36/61/76 require actual desktop/phone/Expo tasks, denial checks, current
installed definitions and bounded diagnosed fixture repair. Qualify228+229 locally
before exact hosted source/SQL/backup/rollback review. Rollback disables new link
use while retaining history; old clients cannot reopen anonymous email access.

## ADR-088 — Demo planning is independent of vehicle size (2026-11-15)

FEAT-CAP-001 / FEAT-MAT-001 / FEAT-SIM-001. The owner explicitly removes the
small-vehicle/local-only assumption. Give every configuration the same authored
city, regional and longer Route/Area choices. Preserve actual Empty/Partial and
load facts; remove the import rule forcing larger configurations to Empty/100%.
An explicit record-bound discovery manifest preserves existing fixture sharing
and location precision without making either depend on size.

Planning is separate from a captured location and from fictional movement
courses. The source-only refresh verifies real canonical settlements and refuses
unknown points before writing. Exact simulator, private and handover inputs stay
reserved until their scenarios are separately changed. Matching eligibility,
direction, coherent endpoint/area AND predicates and publication permissions do
not change. Local correction snapshots and locks exact synthetic rows, refuses
scope/row drift and preserves unrelated fields and history. Hosted data changes
require their own reviewed target, backup, rehearsal and scoped rollback.

The full gate exposed six additional exact corridor evidence records outside
the13 reserved vehicles and city-Area examples using their center as a vertex.
Preserve every catalog evidence record and the profile scenario's exact page/
Preferred baseline, then validate the complete catalog before writing. Areas use
three through five actual other settlements strictly around their center, with
an honest covering radius; insufficient verified geometry yields a Route example.
Seven other public fleet descriptions follow their saved Preferred plan. These
are authored fixture choices, never rules limiting an owner's service distance.

Initial local readback before that correction:130 capacity plans,27 Preferred plans and16 restored Partial
signals; among113 smaller vehicles,31 routes under40km,27 over100km and25 Areas.
Distances are point-path sums, not measured road mileage. The real API passes
five matching and15 denial checks. Browser/Expo review and full release gates
remain separate; this is not evidence of hosted installation.

## ADR-087 — Bind the existing hosted pilot without restoring old authority (2026-11-15)

FEAT-SIM-001 / FEAT-SEC-001 / NR-82/83/84. Local fixture UUIDs do not name the
existing production-pilot records. Migration227 atomically maps only unused
private simulator catalogs and ten pinned function bodies to that namespace.
It refuses active/previously-used controls, mixed identities, catalog/body drift,
changed eligible owners/drivers and co-owners. Function owners, execution ACLs
and security configuration are preserved. A database without pilot records is
unchanged. Engine-command demo authority remains unchanged.

NR-86 hardens this exact PILOT mode: synthetic enrollment has one authoritative
helper rather than an inherited alternative OR branch; only the reviewed direct
transport, profile and protocol identity qualify. A separate owner-only scope
helper locks the exact organization and memberships before profile/device/vehicle
locks in the first callable binding, preparation and public provisioning boundary.
Four measured two-session races prove both ownership orderings; direct
co-owner/wrong/missing-protocol denials preserve enrollment state. The LOCAL
branch and ordinary real-device path are unchanged; no broad shared-lock rewrite.

Seven existing scopes qualify; fleet-03/06/08 are excluded because their old
fleet authority is no longer current. Capacity owner/sharing drift pauses the
affected target. Preparation creates virtual bindings while leaving controls off
and source choice, consent, public facts and saved observations untouched.
The signed worker validates the bounded database-selected target list before
work. An isolated rollback test models the namespace, restores all original
constraints/triggers before assertions, tests refusals, saves seven direct
reports, applies three Capacity phases, rejects replay and stops without deleting
positions. The Capacity activation guard requires the old local-only Tracking
example absent and both reserved Tracking lanes disarmed. Other Tracking function
bodies, ACLs and all existing notification/outbox checks remain unchanged;
forbidden notification insertion and Tracking arming refuse with unchanged queues.
No hosted write or activation is established. Rollback stops/disables both lanes
and restores the previous application artifact if needed, preserving pilot
bindings/constraints/history. Reversing those data bindings is a separate review.

## ADR-086 — Netlify-only fictional movement (2026-11-15)

Owner cost constraint, later November15: use only a few hours daily. Set both
native demo schedules to09:00–11:00 Africa/Addis_Ababa (06:00–08:00 UTC), with
runtime server-time checks at dispatch/background/application boundaries.
Motion stops scheduling its next report at closing; an accepted Capacity
transaction may finish. Outside hours no new automatic work starts, while saved
facts and age labels remain. The prior32.622-second window extrapolates to
326.22 movement credits per30days at this duty cycle, before other usage; this
is no hard account spending limit. Keep auto-recharge off and purchases separate.
No schema, source choice, consent, customer workflow or discovery coverage changes.

Status: owner selected; adapter and migration226 locally implemented. Hosted
installation, exact-source full qualification and activation remain pending.
BASE-DEP-001 / FEAT-SIM-001 / FEAT-GPS-001 / FEAT-SEC-001 / NR-82/83/84.

Keep the existing Capacity scheduler and add a separate minute motion dispatcher
with a bounded background window. Supabase owns window arbitration, saved due
times and leases; the application derives approved geometry and capture time.
Workers cannot select coordinates, identity, source or observation time. Preserve
the30-second minimum, five-second capture guard, sole-owner/driver/source proof,
Manual refusal, REAL takeover and existing obscured public/private projection.
Direct positions carry private NETLIFY_DEMO provenance; the public Demo label
does not claim hardware or a decoded GT06 packet. Real tracker hosting remains
separate and no VM is required for this selected fictional demo.

Default-off site/project-pinned functions use the existing distinct motion HMAC,
separate from Capacity/gateway/session credentials. Same-site Functions settings
are not physical secret isolation. A service-only stopped-state preparer creates
only exact virtual fixture bindings, preserving source choices and consent.
The direct lane retains bounded gateway-scoped30-day retention. Stop waits on
accepted transactions, revokes its window/leases and preserves history. Rollback
disables the new controls and restores the previous app artifact if necessary.

Two local handler/database windows save18 updates each with zero failures and
leave normal Capacity unchanged. The final32.622-second window is a local timing
receipt; it does not certify Netlify runtime, full source CI or a free hosting
allowance. Review the actual account plan and continuous compute estimate before
activation, then apply existing owner-reviewed SQL/config/backup/restore gates.

## November14 — Capacity links follow the current vehicle publication

FEAT-CAP-001 / NR-81: a linked Capacity ID identifies a vehicle's current
authorized offer, rather than permanently selecting one append-only publication.
The repository adapter performs at most two indexed identity reads when a link
ID is present, then passes only the resolved ID into the existing audience and
filter projection. Identity reads disclose no rows and cannot grant access.
Missing history stays restrictive; read failures stop before the projection.
Ordinary map requests have no additional identity reads. No schema, grants,
provider enforcement, scheduler or saved history changes.

Web and Expo selections, open detail panels and initial selection camera fitting
use the stable vehicle identity across publication replacements. Current DTOs
still own every displayed fact. A completed authorized omission clears selection;
background pause, generation cancellation, pagination and bounded retry remain.
This repairs the actual local80→60 publication failure, not a new manual refresh
step or an activation of simulated movement. Hosted rollout retains its gates.

Current account-only Capacity sharing is specified in [FEAT-CON-001](../specs/features/FEAT-CON-001.md)
and [FEAT-SHR-001](../specs/features/FEAT-SHR-001.md). Earlier decisions below
record the designs accepted at their dates; their email-only Capacity and
platform-Brokerage clauses were superseded on October 24. Public-link Tracking
still uses its own email authorization.

## ADR-085 — Netlify Capacity scheduling and isolated development (2026-11-14)

Status: source and selected disposable-database qualification complete; hosted
runtime, actual candidate UI and full release qualification pending. Native
runs43561193938 and43614507599 establish the selected SQL and Capacity/profile
concurrency evidence recorded in [PROGRESS](PROGRESS.md).
BASE-DEP-001 / FEAT-SIM-001. No hosted simulator activation or development
database creation is established by this decision.

Use a separate native Netlify scheduled function for the fast Capacity lane.
Every minute it submits one signed, bounded request for at most two due actors
to the existing durable controller. The controller retains approved demo-only
bindings, sole-owner and human-takeover checks, leases, idempotency, phase order
and a minimum120-second per-target interval after completion. Expected healthy
per-actor activity is120–180seconds; actual scheduler/database evidence remains
required. No sleeps, persistent loop, backdating or catch-up batches are added.
The optional one-actor/30-second container is an alternative: explicitly stop it
before enabling Netlify. A site environment flag cannot prove another host stopped.

The function is default-off with its own enable/kill flags and pinned production
site/origin checks. It uses only the Capacity-purpose HMAC key and endpoint;
Netlify's same-site Functions environment does not physically isolate each
function's secrets. Independently hosted containers retain their narrow injected
environment. Slow world/profile/team/sharing and reserved Tracking lanes retain
their separate controls and qualification; enabling global dispatch does not
authorize those lanes. Raw GPS TCP/Traccar and synthetic movement remain separate
services, credentials and hosting, independent of this HTTP Capacity adapter.

Run normal Next.js/Expo processes against an isolated managed Supabase development
branch when the full local container stack is unavailable. The guarded bootstrap
accepts operator-verified nondefault, data-less branch metadata and development
keys, performs read-only checks, and exclusively creates a private environment.
It does not seed data, configure email or qualify schema/browser workflows.
Keep production credentials out and retain loopback-only fixture guards.

Use the explicit `simulator-db` operations diagnostic on a native GitHub runner
for fresh migrations221–225, inert controls, security checks, strict browser
fixture preflight and rollback SQL/isolated GPS clone regressions. Its
`diagnose/simulator-db/**` push lane does not replace full PR/main CI, actual
desktop/phone/Expo review, concurrency proof or release/backup gates. Stop the
unsuccessful nested-VM workaround; Docker startup alone is not app acceptance.
Rollback leaves both scheduler switches off or restores the prior application
artifact; no schema change is introduced by this adapter.

## ADR-084 — Curated scenario catalog and coherent demo activity (2026-11-13)

Status: owner-directed reconciliation in progress, FEAT-SIM-001/004 and
FEAT-GPS-001. The owner requires comprehensive predefined business states and
believable routes rather than arbitrary generated field combinations.

Use versioned server-owned scenarios, explicit eligibility/preconditions and
ordered events. Select only compatible predefined values; preserve the chosen
scenario/seed/step so a run can be replayed. Related changes use existing atomic
domain commands; independent location, capacity and profile events have separate
cadences. Several demo actors may advance in bounded batches without sharing a
global transaction or overwriting every field at once.

Approve entire ordered corridor sequences. Known city names alone are not route
validation. Moving synthetic fixes need qualified road geometry and source/hash
evidence, bounded travel/dwell and continuous progress. Do not call city-center
lines or the earlier offset rectangles road-following movement. An explicitly
stationary reporting scenario is distinct; unqualified movement fails closed.
Keep trusted operator demo enrollment, source consent, real-data takeover,
privacy, normal-account denials and emergency stops at the write boundaries.

The existing deterministic capacity fixture is a starting point, not proof of
comprehensive behavior. New percentage states must reach the normal command,
database timestamp and UI before being called implemented. See the
[scenario design contract](operations/SCENARIO_SIMULATOR_DESIGN.md). Catalog,
local acceptance and production activation remain separate checkpoints.

## ADR-083 — Phone/GPS updates and isolated demo services (2026-11-13)

Status: owner-directed implementation and verification in progress;
FEAT-GPS-001 / FEAT-SIM-001 / FEAT-CAP-001 / FEAT-MOB-001. No new hosted
service or simulator activation is established by this decision.

New locations come from an explicitly selected phone or GPS source. Retire manual
point mutation at UI, application and database boundaries while preserving dated
history, current-driver ownership, privacy radii and independently agreed Tracking.
Never relabel a manual point, manufacture phone consent or silently choose GPS.

Keep the real tracker gateway and recurring marketplace simulator independently
deployable, with separate stores, credentials and controls. An operator-owned
demo provenance marker plus exact current bindings is required at every simulated
write; normal signup and editable metadata cannot grant it. Relevant projections
show trusted demo classification independently of the latest sensor source.

Qualify protocol input, saved state, authorized projection and changing UI, including
restarts, stale/replayed input and genuine-account denial. A running container or
polling page is not proof of a deployed GPS feed, push realtime or native Android
permission/background behavior. Hosting/cost/access and physical-device evidence
remain separate from source implementation and local synthetic tests.

## ADR-082 — Share the minute scheduler without combining work authority (2026-11-11)

Status: local implementation under release qualification, BASE-DEP-001 and
FEAT-NOT-001. Netlify's published deployment previously invoked push every
minute, access-email recovery every two minutes and managed operations every
fifteen minutes. The latter two schedules each created another background
invocation, consuming roughly 24,000 avoidable scheduler requests per month.

One existing minute schedule now selects the same UTC due minutes and dispatches
the existing signed background endpoints in parallel with native push. The
background workers retain their own HMAC, queue leases, limits and independent
failure behavior. Netlify's `next_run` identifies the intended minute if a
scheduled invocation starts late. The old dispatcher functions are removed
from the deployable functions directory so they cannot remain extra schedules
or become unauthenticated HTTP triggers. Demo-world, cargo-photo cleanup and
the separately hosted GPS listener are outside this change. Rollback is the
previous published application artifact; no schema or environment change.

## ADR-081 — Business workspace context and explicit recipient authority (2026-10-18)

Status: **design approved October18; local implementation under release review**, FEAT-ENT-001.
Schema160–175 and the matching application are implemented and tested locally;
hosted publication and commercial entitlement enforcement are not claimed. The
user confirms retirement
of platform Brokerage and special Loadgistic capacity access; paid provider and
business workspaces; retained free recipient access; one primary Tracking owner;
status-only invitations and owner-authorized staff location access. Smaller
Capacity/Tracking circles and all-source current truck location are required.

Use one verified customer identity with explicit active workspace membership and
workspace-local roles/permissions. Preserve current provider organization/profile
anchors and histories. Do not enable dormant SHIPPER/RECEIVER global roles as a
shortcut: the older Auth/mobile projections chose one provider membership and
excluded usable enterprise accounts. A business staff invitation is not platform
Team creation; existing platform administrator/Support identities remain separate
and web-only. Do not automatically convert retired Brokerage-only staff.

For Google Play review, registered synthetic identities may exercise a normal
business workspace only inside a durable synthetic partition. Membership,
invitations, recipient discovery, Capacity email/team grants and Tracking
attachment/read must reject real-to-sample and sample-to-real access, including
stale or disabled reviewer records. A sample business is not public test data.
Migration176 adds this local boundary after schema175; its hosted installation
requires separate exact SQL review and release evidence under FEAT-PLY-001.

Keep Marketplace/My workspace as the area model. The customer business opens its
scoped Capacity map; Capacity/Tracking/Account are its primary destinations. Named
workspace switching preserves position without combining records. Invitations,
removal, last-owner handover/deletion, API authorization, cache/draft keys and
notifications must all use actor plus workspace and current resource grants.

Preserve email-only grants. Sharing offers Email address or Business account;
the latter searches registered businesses and selects the exact public business
identity. Saving it knowingly grants that workspace's permitted team access,
including later permitted members, without another recipient acceptance gate or
per-employee approval by the publisher. Company names and email domains are not
authority. Do not silently convert personal/exclusive shares or the old
privileged LOADGISTIC audience into business access.

Separate Tracking route/status, live-position, viewer-management and owner
approval authority. The primary owner can invite restricted email viewers and
explicitly grant named current staff position access for a particular shipment.
Business admin membership is insufficient; staff cannot grant themselves live
position or unloading approval. Free recipient audit needs a typed recipient
actor rather than a fictitious profile. Enforce projections before SQL/API/
stream/client delivery, and clear cached position after revocation.

Add an assignment/source-revision-bound Tracking location resolver for the
current selected GPS/phone/manual report. Current telematics only feeds Capacity;
the old independent phone Tracking contract cannot be silently treated as this
integration. Preserve private raw telemetry, honest source/time/radius, location
duty and terminal shutdown. The draft proposes maxima20km Capacity/10km Tracking
and10km new defaults; obtain UI/radius review before altering runtime behavior.
Old obscured fixes keep their original radius until a valid fresh fix/re-save.

Introduce workspace commercial entitlements separately from user activity and
shipment authorization. Do not revive retired billing adapters or block free
recipient/safe-completion rights. Pricing, included seats, grace/lapse behavior,
payment provider and Android purchase design remain open. Google Play digital
software subscriptions need their own compliant checkout review.

Retire platform Brokerage compatibly at RPC/HTTP, guest sessions, workload,
notifications, old Expo and UI boundaries. Keep software Support/handover delivery
and private history intact. Loadgistic's brokerage later has ordinary customer
membership/grants; it receives no software-administrator private-data shortcut.

Rejected alternatives: hiding buttons while endpoints remain usable; global role
reenablement; company-name/email-domain based sharing; whole-inbox copying;
position hidden only by CSS; automatic staff/plan privilege; forced paid recipient
accounts; old plan-mode restoration; rewriting historical radii; database reset.
Exact implementation, backups, privacy regressions, owner visual review and hosted
rollout follow the ordered plan in FEAT-ENT-001. References are its primary-source
navigation, workspace-switching and Play-payment documents.

## ADR-080 — Isolated protocol gateway and provider-owned fleet devices (2026-10-15)

Accepted implementation under FEAT-GPS-001. Use pinned official Traccar6.16.0
for protocol decoding, network sessions and capability-specific command encoding.
Keep a dedicated persistent PostgreSQL gateway database and a durable bounded
bridge into private Loadgistic device/location/command records. Do not implement
ad hoc vendor decoders, expose gateway administrator access to app clients, infer
ownership from IMEI, or use an in-memory WebSocket subscription as ingestion
durability. Protocol identity plus immutable gateway/device binding and provider
assignment epoch define attribution. Only enabled protocol ports are exposed;
unknown registration is disabled. Capacity projections remain approximate and
display actual published GPS/phone/manual source. Raw telemetry is private and
does not change agreed Tracking behavior, capacity status or sharing permissions.

Providers manage their device assignment and selected location source in Fleet;
admins provision exact identifiers. Engine cut/restore has separate fresh-owner,
short-lived confirmation and device-side stationary-interlock requirements.
Real engine cut is unavailable for unqualified hardware/firmware profiles; demo
relay commands cannot enable it. Versioned model/protocol capability claims need
actual packet evidence and physical tests; a simulator is not hardware approval.
The isolated synthetic simulator is opt-in/local-only. Hosted infrastructure,
credentials/firewall and SQL need exact reviewed rollout; no new billing or
production-network change follows automatically from this ADR.

Privacy-specific adapter exception: actual6.16.0 rehearsal proves its6.3
changelog deliberately removes device foreign keys from positions/events. API
DELETE204 therefore leaves raw positions behind. The previous4.0 cascade
assumption is invalid. Keep provisioning, assignment and commands on documented
APIs. For verified account erasure only, accept a separate janitor-only definer
function that purges at most500 exact-device raw rows total/call, after durable
pre-delete binding proof, independent administrator-owned scope and confirmed
device-ID/unique-ID absence. Preserve every other device. Never report completion
until exact raw history and bridge payload absence is verified.

Prevent a cached tracker connection collecting new data after disable/erasure:
an unlinked numeric-ID tombstone in the private gateway adapter blocks position
and event inserts for that retired device. It retains no IMEI, unique ID, owner,
coordinates or job linkage. This is collection suppression, not an engine action.
Reopening an account never silently removes the tombstone or re-enables a device.
The ordinary bridge cannot call these functions or edit scope/tombstones. Hosted
installation still requires separate exact review, backup and monitored rollout.

Primary references: [architecture](https://www.traccar.org/architecture/),
[official containers](https://www.traccar.org/docker/),
[protocol documents](https://www.traccar.org/protocols/),
[configuration](https://www.traccar.org/configuration-file/),
[scaling](https://www.traccar.org/horizontal-scaling/).
Pinned retention evidence:
[6.3 foreign-key removal](https://github.com/traccar/traccar/blob/v6.16.0/schema/changelog-6.3.xml).

Hosting recommendation, October21 (provider choice remains open; this is not a
deployment authorization): keep GT06 ingress on one Docker-capable Linux VM and
keep the coordinated demo workflow as its own signed Netlify scheduled/background
function pair, separate from managed operations. A GPS packet-test container may
connect to Traccar over the VM's private Docker network; the workflow simulator
does not use TCP. Netlify/Supabase are not the public device socket host. Compare
provider-specific IPv4/TCP, persistent storage, firewall, backup and region
support before any resource is created; see
[DEMO-GPS-HOSTING.md](operations/DEMO-GPS-HOSTING.md). The workflow worker and
remote test adapter remain unimplemented, and the local migration ledger must
be reconciled before adding durable job receipts.

## ADR-079 — Provider-owner fleets and truthful truck authority (2026-10-14)

Accepted planned change; implementation/tested/visually approved/deployed remain
separate. Supersedes ADR-076's one-truck **owner** limit, preserving its atomic
lifecycle, current-driver, unfinished-Tracking and history safety requirements.

Every provider owner is publicly Transport Provider and may manage multiple trucks
and employees. Preserve both organization and personal-provider owner anchors,
Auth IDs and histories. Extend employment with an exclusive alternative personal
provider employer anchor; it must never masquerade as employee-owned scope. Use
explicit current driver assignments for all trucks. A driving owner keeps map
Home and only one current driving assignment; a fleet-only owner keeps fleet Home.

A new truck is Draft. Going Live is separate from registration, retirement,
availability and sharing audience. Every provider may take one active truck Live
without document approval. More than one Live truck requires a current review
confirming provider ownership,
or confirming the operating licence in their name for an owned/financed purchase,
qualifies fleet publication. The owner corrected 'lease' to mortgage/financing; ordinary
rent/permission to drive/manage does not qualify. Ownership, financed licence and
permission have separate evidence/badges; no universal licensing-law claim is made.

Store additive private relationship attestations linked to exact approved source,
truck and provider beneficiary, with audited revocation/expiry. Generic legacy
approval and self-declaration do not establish title or licence holder. Public
projection emits safe facts and full live/disclosable fleet counts, not private
holder names/files or totals inferred from the displayed page. Assignment-specific
driver permission remains distinct. Loss of qualification with multiple Live trucks withholds discovery until the
owner withdraws all but one or supplies current qualification. A single Live truck
remains eligible. Preserve Live choices, recipients, proof/history and ongoing
Tracking access. Retired trucks restore to Draft; explicit serialized Go Live
rechecks the unreviewed one-truck limit. No automatic choice of a surviving truck.

Rollout requires exact legacy-publication impact, protected backup/restored clone,
negative authorization/catalog/concurrency checks, compatible web/Expo and owner
visual/hosted approval. No live change is authorized by this ADR. Rollback must not
restore one-truck uniqueness after multi-truck writes or delete newly valid data.


October13 local continuation (FEAT-FTR-001 / FEAT-TRK-001 / FEAT-MKT-001):
Featured shares one turn history per actual truck type, including mixed Sunday,
and restarts completed types to keep eligible days populated. Retain old global
history and manual schedules; migration137 is independent of new mobile builds.
New Tracking keeps catalog pickup/via/delivery snapshots behind the existing
shipment authorization, with planned-route maps and the existing obscured point.
No new routing provider, exact GPS collection or broader proof access is added.
People search and truck filtering have separate state; applying a profile to the
map is explicit. These changes are locally verified and await visual/release
gates; they do not describe an already deployed replacement.

ADR-071 follow-up, October 8: public HTTP discovery always uses the current
profile/sharing-aware cursor query, including callers carrying the obsolete
overview parameter. The older service-only raw aggregate is not an HTTP mode.
Search eligibility may omit document-category work only when no document filter
requires it; profile-card metadata retains complete default categories. This
preserves the approved experience and authority while reducing measured SQL work.

### ADR-078 — Android Expo push with a private committed-event outbox (2026-10-08)

The owner selected Expo/FCM closed-app notifications. Reuse current Support,
Brokerage and handover authority, not Realtime/publication or another chat system.
Private service-only installations/bindings and an additive transaction outbox
retain notification intent independently of a running mobile client. Small SQL
triggers observe real committed incoming replies, assignment, visible staff join,
end/resolution and handover; they contain no message/contact/proof data. Snapshot
rechecks suppress stale/read/revoked events before attempts. Verified member Auth
session and exact guest capability remain distinct; staff stays web-only.

Use Expo's fixed HTTPS send/receipt endpoints through a bounded adapter, stable
Android event tags, leased work, retry/backoff and invalid-token cleanup. A Netlify
scheduled function runs once per minute in published deploys; its explicit flag
starts off. It does not depend on a visitor poll or delay normal chat responses
with provider HTTP. Registration starts a baseline, never replaying old history.
At-least-once external transport and OS restrictions prevent an exactly-once or
guaranteed-banner claim. The existing in-app feed/receipts remain authoritative.

The phone's strict notification-destination contract is dependency-free shared
domain code. Server registration schemas and provider adapters stay out of that
native import graph. Expo-web substitutes a browser adapter; verify the actual
Android bundle/startup in addition to typechecks and browser review. The first
installed preview exposed and corrected a server-schema/Zod import that those
earlier checks missed. Existing event/destination and authority rules are retained.

Firebase project is loadgistic-f082a (59430603227), package com.loadgistic.app;
EAS target falmatad/loadgistic a2d7e0a9-2fe4-4188-804e-40d8c3486ac7. Public config
is validated locally; private FCM credentials go directly to EAS. No Firebase
Auth/database or another project's settings are needed. Scoped native dependencies
require a new APK. Implementation/tested/configured/device-approved/published are
separate states; hosted migration/flag/credential/build gates remain owner-bound.

### ADR-077 extension — Saved driver handover and browser delivery (2026-10-08)

The existing 117 handover command already commits completion and releases device
Tracking. Project that saved timestamp and OWNER/STAFF kind to the currently
authorized assigned driver; preserve the command, proof/history and recipient
semantics. Private migration 126 stores only per-driver alert acknowledgements,
not another approval queue. Fetching cannot acknowledge it; an explicit Open
Tracking action can acknowledge the exact saved version. Current active role,
shipment access and assignment are checked in service-only commands. Health adds
the driver-handover marker so new clients cannot silently run against old schema.

Browser alerts use Notifications permission from an explicit control and a small
notification-only service worker scoped to `/_loadgistic-alerts/`, which cannot
control app-page navigation. No fetch handler, offline/private cache, push
subscription, Realtime publication or new provider is added. Open-site polling
continues in a background tab only when browser alerts are enabled; browser timer
throttling/suspension still applies. Known routes are validated by sender and
worker; clicking reauthorizes in the destination, never manufactures chat Seen.
Generic system copy excludes messages, contacts, routes and proof. Permission or
worker failures leave in-app alerts working. Per-identity hashed delivery records
and browser locks suppress tab duplicates; obsolete scope/approval notifications
are closed without changing backend state. Native foreground alerts use the same
saved projection; Expo browser preview uses the browser adapter. Closed native
apps still need separately configured push credentials, a new build and device
acceptance. Keep these limits explicit in rollout evidence.

## ADR-077 — Explicit chat reads and scoped alerts (2026-10-07)

FEAT-NOT-001 adds visible-message Seen receipts to existing provider Support and
visitor Brokerage chats. Fetching, queue previews, sending and assignment cannot
prove a message was viewed. Clients acknowledge the highest displayed sequence
only in a focused foreground chat; covering menus/documents block native reads.
The exact signed guest capability or current verified member/team scope is
reauthorized in service-only PostgreSQL commands. Read state stays separate from
awaiting-reply work and no joined state claims continuous online availability.

October14 visibility recovery: web dialogs can stop covering an already
intersecting message without producing a new intersection or focus event.
Reuse each successful authorized200/304 receipt poll to recheck the existing
geometry/occlusion reporter. Keep its focus, current sequence, assignment frame,
server acknowledgement and403 guards; fetching still does not itself prove
reading. This adds no timer, polling frequency or optimistic Seen. The focused
component regression fails before and passes after; the exact public
Updates/consent/Seen browser flow and revoked-access reload now pass locally
under FEAT-SUP-001. Production promotion remains separate.

Support retains IDs/files/chronological historical order and UUID history links;
new messages use a parent-row-serialized sequence. Per-side monotonic cursors
retain truthful shared team Seen. Each new assignment has its own agent unread
position, with an epoch that detects even A→B→A handoffs. The visible-frame command
rejects a delayed old assignment. New private cursor tables have RLS, no browser
ACLs and no Realtime publication. Health requires all four chat compatibility markers
before a matching client is considered ready.

Authorized bounded snapshots contain counters and safe state, never message
bodies, routes, contacts or internal notes. Contextual bell/badge/toasts reuse
existing navigation in workspace and signed-in public Marketplace headers.
Private web surfaces hide on pagehide and reload persisted restores for current
authority; this is covered with explicitly simulated lifecycle events and a real
revoked-permission reload. An initial snapshot is silent; bounded event memory prevents
replay sounds and ignores older work merely entering the 40-item feed. Optional
web sound starts only through a user gesture; failure never blocks chat. Native
foreground alerts are implemented without claiming OS push or sound delivery.

Unread and the current worker’s assigned work take priority over a waiting backlog
in the bounded feed; full totals remain untruncated. Message event time includes
the latest actual message, since transport sends need not change request status
timestamps. A failed-before/passing-after 45-chat SQL case proves this correction.

Local migrations 122–125 extend local 121, with protected pre-122/pre-125 dumps and
rollback-only command rehearsals. Applied migration files remain immutable.
Hosted ledger is still 114. Do not deploy a new client against the old schema,
roll it back across data migrations blindly, or describe a dump as restored proof.
Full backup restoration, production plan/approval and matched artifacts remain
separate release gates. Direct customer-to-provider inquiries and closed-app push
remain pending scope decisions; no new communication or provider credential was
installed. Focused evidence and unresolved acceptance are in MOBILE_IMPLEMENTATION
and TRACEABILITY; owner visual review is still pending.


## ADR-076 — One independent driver, one current truck (2026-10-07)

The owner combines self-managed drivers and owner-operators into the visible
Independent driver account. Canonical identity is SELF_MANAGED_DRIVER; legacy
OWNER_OPERATOR inputs/projections remain compatible without re-creating Auth,
providers or handles or rewriting historical applications. Fleet transporters
and company drivers retain their existing scopes.

Ownership is a truck declaration (OWNED or PERMISSION, including rent), separate
from reviewed documents. Existing unknown declarations stay null until chosen;
never infer ownership from an account category. An independent provider has zero
trucks before registration and at most one active truck afterward. Enforce this
with a partial unique index plus exact-provider row locking, not only menu hiding.
No driver/fleet management, truck picker or direct restoration is offered.

Change truck requires the expected current ID and explicit confirmation, then
archives that truck and creates its replacement in one transaction. Unfinished
Tracking blocks the change; validation failure rolls back the entire operation.
Old signals go Off Duty and remain on the old vehicle with its documents,
private grants, approximate locations and shipments. The replacement receives no
old review, recipients or location. Concurrent/stale/foreign changes reject;
administrative restoration cannot violate the active-truck constraint. Previous
trucks remain visible as read-only history. Trailer changes remain separate.

Migration 121 is additive and refuses pre-existing multiple-current-truck data;
there is no automatic customer data correction or deletion. New app health checks
require its private compatibility marker as well as migration 120 retirement.
Retain a matched one-truck/no-plan rollback artifact and review exact live
preflight/backup/restore evidence before rollout. Old apps cannot register another
independent truck without the new declaration; do not weaken the database to
keep an obsolete multi-truck control working. Local acceptance and rollout state
are recorded in FEAT-FLT-001, TRACEABILITY and MOBILE_IMPLEMENTATION.

## ADR-075 — Provider access without commercial plans (2026-10-07)

Owner correction supersedes ADR-050's paid-activation option: the only current
revenue service is arranging transport. Provider operating authority depends on
active identity, linked workspace and role/driver permissions, never a trial,
subscription row or paid period. Signup creates identity and workspace atomically
without plan lookup or trial insertion. Web/native/admin UI offers no billing
controls; stale HTTP/service/SQL charge and activation commands reject before
uploads or mutations. Historical rows, private files and audits remain protected.

Migration 120 preserves function signatures, ACLs and tenant/driver guards while
retiring billing mutations. A private platform-control marker lets new app health
fail closed against an unmigrated database. That marker is schema compatibility
evidence only; it cannot substitute for behavioral, catalog or backup checks.
Existing setup verifiers check historical read privacy and write retirement rather
than enabling paid mode. FEAT-BIL-001 and traceability record current local evidence.

Rollout requires an exact reviewed migration on a restored protected backup and
a compatible no-plan application artifact. The earlier plan-gated production
app is not a valid post-120 rollback for newly created no-subscription accounts.
Fix forward or restore a reviewed compatible application; any database recovery
needs its own exact owner authorization. Never fabricate trials, reactivate
charging or delete history as a rollback shortcut. Local implementation only;
hosted migration, exact release gates and publication are not claimed.

## October 6 truck detail composition — FEAT-CAP-001 / FEAT-MOB-001

Owner rejected a flat vertical truck-info stack. Use an illustrated identity header,
parallel transporter/driver groups with related actions, paired update ages, and
compact web document disclosures. Keep a centered modal and all existing details.
Native reuses the same hierarchy for available projection fields; this visual task
does not widen its API or invent unavailable call/document controls. The web
fallback company phone belongs with the transporter, not the driver. Preserve
entity-specific review meaning, translations, privacy and map-return behavior.
Focused browser evidence is in `.local/truck-profile-verified.log`; owner review
of this composition and native device verification remain outstanding.

## October 6 map inspection revision — FEAT-CAP-001 / FEAT-MOB-001

The owner replaced the automatic selected-truck drawer/sheet with one on-demand
compact detail card shared by truck, location, capacity and regular-service info.
Selection itself shows permitted geometry only. Closing details keeps selection;
Results/selection close restores discovery. Preserve account-free/public and
email-private access boundaries, map instance/camera, drafts and contact/profile
and document access. Selected truck uses teal; signal colors retain their meanings.

Owner accepted moving information controls to the side, then requested an X
attached to the truck circle and a centered information modal with light dimming.
The modal's close action retains selection. The truck's exit restores the camera
saved before selection without clearing filters/search/drafts. These are separate
actions; the results handle still opens results deliberately. Query/private scope
changes remount the map and discard the old camera snapshot.

Web uses native HTML dialog modality with an explicit keyboard focus loop and
focus return. Native uses React Native Modal/onRequestClose, positioned from the
map's measured frame. The modal blocks map gestures until dismissed. Ordinary
content sizes naturally; only records exceeding available height scroll. Route
places are ordered with direction connectors, area boundary places form a set,
and update age is separate. Applications translate explanations, never record
labels. These changes need fresh visual review and native device verification.

Research: ArcGIS explicitly supports edge-docked popups, especially for mobile
(https://developers.arcgis.com/javascript/latest/references/map-components/components/arcgis-popup/).
Mapbox supports interaction-triggered contextual detail
(https://docs.mapbox.com/mapbox-gl-js/example/popup/). The labeled side controls
are our design inference for this task, not a prescription from either source.
No map SDK or backend changes are required for this presentation.


## ADR-072 — Driver location before owner-managed capacity

FEAT-FLT-001 / FEAT-CAP-001: an assigned driver can save a device-obscured
location without capacity-edit permission or an existing capacity record. A
service-only RLS-protected per-truck latest-fix table separates this prerequisite
from publication. Owners can reuse only the current active driver’s fix; their
own device position remains denied. GPS does not publish capacity or refresh its
availability age, route, visibility or load preferences. History stays in existing
capacity/audit records; the new table is a latest snapshot, not a tracking trail.

Migration 113 preserves current driver/vehicle/workspace checks and explicitly
rejects missing GPS fields for publication and duty changes. The workspace reports
whether owner-authored capacity exists so Off Duty does not hide the ability to
resume that setup. Assigned location starts with an explicit driver action.

The migration is local only. Before hosted release, rehearse 102–113 against a
fresh protected backup and verify exact-candidate SQL/security/browser gates.
An app rollback may leave the protected snapshot table and compatible RPC changes
in place; do not delete fixes or weaken permissions to restore an older interface.

## ADR-071 — Profile discovery over authorized capacity projections

FEAT-MKT-001 / FEAT-LST-001: only profiles with matching available truck/driver
pairs appear in discovery. Free text matches public profile identity, office city
and published prose, never private contacts or truck-only facts. Companies and
people appear in the results drawer; only truck/driver pairs appear on the map.
All truck/document filters apply before both results and map eligibility.

Migration 112 uses PostgreSQL simple text parsing and the existing extensions
schema pg_trgm for conservative all-word matching and stable relevance ranking.
No search vendor, new exposed table or copied search dataset is introduced.
Service-only functions reuse the authorized public/private projection contracts,
then group and paginate profiles at 15 per response. Explicit company/profile
search loads matching map cursor pages independent of the starting viewport.
Keep the internal search row projections aligned with any future capacity
permission/projection changes. Local timing is not a production-scale benchmark;
measure query cost with production-sized data before expanding scale assumptions.

App rollback restores the former search presentation; read-only SQL helpers may
remain until separately reviewed removal. Migration 112 is local only, with owner
visual approval and fresh release rehearsal still required.

## ADR-070 — Durable Brokerage conversations through authorized application APIs

The owner superseded callback-only Arrange transport on 2026-09-27. FEAT-TRQ-001
adds request-scoped private messages, preserving four-field intake and independent
Brokerage assignment. Visitors receive a signed HttpOnly seven-day browser capability
bound to a random submission secret; request IDs or matching contact data do not
grant recovery. Existing callback rows cannot be adopted as chats. Staff reads and
writes recheck current Brokerage permission and assignment; visitor projections
exclude internal notes and identity credentials. Message retries are idempotent.

Foreground delivery initially uses bounded three-second conditional API polling,
visibility/panel pauses and durable cursor catch-up. No new browser SQL/RPC grant,
Realtime publication, anonymous Auth identity or realtime signing credential is
introduced. Supabase private Broadcast is a future adapter after scoped visitor
identity, channel revocation and fallback evidence exists. Delivery failure never
becomes an online-agent claim or automatic retry of an ambiguous write. NR-01–05,
NR-08–10 and NR-13 apply. Additive migration 110 runs locally first; app rollback
retains all messages and access history.

Expo/React Native development builds are the recommended native direction;
[mobile readiness](MOBILE_MONOREPO_READINESS.md) records shared-package boundaries
and the staged migration. No application relocation or native app is claimed.

## ADR-069 — One capacity page with separate public and recipient scopes

FEAT-MKT-001 / FEAT-SHR-001 / FEAT-LUX-001: `/` defaults to Open to the public;
`/?view=private` selects Privately shared with you under the same introduction.
The old `/shared-capacity` route preserves query parameters and redirects to the
private view. Locked private rendering contains only the base map and email form;
it calls neither capacity projection. Existing email OTP and signed recipient
sessions authorize the private projection. Switching audiences uses full navigation;
logout/expiry returns to the private gate and browser-history restoration rechecks
the session. Private metadata is noindex. This creates no group-membership model,
database migration or hosted setting change. Rollback can restore the separate
page/navigation while retaining all grants, OTP and session contracts.

## ADR-068 — Assign an owner-added Driver before email-code verification

FEAT-FLT-001 / FEAT-IAM-001: retain the actual email when adding a company Driver. An owner-scoped preflight checks eligibility before the supported Supabase Auth admin create-user call, with email confirmation false and no password/session. A locked registration command rechecks owner, exact Auth email and pristine/same-fleet identity before membership and conservative permissions. Existing assignment/publication/Tracking identities remain stable; no roster-to-account remapping is needed. Unconfirmed identities cannot obtain a current-user projection. Normal email OTP supplies login proof, without a second invitation-acceptance step for these new drivers. Older pending invitations retain their existing flow.

Do not auto-confirm, change hosted Auth settings, adopt an existing provider/staff/other-fleet identity or delete an identity after an ambiguous provider response. Auth success followed by database failure leaves a harmless bootstrap for retry. Commands revoke browser execution; Auth/profile and organization locks serialize competing registrations. The Add UI can roll back while retaining records and the email-confirmation guard. Owner-only production rules remain in force. Supabase documents the supported [createUser API](https://supabase.com/docs/reference/javascript/auth-admin-createuser); local inbox/browser evidence must prove the actual login path.

## ADR-067 — Persist random Featured rounds without changing saved rosters

FEAT-FTR-001: the owner chose weekly subsets until every eligible exact truck-and-Driver pair has been selected. Migration 098 records selections in a private, RLS-enabled ledger and randomly draws unseen pairs under the existing generation lock. The round spans all seven existing truck-type themes; an exhausted theme waits rather than repeating while other eligible themes remain. Newly eligible pairs join the current round; inactive pairs do not block completion. This is random selection, without scoring or learned ranking.

The existing daily ceiling (1–12), distinct-Driver rule and 07:30–09:00 window remain. Actual roster size determines equal presentation time. Saved days and manual drafts are preserved. Published historical pairs seed round one; manual curation can override automatic fairness. Selection is a reserved turn, not proof that a visitor watched it. Opaque pair IDs intentionally survive roster deletion so edits cannot reset rotation. No private profile data is duplicated in the ledger.

RLS, explicit browser privilege revocation, service-only generation and the unique round/pair key are mandatory (NR-01/03). Apply 098 transactionally before worker rollout. Rollback restores the prior generator while retaining history; do not delete rosters or the ledger. Local rehearsal and application preserve existing roster fingerprints; hosted migration and release are separate. Focused SQL tests cover round exhaustion, random draws, changed eligibility, retries, history retention and denial.

## ADR-066 — Restore automatic map loading; defer the aggregate UI integration

FEAT-LST-001 / FEAT-GEO-001 / NR-13: the owner rejected the unapproved map modes
and loading controls introduced with ADR-060. The local repair removes that
integration and restores round clusters, truck markers and automatic sequential
cursor loading for the filtered viewport. Panning cancels the prior chain;
selected truck identity survives replacement. Do not silently truncate matching
results at 140. Server page limits and existing SQL authorization/viewport filters
remain; the aggregate RPC stays available but is no longer used by the map.

This supersedes ADR-060's client modes and retention cap, not its SQL filtering
or permission rules. Cumulative viewport memory is not capped; national-scale
aggregation is deferred until it can preserve interaction and completeness.
No schema or hosted configuration change is needed. Rollback restores the client.
Focused tests precede owner local visual review; full release gates follow that
approval, and deployment requires a separate explicit request.

## ADR-065 — Deny direct browser Data API requests before SQL

FEAT-SEC-001 / FEAT-IAM-001: migration 097 installs an invoker-rights request
guard in a private schema. Only the actual service_role, or an authenticated
request for the public caller-bound identity RPC, proceeds. Request headers
cannot assert server authority. Auth, server persistence and geography remain
compatible; direct REST and GraphQL calls by browser roles are denied.

Reject existing unrelated hooks rather than replacing them. Verify activation
through HTTP with bounded polling; PostgreSQL notification is not proof of
effective API configuration. Keep RLS, grants and advisor gates as independent
controls. This is an additional API boundary, not an owner-rights workaround,
and it provides no guarantee for Realtime, Storage or direct SQL. An incident
bootstrap may apply this same repeatable artifact before the ordinary ordered
migrations. Retain containment on rollout failure; no automatic open-access
rollback. Tests cover SQL roles, live local REST/GraphQL and browser workflows.

## ADR-064 — Business data stays behind authorized server commands

FEAT-SEC-001 / FEAT-IAM-001: browser roles have no direct privileges on public
application tables, views, sequences or columns. Retained membership after
account deactivation must not provide a second mutation path through old RLS
policies. The existing caller-bound current_user_projection RPC remains available
to authenticated sessions; server adapters retain service access and perform
actor/tenant checks. RLS remains enabled as defense in depth.

Migration 096 revokes application relation ACLs and the three legacy browser
policy-helper RPCs, including independent column grants and future postgres
public-table/sequence defaults. It excludes extension-owned objects and leaves
provider ownership, Auth, Storage, data and history unchanged. A catalog gate
rejects reintroduced grants or unapproved application definer RPCs; rollback-only
role tests cover active/inactive sessions and preserved own-identity/service
access. Apply before promotion. If compatibility fails, stop and repair the
adapter; rollback must not restore broad browser grants.

## ADR-063 — Separate agent inspection from production authority

FEAT-SEC-001 makes routine production inspection read-only and project-scoped.
The owner chose owner-only production changes on 2026-09-17; no automation
identity is selected. The agent prepares/tests changes; the owner applies hosted
writes, protection settings, merges and deployment. Future automation requires a
new owner decision and verified credential/approval separation.
A classic PAT, GitHub admin session or database-owner password in the same agent
process defeats this separation; local scripts and token-prefix checks cannot
provide it. Existing credentials must be replaced/revoked by the owner after
recovery access and limited replacements are verified. Do not strand the owner.

Provider-owned PostGIS metadata receives a narrow owner-executed RLS/ACL repair.
No extension relocation, system catalog edits or ownership takeover is included.
CI replays the owner step on isolated local services, rejects every unprotected
public table and proves role denial plus service spatial operations. Production
must receive the same verified owner repair before promotion. Routine advisor
monitoring requests only project identity and security findings and fails closed
on unavailable/malformed results or warning/error findings. The workflow has no
production write secret. Provider protection/identity setup remains explicit
owner work; it is not claimed complete by adding repository files.

## ADR-062 — Public metadata is safe before rendering

F19 / FEAT-PRV-001: final JavaScript filtering did not protect intermediate query
results included in Next development RSC debug serialization. Migration 095 moves
contact visibility into a service-only published-owner SQL projection and returns
image presence without its private Storage path. A bounded name query returns
only the first whitespace-delimited Driver name, including tabs/newlines, for
active Drivers. Public rendering no longer fetches hidden contact values, image
object paths or full Driver names. Authorized image delivery keeps its existing
private adapter. Rollback-only SQL and independent/company public-profile HTML
privacy checks passed on desktop and phone.
Apply 095 before the adapter; preserve the additive functions during rollback.
This local reproduction used synthetic data; hosted exposure was not observed.

## ADR-061 — Incremental Support polling

F05 selects incremental polling, the audit's supported alternative to push.
Migration 094 supplies a service-only authorized conversation revision without
transcript bodies or private file fields. HTTP compares a scoped ETag only after
current actor/assignment or guest-digest verification. Unchanged requests return
304; member/staff pages refresh only when their revision changes. Queue revisions
use existing bounded authorized inbox ports. Launcher revisions also include
presence, history cursor and read intent. Read receipts alone do not change a
conversation revision. Hidden/history pauses, no overlap, failure backoff and
unsent drafts remain part of the contract. No Realtime vendor or credentials.
SQL and desktop/phone conditional-response/denial/draft assertions passed locally.

## ADR-060 — Bounded spatial overviews and private database filtering

F06 / FEAT-LST-001 / FEAT-MAT-001: migration 093 preserves existing public and
private authorization, and filters private capacity in PostgreSQL before the
page limit instead of scanning 1,000 candidates in application memory. Invalid
bounds fail closed. Public overview requests return at most 200 status-separated
power-of-two world-grid cells and no detailed trucks. Cell anchors represent
actual intersecting published evidence. The visitor opens an area for bounded
truck details and can return to the overview. Detailed windows retain at most
140 trucks, including one selected truck; stale viewport responses are ignored.
Private views use the same bounded viewport lifecycle with audience-scoped detail.

Stored conservative map envelopes and GiST indexes narrow current/regular
geometry before exact predicates and expensive detail projection. Generated
columns require table rewrite/lock planning; their existence is not evidence
that the planner uses the intended index at national scale. Latest-state
eligibility still precedes projection so old public capacity never replaces a
new private or Off Duty signal. Existing owner-scoped 12-truck fleet paging is
preserved. Local SQL, representative EXPLAIN/scale and desktop/phone browser
checks passed. Opposite-status label collisions take precedence over same-status
neighbors; a failing unit reproduction and both dense-map browser regressions
verify that fix. Apply 093 before the application; rollback the application
first and retain additive geometry until separately reviewed removal.

## ADR-059 — Confirmed email changes and retained account deactivation

F09 / FEAT-IAM-001: the owner chose deactivation with retained history. Both
account actions require a fresh current-email Auth code and a signed HttpOnly
handoff bound to actor, action, target and phase. Email replacement uses the
actor's own Auth session and provider confirmation links. Migration 092 mirrors
only confirmed Auth email changes into the same profile identity; public contact
channels, roles and memberships stay separate. No provider settings are changed.

Closure requires literal confirmation, recent Auth proof and no active Tracking,
owned trucks, assignments, other active fleet members, pending invitations or
open member Support. It disables provider access and public visibility, retaining
Auth identity, profiles, shipment/audit/file history and membership links.
Platform-team accounts cannot self-close. Fleet organization/profile locks,
post-lock invitation reauthorization and active-owner/participant triggers
serialize new work with closure. Four observed-lock-wait concurrency cases passed.
Global sign-out is attempted after persisted deactivation; application commands
continue to check persisted activation. Account controls fail unavailable before
an external Auth action if 092 is missing. Real local inbox/browser email and closure assertions passed on desktop/phone.
Local Auth auto-confirm completes on the new-inbox link; hosted two-link
enforcement remains a separate rollout check.

## ADR-058 — Audited truck and Tracking recovery

F10 / F04 / FEAT-FLT-001 / FEAT-TRK-001 / FEAT-ADM-001: migrations 090–091
permit current owners and Operations-authorized staff to retire/restore trucks
and correct, reassign or cancel nonterminal Tracking with reasons. Company
drivers cannot perform owner recovery. Retirement blocks active Tracking,
ends assignments and publishes a fresh Off Duty row; restoration does not
resurrect a historical capacity signal. Tracking commands lock the shipment,
require its observed revision, preserve private before/after audit history,
revoke cancelled guest access and fence locations from the previous assignment.
Status/location writers recheck authority after obtaining the shipment lock.
Customers-authorized workspace corrections change a bounded business name only.
The admin Tracking map uses current obscured coordinates and shares the same
location fence and travel-phase rules. SQL rollback assertions passed after
092–094, as did queued former-Driver status/location denials. Desktop/phone browser assertions passed. Apply schema
before the client and preserve recovery/file history during rollback.

## ADR-057 — Reserved private Support reply attachments

FEAT-SUP-001 reuses the existing private upload inspection policy and bucket for
one optional JPEG/PNG/WebP/PDF on a required member or staff reply. Migration 089
reserves a service-only object reference after current conversation authorization,
then repeats authority and atomically attaches the file to the audited message.
Recent and historical projections expose only ID, display name and MIME; every
download rechecks current conversation permission and disables caching/sniffing.

Pending uploads are capped at five per actor. Failed reservations retire; stale
pending rows become eligible after one hour. Failed/unacknowledged Storage writes
also retain a one-hour grace period for late object arrival; only acknowledged
uploads whose message commit failed are eligible for immediate cleanup. Cleanup claims at most 20, retries
unacknowledged deletion after five minutes, and deletes metadata only after bytes.
An ambiguous commit response cannot retire an ATTACHED row. Attached files retain
closed-chat history. Foreign keys prevent silent metadata loss during a future
account/conversation purge; that workflow must drain private objects explicitly.
The existing quarantine inspection policy remains unchanged.

Apply 089 before publishing the UI and cleanup worker. Rollback hides upload UI
while retaining metadata and cleanup; do not drop the table or restore old read
projections after files exist. No new vendor, credential scope, bucket, Realtime
transport or retention policy. Local verification does not authorize hosted rollout.

## ADR-056 — Explicit foreground Tracking location controls

The assigned Driver chooses the existing 1, 3, 5, 10, 20 or 40 km privacy radius
for the next saved travel location. Radius selection does not rewrite past events.
The existing location RPC and its ten-minute cooldown remain authoritative; a
throttled result is waiting, never a new successful save. Browser memory records
only a confirmed save time, and a reload defers to the server cooldown.

One browser runner serializes location acquisition and travel-status acquisition.
Hiding or leaving the screen invalidates pending GPS callbacks and aborts any
in-flight fetch where possible. A request already received by the server cannot
be recalled. This is a browser lifecycle control, not a new server trust rule.
Both Driver and recipient guidance state that location sharing requires an open,
visible Tracking screen and pauses on phone lock or screen closure. No background
service, vendor, database migration, permission or location frequency is added.
Rollback can restore the UI without changing stored events.


## ADR-055 — Complete public fleets through bounded server pages

Public transporter profiles render 12 active trucks per page, ordered by platform
number and ID, with an exact whole-fleet count. Server page input is an integer;
invalid syntax starts at one and stale/out-of-range pages clamp to the last page.
This follows existing list navigation and keeps browser history usable without
accumulating the entire fleet in client state.

Migration 088 adds one service-only owner-scoped fleet projection and active-fleet
page indexes. Its bounded evidence summary keeps independent provider identity
and reviewed truck evidence stable across pages. The existing capacity function
receives an internal vehicle ID restriction before latest-state selection; all
current privacy, Driver eligibility and publication predicates remain intact.
The application no longer scans six capacity batches or stops at 96 signals.

No business rows, ownership or permissions change. The prior capacity function
definition was retained in ignored local recovery material before local apply.
Deploy migration 088 before the app; application rollback can retain the additive
read functions and indexes. Profile fleet paging does not implement national
viewport discovery, private spatial filtering, or a concurrent-user benchmark.


## ADR-054 — Driver-controlled public portraits with revocable image references

Active Drivers own their public photo, including Company drivers and accounts
with limited plan access. Publication needs explicit consent; there is no fleet
owner/admin portrait editor. The public opaque image URL is distinct from account
identity and is usable independent of roster placement. Replacements/removal and
inactive identities deny subsequent no-store reads; downloaded copies remain
outside the platform's control.

Sharp 0.35.4 is already installed through Next and becomes a direct pinned runtime
dependency. The server bounds decoding, rejects format mismatch/animation, applies
orientation and re-encodes a 512-square JPEG with metadata stripped before private
quarantine/inspection. No new bucket or vendor is added: driver-portrait objects
use the existing private provider-profile bucket with a reserved UUID path.

Migration 087 reserves PENDING metadata before Storage writes, then activates under
profile/upload locks. Old images retire transactionally. Ambiguous activation
responses can retire only still-pending uploads, never an active image. Bounded
cleanup claims retired/stale pending objects into a terminal DELETING state before
Storage deletion; the existing signed worker retries failures. Cancelled
in-flight uploads retain metadata until their bounded Storage attempt finishes
or ages out. Portrait Storage requests have a 30-second timeout. This prevents
cleanup/activation races and retains operational retry evidence without public
paths or personal audit payloads. Future account deletion must drain portraits.
Schema precedes UI/worker rollout; UI rollback retains metadata and cleanup.
Hosted publication remains a separate, unapproved step.

## ADR-053 — Account maintenance separates shared names from private phones

FEAT-IAM-001 and FEAT-FLT-001 retain the existing shared display name rather than
introducing a second private alias. The editor states where the name may appear;
a Company driver's active fleet copy follows self-editing. Account phone is
private and optional. Neither self-editing nor owner fleet-contact editing may
copy a newly entered phone across the private/public boundary. Existing signup
and invitation initialization remain unchanged.

A strict session-actor command with two editable fields is available during
limited plan access. It grants no target-user, email, role or lifecycle authority.
Service-only SQL repeats validation/activation under existing row-lock ordering,
with contact-free audit details. There is no new Auth vendor operation or browser
profile grant. Migration 086 precedes UI rollout; reverting UI retains saved data
and the fleet phone-isolation repair. Email changes and account closure need
separate identity/retention contracts. Hosted rollout remains unapproved.

## ADR-052 — Explicit antivirus-optional pilot uploads

On 2026-09-13 the owner explicitly removed mandatory antivirus as a pilot
requirement. BASE-DEP-001 now permits `UPLOAD_SCANNER_BACKEND=validation-only`:
size/signature/MIME validation, private staging/buckets and domain-authorized
reads remain; no virus-free verdict is asserted. Health carries
`uploads-not-virus-scanned`. Managed-scanner failures still deny uploads and
never select this mode implicitly. Private PDF evidence is downloaded with
no-sniff and restrictive document headers. See `UPLOAD_POLICY_2026-09-13.md`
for residual risk, verification and reversible rollout requirements.

No dependency, schema change, public bucket or relaxed tenant access is needed.
This is a deliberate policy revision, not a claim that file signatures detect
malware. Remote deployment and a real hosted upload remain separate gates.

## ADR-051 — Verified company-driver invitations and complete Fleet lifecycle

FEAT-FLT-001 / FEAT-IAM-001 use a separate seven-day, email-scoped invitation
record. Creating it does not create a Driver, Auth identity, membership, truck
assignment, or verification outcome. Email OTP and Google keep their existing
identity proof; a verified recipient explicitly accepts into a single fleet.
Only a pristine bootstrap or an explicitly offboarded driver returning to that
same fleet is eligible. Existing providers, other fleets, suspended accounts and
platform identities are not silently transferred. Acceptance locks organization,
profile, identity and invitation state, rechecks the inviter's current authority,
and commits membership/Driver/permissions/audit together.

New operating permissions start off. Owners assign one active truck and choose
Capacity/Tracking access. Driver listing and assignment now agree on active
same-organization membership; all fleet assignment/removal writes serialize on
the organization. Contact changes update the Driver and profile together.
Confirmed removal revokes membership, assignments, permissions and profile access
but retains history. Old invitation replay cannot restore removed access.
Truck corrections preserve identity/ownership/history and never implicitly turn
a rigid truck into an interchangeable tractor.

Invitation notifications reuse the existing bounded managed email adapter and
local Mailpit. A persisted invitation plus a leased delivery attempt gives honest
sent/failed state, a rate-limited explicit retry, and cancellation. There is no
new mail vendor or background queue. A notification carries no access token:
the recipient must verify the invited email and accept. Delivery failure cannot
erase the invitation. SMTP is not claimed to provide exactly-once delivery.

Apply additive migrations 081–082 after 077–080 and before publishing the client.
New functions/tables are service-only; direct browser Driver/member writes are
revoked to prevent bypassing acceptance. Local schema and migration history are
updated; hosted rollout is pending. Rollback restores the prior client and scoped
function definitions while preserving invitations and history; do not restore
unsafe browser mutation grants. The new-fleet desktop/phone workflow, rollback
security matrix and existing Fleet/trailer verifier provide local evidence.

## ADR-001 — Next.js on Node.js

The application uses Next.js App Router on Node.js. This corrects the prior bare-Node implementation and provides server rendering, structured routing, route handlers, PWA compatibility, and production deployment paths.

## ADR-002 — Local SQLite adapter

Use Node's built-in SQLite for deterministic offline persistence. Keep all persistence behind repository functions and include a Supabase PostgreSQL/RLS target. SQLite remains a local and test adapter; public production remains blocked until repository and identity parity are proven against Supabase.

Superseded by ADR-041. The historical adapter remains only long enough to support the reviewed migration; it is not an accepted application runtime after PostgreSQL cutover.

## ADR-003 — One canonical shipment

A request, load, and operating shipment use one record. UI terminology changes by workflow stage, but data is not copied into a second entity.

## ADR-004 — Minimal capacity

Capacity is truck-level and intentionally direct: Empty, Partial, or Off Duty; Empty-only FTL/PTL/Both acceptance; optional Multi Pick and Multi Drop; assigned-Driver approximate area; an undated Empty Service area or Empty/Partial Capacity route; Public Market or Private network visibility; and separate capacity/location freshness. Direct service is implicit. Partial implies PTL and requires a Capacity route. Empty and Partial remain discoverable with explicit age labels until the provider selects Off Duty; a full or unavailable truck is Off Duty and is not shown in discovery.

## ADR-005 — Server-rendered forms

Use normal HTML forms and Route Handlers for most actions. This is resilient on weaker devices and connections and reduces unnecessary client-side state.

## ADR-006 — Linked executable specifications

Use Markdown specifications with validated YAML front matter. Base specs define frontend, backend, and deployment constraints; vertical feature specs link to them and express material behavior with Given/When/Then scenarios. Completion requires tests and rollout evidence, not documentation alone.

## ADR-007 — Pragmatic hexagonal and DDD boundaries

Adopt ports/adapters, SOLID dependency direction, and DDD vocabulary without mandating class-based implementation. Pure domain functions remain preferred for deterministic rules. Extract explicit outbound ports as adapters multiply; do not perform a speculative rewrite of the working SQLite MVP.

## ADR-008 — CI as a release guardrail

GitHub Actions performs locked dependency installation, specification and source validation, tests, TypeScript checking, a production build, and desktop/mobile Chromium workflows with read-only repository permissions. Dependabot maintains npm and workflow dependencies. Branch protection should require the `validate` and `e2e` jobs before merge.

## ADR-009 — Browse permission is not shipment-party permission

Treat Open and Partners load visibility as authenticated read-only discovery. Participant shipment activity, proof files, and execution transitions require an actual shipment party: Business owner, assigned provider organization/profile, or administrator. Partners visibility requires a mutual Connected relationship to the shipment owner. Application and payment-proof approvals/rejections are terminal in the MVP. A separate internal-notes channel is intentionally retired; operational notes belong to governed timeline updates.

## ADR-010 — Browser fixtures are isolated from development data

Run Playwright against a reset, dedicated SQLite database, port, and `.next-e2e` artifact directory rather than reusing the local development server's standard `.next` output. The parent E2E runner restores Next's generated TypeScript metadata after Playwright exits. Local fixture credentials remain in setup documentation and test code, while public authentication pages render empty credential fields. This keeps test convenience from changing public UI, developer business records, tracked type metadata, or live generated modules.

The browser suite uses one worker because both viewport projects intentionally exercise one deterministic SQLite fixture and several owner-authorized workflows mutate shared state. Serial execution keeps role transitions and authorization assertions ordered and prevents concurrent Next development compilation from aborting navigation.

## ADR-011 — Driver home and temporary load proof

Self-managed Drivers land on their truck capacity control panel. Fleet transporters land on a company management dashboard and update truck capacity inside My Fleet, where every update remains attached to one real vehicle. Authenticated workspaces do not render a duplicate Capacity Market: Truck Market and Daily Featured Transporters use their canonical public routes while the active session is preserved. Retired `/app/capacity` addresses redirect to `/`. Driver Home remains the provider's map-centered capacity-management workspace.

Tracking is chosen when the provider creates a session: Status only or Status and approximate location. One ordered action panel shows Going to pickup, Loading, En route, Unloading, Complete, and Problem, disabling invalid actions. Loading, Unloading, and Problem accept one optional image; the travel and completion actions do not. For a location-enabled session, only the assigned Driver may submit a browser-obscured point, only during Going to pickup or En route, and at most once every ten minutes except an explicit retry. The customer map exposes the chosen uncertainty radius and never the exact device coordinate; leaving a travel state immediately removes location from the guest projection.

## ADR-012 — Visual trucks and staged contact disclosure

Use one image-backed cargo-configuration catalog across freight creation, driver Home, Fleet, and Capacity instead of tonnage labels. A Business may expose one designated load phone to authenticated transporters only through an explicit opt in. Receiver first name and phone are shipment-party data entered after commercial agreement; Freight assignment is blocked until both are present.

## ADR-013 — Discovery, Tracking, and authenticated directory

Keep one canonical shipment record while separating its UI by permission and stage. The Shipment Board is provider discovery plus interest. Every member role uses one My Shipments destination; Businesses receive Posted, Tracking, and History, while providers receive Interested, Direct requests, Tracking, and History. Tracking is an execution category rather than a separate destination. Recorded provider interests remain in that provider's workspace without becoming a Business-visible agreement stage.

An Agreed Shipment must bind one active provider-owned truck and its current Driver before it moves to Assigned. Fleet owners may choose any driver-backed truck in their fleet, company Drivers may choose only their own current truck, and owner-operators are paired with their own active truck. Shipment parties see the permanent platform number, make, model, cargo configuration, and Driver; plates remain operationally private.

Use one authenticated directory for Businesses, fleet transporters, and self-managed drivers. Business profiles support participant confirmation and completed-load reputation. Private account email and phone are never public-profile fallbacks; only explicitly maintained profile contacts are displayed.

## ADR-014 — Evidence-derived entity verification

Store verification as immutable-subject requests reviewed by administrators rather than mutable decorative booleans. A request identifies its subject type and ID, verification category, private file, submitter, state, reviewer, notes, and timestamps. Public badges are projections of approved requests. The initial categories cover identity, Business license, driver identity, vehicle ownership, and owner authorization; later document-name detail extends the catalog without changing historical records.

## ADR-015 — Declared-region coverage and explainable route matching

Store Business operating regions as member-entered city or regional names and store Public Profile coverage as explicit origin/destination route pairs. Render approximate routes only when both places exist in the reviewed Ethiopia place reference catalog; retain unknown member-entered places in lists and comparisons without inventing coordinates. Map lines and city markers indicate regional route relationships, not exact facilities, drive paths, live movement, distance, or serviceability.

For Businesses, route evidence counts canonical loads posted on a matching endpoint pair and the subset that reached tracked execution. For fleet transporters and self-managed drivers, it counts matching capacity reports and the subset of assigned shipments that reached tracked execution. Evidence is labeled Tracked activity, Reported activity, or Declared only; it is not a trust score or guarantee.

Shipment Board and Truck Board matching uses normalized recorded endpoint names. Results receive only three explainable strengths: both route cities align, one city aligns, or no recorded match. Matching affects filtering and order but never visibility, assignment, pricing, or authorization.

The public homepage centers Ethiopian makers, growers, processors, producers, and the small transport providers that connect them to markets. This reflects documented manufacturing and logistics priorities without claiming public-sector sponsorship.

## ADR-016 — Fleet-driver capability policy

A `DRIVER` may be either self-managed through a provider profile or employed through one transporter organization. Self-managed drivers retain full provider authority. Company drivers receive owner-controlled Shipment Board, Business contact, negotiation, and rich capacity permissions, with every command enforced in repository services and attributed to the acting driver.

Company drivers operate only assigned organization vehicles. Duty On and Off is a narrow command that remains available even when rich capacity control is disabled: Off Duty hides the truck, while On Duty restores the most recent owner-configured Empty or Partial facts only after the assigned Driver supplies a fresh obscured device location. If no prior active configuration exists, an owner must configure the truck first. The duty command never stamps old coordinates as newly refreshed. Fleet owners retain organization-wide visibility and non-location authority.

## ADR-017 — Mutual network and code-gated customer tracking

Model Business-provider relationships as three distinct meanings: a private Favorite owned by either side, a directional Pending request, and a mutual Connected relationship. Only Connected relationships authorize Partners-only loads and capacity. Existing saved relationships migrate compatibly to Connected. Company drivers do not mutate the company network.

Customer tracking is an additional customer-safe view, not a bearer link. Its
human-entered owner and review codes each carry 80 deterministic bits in
readable grouped formats. They and their stored keyed digests derive from one
dedicated server-only Tracking code secret, never the login-session secret, and
are omitted from URLs. Production rejects a missing, short, local-fallback, or
session-reused Tracking secret. Session-secret rotation therefore does not
change the code or persisted digest; it may expire a browser grant, which the
unchanged owner code can reopen. Rotating the Tracking secret requires an
explicit compatibility-key or code-reissue operation. An account or non-account shipper
or receiver who receives the owner code may unlock a five-minute HTTP-only
grant bound to the browser and load. Browser activity may refresh the grant;
five minutes without activity clears it. Assigned providers continue to see the
same real tracking events in their internal Tracking workspace and cannot
unlock the customer view.

Fleet owners edit capacity on one truck-specific Fleet page. They cannot declare or refresh the truck's current area, because the owner's phone or typed city does not establish the truck's position. An owner save preserves the latest assigned-Driver obscured area and its timestamp; no active signal may publish before that Driver has recorded one. Only an authorized assigned company Driver or self-managed Driver may submit an already obscured device area. Ethiopian nearest-city labels use the reviewed local place catalog, keeping exact coordinates and third-party API keys out of the request path.

## ADR-018 — Authenticated profiles stay inside the workspace shell

`/app/providers` and `/app/providers/[handle]` are the canonical authenticated Directory routes. Legacy `/companies` URLs authenticate and redirect into those routes.

Public Profiles are member-only operational screens. Keeping them under the role-aware app shell preserves the user's sidebar or mobile navigation when moving between Directory, Network, Capacity, Tracking, and a profile. The compatibility routes preserve old bookmarks without maintaining a second profile UI.

## ADR-019 — Local settlement catalog, load ownership, and virtual pooling

Store a repeatably imported Ethiopia settlement catalog in the local SQLite adapter. The preferred lightweight setup downloads `place=city|town|village|hamlet` objects nationally and `suburb|neighbourhood|quarter` objects in Addis Ababa through Overpass; an ignored Geofabrik PBF plus Osmium is an alternate input. Normal application search is local, starts after two characters, uses an indexed prefix query before a bounded contains fallback, and retains a built-in fallback. This avoids operating Nominatim or sending normal route searches to a third party.

Separate `load_owner_organization_id` and `load_owner_party_role` from shipper and receiver roles. The posting Business remains owner regardless of whether it ships or receives. External shipper or receiver identity is load-scoped and receives no account authorization; possession of the owner-distributed secret code grants only the customer-safe tracking view.

PSTL is a deterministic, read-only projection over viewer-authorized Posted PTL loads. Compatible origin and destination settlement coordinates create a virtual group. A group has no status, price, assignment, acceptance, or mutation API, and disabling it leaves every source load unchanged.

Shared-load discovery presents two modes in one workspace because both help a provider use one truck across multiple independently negotiated loads, while preserving their operational difference. Pool together uses complete-link endpoint and deadline compatibility so every member is compatible with every other member rather than being admitted through a transitive neighbor. Along the route builds bounded forward sequences where one load's drop-off is near the next load's pickup and the recorded deadline order remains feasible. Both projections are deterministic, re-authorized on read, and explicitly advisory because Loadgistic does not yet record enough cargo dimensions or scheduled appointment times to prove fit.

## ADR-020 — Authoritative routes, truck identity, and platform operations

Use `profile_routes` as the single durable source for member-declared route pairs. Business-facing UI calls these Freight Routes; fleet transporters and self-managed drivers see Preferred Routes. The legacy company-page corridor field is retained only for additive database compatibility and is not written or rendered as a second route model.

Current partial-capacity routes are undated published signals whose age follows the capacity update; planned truck routes remain dated capacity facts rather than profile declarations. Matching and maps combine the latest active route for the viewer's eligible trucks with stable profile routes, preserve each source label in operational data, and label an older latest route rather than silently dropping it. Past dated routes remain excluded. Comparison-map styling represents ownership rather than route source: all viewed-profile routes are solid blue and all viewer-owned routes are consolidated under one warm-brown dashed Your routes layer drawn above them. Current-partial and planned routes do not create separate comparison legend colors. Public truck capacity may show the owner's Preferred Routes for context without implying that every preferred route is the current truck movement.

Every vehicle receives one unique Loadgistic vehicle number. Migration 293 changed the prefix from `LG-TRK-` to `LG-VEH-` and preserved each assigned suffix. Existing references using the former prefix resolve to the same vehicle. Member discovery and Public Profiles use that number; license plates remain private operational data for the truck owner and administrators.

Deep workspace detail routes expose a Back link with a route-specific fallback that works before client hydration. A safe prior workspace page is reached by popping browser history so the control cannot create a two-page navigation loop.

Administrators receive bounded, searchable Operations projections across users, workspaces, trucks, company-driver authority, loads, latest capacity, network relationships, Business favorites, Preferred Routes, local service areas, and subscriptions. It excludes credentials, sessions, tracking secrets, exact coordinates, and proof paths. Account/truck controls, capacity removal, network/route moderation, driver permissions, and monthly or sponsored plan state are explicit audited commands. Immutable events, messages, reviews, evidence, and audit records remain history rather than generic editable rows.

The active Operations, Daily Featured, and Sponsor administration surfaces use
one Supabase-only platform-admin port. Service-role-only PostgreSQL functions
repeat responsibility checks, return bounded projections, and commit each
reversible command or roster/placement update with its audit row atomically.
Anonymous and ordinary authenticated browser roles cannot execute those
functions. A managed failure is surfaced rather than retried through SQLite.

## ADR-021 — Private low-rating moderation

Treat a completed-load Business rating as either public reputation or a private investigation report. Four- and five-star ratings publish immediately. One- through three-star ratings require a note, enter Pending, remain readable only by the submitting Business and administrators, and do not affect the subject's public count or average.

An administrator reviews safe load and participant context, records a required investigation note, and makes one terminal Publish or Dismiss decision. The original rating and note remain preserved for accountability. Moderation notifies the submitter and writes an audit record, but it does not automatically suspend an account or truck; those remain separate reversible Operations commands so a reputation decision cannot silently become platform enforcement.

## ADR-022 — Separate minimal and comprehensive development fixtures

Keep the default database reset and isolated automated-browser fixture small and
deterministic. Provide a separate explicit development-only stress command that
resets the configured SQLite database and creates deterministic records across
every application table and material workflow state. Refuse that command before
database access in Production, bound its scale, print only non-sensitive counts,
and validate foreign keys and domain ownership after generation.

Dense discovery and operational screens must request bounded result pages.
Directory, application, verification, and billing views use server-side search,
status filters where applicable, and pagination. The Operations landing view
uses compact per-section limits while an explicit search may return a larger
bounded set. This keeps the ordinary fixture fast while making realistic UI
density and relational integrity repeatable.

The standard stress profile includes a named cross-market cohort with unique
relationship pairs. Its documented accounts cover Connected, Pending,
Favorite-only, and Declined relationships plus Public, Partners, Direct, and
hidden marketplace records. Dense browser checks assert the expected named
counterpart or record on each relevant screen so fixture volume cannot mask a
relationship-authorization regression.

## ADR-023 — Workspace subscription access periods

Authorize paid platform access at the workspace boundary rather than per user.
Business owners and members share one Business subscription; fleet owners and
company Drivers share one Fleet Transporter subscription; a self-managed Driver
uses the subscription attached to its provider profile. Administrators remain
outside subscription enforcement.

Successful self-service signup atomically creates an active workspace and starts
a seven-day trial. Signup separately records Fleet transporter, Owner-operator,
or Self-managed driver so the workspace can request Truck ownership or Truck
authorization correctly. Company drivers are created by their named fleet and
are not a public signup type. Verification is not an activation gate. An administrator may
separately grant continuing sponsored access to a qualifying starting Business
from Operations; transporter categories cannot receive that decision. Standard
plan prices remain undisclosed until the commercial schedule is accepted. A
submitted proof records the amount actually paid, and administrator approval
opens a new 30-day period from review.

Expired, unpaid, and late-payment-review states preserve authentication, a
billing-focused Home, Account and payment submission, and logout. Server page
authorization and application-service commands both deny operating access, so
removing links is never the enforcement boundary.

## ADR-024 — Mixed local geography and bounded discovery queries

Model freight movement as Local, Long-distance routes, or Both where the actor
contract permits it. Local coverage is one reviewed place plus a 5–100 km
service radius and renders as a translucent circle; intercity coverage remains
an origin/destination pair and renders as a line. Comparison uses point-in-area,
area-overlap, or endpoint alignment only when structured coordinates exist.
Free-text landmarks remain useful operational labels but never become verified
geographic evidence.

Load pickup and drop-off points are execution data. The local SQLite adapter
keeps them on the shipment record but removes them from every Board, pooling,
directory, profile, and administrative projection. The load owner can review
points it entered; another shipment party receives them only after agreement.
The Supabase target stores those coordinates in a separate RLS-protected table
because row-level security cannot hide selected columns safely.

Discovery and operations screens own pagination at the query boundary. Queries
use deterministic ordering, explicit result limits, supporting indexes, and
batched verification summaries. Manual geographic filters execute before
pagination. Virtual PSTL grouping uses a bounded candidate window; owned-route
ranking evaluates the full authorized local result set so recency cannot hide a
valid match. Direct capacity detail uses an authorized identifier lookup rather
than scanning a Board projection. Repeatable data normalization is recorded in
schema metadata and does not run on every process startup.

## ADR-025 — Coordinate-authoritative route and proximity matching

Treat a catalog place reference and its persisted latitude/longitude as the
authority for every geographic filter, route comparison, map line, and profile
base. Country-qualified names remain presentation data. Ordinary text search
may inspect identity and descriptive content, but never city, route, region, or
current-area labels. A typed location without a selected catalog identity
cannot create or update geographic authority.

An intercity query is two independently adjustable endpoint circles. Direct
mode preserves origin and destination; Either mode also evaluates the reversed
orientation. Every fresh current-partial and eligible planned route belonging
to a truck is evaluated, then the lowest normalized worst-endpoint distance,
total endpoint distance, and freshness determine the explainable result.
Current truck location is an uncertainty circle: Prefer mode orders overlapping
areas first, Require mode excludes non-overlap, and neither mode exposes stored
coordinates.

SQLite registers one deterministic great-circle distance function and stores
additive references and coordinate columns for the local adapter. Legacy labels
are backfilled only when the place catalog or built-in Ethiopia fixture resolves
them unambiguously; unresolved records remain visible but cannot match. The
Supabase target uses PostGIS geography points, GiST indexes, and `ST_DWithin`.
This preserves one domain contract while allowing the production adapter to
execute indexed geographic predicates before pagination.

## ADR-026 — Availability freshness and native customer support

Model truck duty, cargo-space availability, and signal freshness independently.
Empty and Partial are On Duty; Off Duty is the explicit hidden state.
Empty and Partial remain visible during the early-market rollout when their
updates become old. Capacity age and approximate-location age are presented
separately and older records carry clear confirmation guidance. The public map
is geographic and unranked, so freshness never creates a provider ranking.
Only explicit Off Duty, deactivation, or unpublishing removes a truck from
discovery.
Partial live routes are undated signals whose freshness follows the capacity
update. Empty Specific routes may carry an optional upcoming travel date; dated
routes stop matching after that day, while undated routes follow signal freshness.
For Local or Both movement, the assigned
Driver's device-derived place is the service-area center; the Driver chooses only
a bounded 10–50 km radius. Pre-deployment Busy fixtures are converted to Off
Duty rather than inferred into a new capacity state.

Implement a deliberately bounded native support inbox instead of buying a
per-agent service or operating a second chat platform. Durable conversations,
text messages, assignments, agent state, and lifecycle events live in the same
authoritative persistence boundary as Loadgistic identities. The first release
does not include attachments, typing indicators, presence, voice, bots, or
external-channel message mirroring.

Use ordinary authenticated HTTP commands and refresh a visible conversation
every five seconds. Pause refresh when the page is hidden, return only the 50
latest messages, paginate queue/history lists, and index assignment and recency
columns. This is intentionally compatible with serverless Next.js because no
process-local connection is authoritative. Supabase Realtime may later notify
clients about committed rows, but PostgreSQL remains the source of truth.

One member may have one open conversation. Creation atomically assigns it to
the least-loaded available SUPPORT user below their configured open-conversation
limit, with deterministic oldest-assignment tie breaking. Otherwise it waits.
An eligible agent may atomically claim the oldest waiting conversation.
The member Support home always presents one primary lifecycle action: New chat
when none is open or Continue chat when one is active, with closed transcripts
kept under Past chats. The owning member, assigned agent, or an administrator
may close a conversation. Closing immediately frees capacity and restores New
chat for the member. Disabling an agent returns open work to the queue before
reassignment. Administrators triage the bounded queue through explicit Waiting,
Open, Closed, and All views while team management remains a separate section.

SUPPORT is a dedicated platform-team role excluded from workspace subscriptions,
marketplace, and tracking. New members receive Support responsibility only by
default. An administrator may independently grant Customer, Operations, Trust,
Billing, and Support responsibilities; navigation and every server query,
mutation, review, and private-file read enforce the same permission. Team
management and administrator authority are never delegated through these flags.
A customer reads only their own conversation; a Support-authorized team member
reads only assigned work; an administrator may supervise all.
Bodies are required, length bounded, rate limited, and unavailable after close.
Every assignment, availability change, staff change, claim, and closure is
audited without copying message text into audit records.

## ADR-027 — Identity-safe public Boards and decision-first capacity controls

Make the two-sided marketplace, rather than a long feature story, the public
homepage's primary product demonstration. The public Shipment Board and Truck
Board tabs use a dedicated anonymous server projection over current Public
records. The projection explicitly whitelists structured route, general-area,
deadline, price-mode, truck, capacity, flexibility, proof-signal, and freshness
facts. It excludes identities, contacts, handles, raw IDs, exact coordinates,
files, and free text so a member cannot smuggle personal data into the public
view. Every record action goes to sign in; Login also offers Sign up. This
demonstrates a changing real marketplace without exposing the authenticated
detail or contact surface.

Capacity publication follows the order in which a Driver works: Status & work
area, Visibility, Location & privacy, Route & loads, then Publish. Empty,
Partial, and Off Duty sit with Local, Long-distance, or Both in the first step;
Local or Both keeps its Local work-radius selector there. The location step
controls only current-location privacy accuracy and Request or Refresh. Keep a live route
attached to Partial space and imply PTL acceptance without a redundant selector.
Empty alone chooses FTL, PTL, or Both and Anywhere or a Specific route with an optional travel weekday/date.
Multi Pick and Multi Drop are optional; Direct and recurring-contract controls
are absent. The location map remains visible in the collapsed post-save summary
beside all saved capacity facts. Fleet owners use the same editor on a truck-
specific page but preserve the assigned Driver location and timestamp rather
than claiming their office device or a manual place as the truck location.

Fleet driver management follows identity, current truck, then allowed work.
Each company driver and each truck has at most one active assignment. A
reassignment ends both conflicting active assignments transactionally, retains
their history, and records the owner who performed it. An unassigned fleet
truck remains an active fleet asset but cannot publish on-duty capacity; legacy
unassigned signals are suppressed from discovery. Owner-operator trucks satisfy
the driver requirement through their owning Driver profile.

An eligible Driver screen starts a throttled browser geolocation watcher when
capacity or location-required Tracking mounts and clears it on unmount. Exact
coordinates are obscured before application state. Neither capacity nor Tracking
has a manual current-location fallback: only the assigned Driver's obscured device
position may update the truck or create automatic tracking events. Denial or
device failure is shown plainly with Retry location and browser-permission guidance.

Run local development explicitly with Next 15's stable Turbopack bundler.
Measure route compilation separately from repository latency and production
response time: first development visits compile on demand, while warm Board
queries remain bounded SQLite work.

## ADR-028 — Launch artifact and cloud boundary

Keep Node 22 and the security-patched Next.js 15 Maintenance LTS line during
launch stabilization. Defer Next.js 16, React, TypeScript, Zod, and Lucide major
upgrades to explicit migration work with their own UI and compatibility
evidence. Pin launch dependencies in the lockfile and reject high-severity npm
advisories.

Build a multi-stage Next.js standalone container as a reproducible local/demo
artifact. Run it as a non-root user, mount SQLite and uploads outside the image,
and treat `/api/health` HTTP 200 as liveness only. GitHub validates the same
container definition in a read-only `container` job in addition to quality,
build, and Playwright checks.

Do not claim that Netlify environment values or Supabase migrations implement a
cloud data adapter. Netlify Free is the bounded commercial-pilot runtime;
GitHub CI still produces the standalone Docker image as a reproducibility and
host-portability artifact. Public production remains blocked until the PostgreSQL
repository, managed identity, shared rate limiting, malware scanning, backup,
restore, and monitoring contracts pass. The credential-free handoff names the
required variables and operator steps without storing their values.

## ADR-029 — User-controlled capacity privacy and scoped trust evidence

Keep exact Driver coordinates out of application state, requests, storage, logs,
and marketplace projections. The Driver chooses a bounded privacy radius before
the browser displaces the device coordinate. Local, Long-distance, and Both
capacity may use 1, 3, 5, 10, 20, or 40 km. A long-distance Partial signal below
20 km carries a stronger safety warning without overriding the Driver. Only the
latest authorized capacity projection is discoverable. A Business Near me query
keeps its exact coordinate in browser memory, sends a separately displaced
one-kilometer search point, and compares that search area with truck uncertainty
circles. Results state possible-distance ranges and maps render circles rather
than truck pins. Optional exact Local shipment pins remain a different,
party-authorized execution record visible to the owner and, after agreement, the
assigned parties.

Verification badges describe narrow evidence rather than general trust.
Organizations require National ID, Business license, and Business address;
independent and company Drivers require National ID and Driver license. An
Owner-operator submits Truck ownership for each owned truck. A Self-managed or
Company driver's Truck authorization attaches to one Driver-truck pairing and
requires an expiry. An expired approval is not a current Verified badge. Category color makes the evidence inviting to inspect,
but every badge retains text, icon, scope, status, review date, and expiry.
Private documents remain owner/admin-only, and marketplace notices require
members to perform their own current checks before an agreement.

## ADR-030 — Public capacity marketplace and provider-owned guest execution

Replace the authenticated two-sided demand marketplace with a public supply
marketplace. Capacity seekers do not create accounts or post shipment demand.
They browse an explicit public Capacity Board projection, optionally compare it
with a browser-held location, inspect published provider microsites, and contact
providers using only the contact methods each provider has made public. Fake
Business accounts, demand records, interests, network relationships, and shared-
load projections are purged from the local product dataset; no current
navigation, public projection, or mutation depends on them. This supersedes the
demand-side and Partners/public portions of ADR-003, ADR-004, ADR-011, ADR-012,
ADR-013, ADR-015, ADR-017, ADR-018, ADR-019, ADR-020, ADR-021, ADR-024,
ADR-025, ADR-027, and ADR-029 where they conflict; their historical records and
unrelated privacy, audit, fleet, and bounded-query decisions remain valid.

Represent supply with four deliberately distinct signals. Each truck has at
most one current Empty or Partial record and chooses exactly one undated
geometry: Empty may use a green Driver-obscured current radius or a yellow
structured current route, while Partial is route-only. A separate violet circle
always shows the Driver-selected location privacy accuracy. Each truck may also
have one orange next trip with an optional future date. Each provider may
publish multiple undated blue dashed recurring routes and cyan dotted permanent
working-radius areas, explicitly labeled as market signals requiring confirmation. Off
Duty hides only the current signal. Compatibility logic maps resolvable legacy
fields to the closest current provider-capacity concept without inventing
coordinates. Unresolvable route geometry becomes radius availability.

Public discovery uses deterministic opaque cursor pages of 12 through 16 items.
The secondary List presents one explicit page at a time with accessible Previous
and Next controls, while the primary Map may progressively append bounded pages.
Cards stay lightweight. Only one shared map client and tile layer load on demand;
a card action selects that record on the shared map. Exact visitor
coordinates remain in browser memory and the server receives only a separately
displaced search point. Exact Driver coordinates are displaced in the browser
before submission. Public projections expose uncertainty circles and structured
route evidence, not truck pins. All Leaflet surfaces use one central build-time
HTTPS tile configuration and visible linked attribution. The bounded beta may
use the exact direct OpenStreetMap community endpoint with a launch warning
while traffic is low; it is not an SLA. Content Security Policy permits only
the resolved tile origin. Loadgistic does not proxy, prefetch, scrape,
bulk-copy, or self-host community tiles on Netlify. A reviewed provider can
replace the URL and linked attribution without changing map components.

Only transport providers receive public profiles. A validated unique `/@handle`
resolves to a published microsite with bounded theme colors, public fleet and
capacity projections, provider-controlled phone, WhatsApp, email, and website,
and an optional allowlisted YouTube identifier that loads a player only after
visitor intent. Hidden contacts are absent from HTML and public APIs. Arbitrary
CSS, HTML, scripts, and external embeds are never accepted.

After an agreement made outside Loadgistic, the owning provider creates the
shipment execution record using its own truck and Driver. Separate high-entropy
shipper and receiver codes are stored only as digests and unlock short-lived,
party-scoped guest tracking. Completion atomically queues one idempotent email
per party; delivery failure never rolls back completion. Guest codes and access
expire 30 days after completion while provider history remains. Production
guest tracking stays disabled until managed email, private storage, scanning,
rate limiting, cleanup, and monitoring adapters pass their release gates.

The emailed shipper may submit one completed-shipment review of the provider;
the provider never rates either guest. Every one- through five-star review
publishes and counts immediately. A provider may dispute only a one-, two-, or
three-star review. The disputed review remains public and counted during review;
only an audited administrator Remove decision excludes it. This supersedes the
private-low-rating publication rule in ADR-021 while preserving its audit and
separation-from-account-enforcement principles.

Rollout adds the provider-capacity and provider-execution schema first, proves
public projections, then switches navigation and writes. The local fake-demand
purge is intentionally destructive because none of those rows are customer
data. Any equivalent cloud purge requires a verified backup and explicit
operator approval. Rollback restores that backup and the previous application;
it must not discard new provider shipment, grant, email, or review history.

## ADR-031 — Canonical market home and state-proving browser verification

Make `/` the complete public Capacity Board and retain `/capacity` only as a
query-preserving compatibility redirect. This removes competing public market
pages while preserving existing links. The shared Map is the default view and
List is secondary. On hydration the Board requests browser location; success
centers a regional view around the visitor while denial preserves the whole
market and exposes a retry action. Owner correction October 21 supersedes the
regional camera rule: when no restored viewport or explicit visitor/vehicle
centering applies, the default market view centers on the densest group of
available approximate vehicle locations so one distant outlier cannot shrink the
active market to a world view. This only chooses the starting camera; all signals
remain eligible and visitors can pan and zoom globally without a regional clamp.
Desktop web, phone web and Expo use the same cluster-selection rule, adjusting
zoom for the map engine's tile scale. Unclustered markers use
pointed location-pin shapes, reuse
the existing cargo-configuration artwork, and show a complete green Empty ring
or complete bright-yellow Partial ring plus text. Public markers and filters do
not display or evaluate remaining-space percentages; route and area meaning
remains in geometrically distinct overlays and the legend.
A selected map signal is a temporary
focus mode: all unrelated truck markers and clusters are removed, one visually
distinct selected marker stays above its layers without a redundant permanent
text label, the adjacent card carries its identity and details, and automatic bounds include only the
current privacy area plus current radius or route. On wide screens that card uses
a dedicated right rail and the Leaflet canvas narrows and recalculates its size;
on narrow screens it follows below the full-width map. The selected-card × control
closes focus, expands the map, and restores the full clustered market. The selected
information card uses a compact responsive grid without an internal scroll region.
Within focus mode, the approximate-location circle, current Service area or Capacity route,
and the provider's one regular-service signal are interactive map facts. Their visible strokes are
wide enough to target, their branded summaries open on pointer hover or keyboard
focus, and each readable light-surface summary uses a restrained neutral border,
signal-color accent, and complete concise explanation without a thick dark frame.
Pointer selection does not open a second map card.

The always-available Market search offers current Transporter and Truck
suggestions after meaningful input. Transporter selection uses the canonical
handle so similarly named providers cannot mix; truck selection uses the public
capacity identifier and reopens that exact truck in map focus. Public header
navigation links directly to Daily Featured Transporters without adding a
separate provider directory.

Treat location refresh as a state-changing workflow. Visitor success must show
the browser-only point and nearby evidence. Driver success must persist the
obscured point and timestamp through a Driver-authorized command without
changing capacity facts; a fleet owner cannot substitute an office device.
Browser tests must assert these resulting states. Use a fast critical-flow suite
while iterating, the full E2E suite for release workflow regression, and the
multi-role screenshot audit for broad layout regression rather than as evidence
of persistence or interaction correctness.

## ADR-032 — One customer-owner Tracking handoff and platform-managed microsite presentation

Supersede ADR-030's dual shipper/receiver guest handoff with one customer-owner
Tracking code and the public Track link. The provider records one owner email;
that owner may be the shipper or receiver and may share access with anyone it
trusts. The code is deterministically derived from the Tracking-session ID and
the server secret, so the owning provider can display the same active code
again while persistence stores only its keyed digest. Creation queues one
idempotent access email; completion queues one idempotent owner record and a
separate review code. The shareable Tracking code cannot authorize review. The
existing 30-day post-completion guest expiry and durable
provider history remain.

Use the compact ordered Tracking action panel: Going to pickup, Loading, En
route, Unloading, Complete, and Problem remain visible together and invalid
actions are disabled. Only Loading, Unloading, and Problem show one optional
image field. Provider workspace navigation calls this capability Tracking.

Keep one saved-capacity console as the Driver's primary view. The map keeps four
reserved control zones: selected truck at top left, capacity-edit rail at top
right, the visible map key at bottom left, and approximate-location accuracy
plus refresh at bottom right. Current capacity, geography, and regular service
open their own focused editors; there is no detached future-planning section. A
high-contrast marker and short Truck area label keep the privacy-obscured truck
area visible above overlapping circles and routes. The map key remains visible,
while automatic refresh adds no notice. The direct location dock changes the
radius or manually refreshes without entering the capacity editor, and manual
feedback clears after a short interval. Provider microsite colors,
hero treatment, and optional video are Loadgistic-controlled presentation;
providers edit business facts, publication, and independently visible contact
methods without receiving design controls. A provider-owned, validated profile
image is the narrow exception: it represents the provider wherever a compact
identity image is needed, while Loadgistic still controls page theme, hero
treatment, and introduction video.

## ADR-033 — Current Service area/Capacity route plus one regular-service signal

Supersede the future-trip and recurring-working-area portions of ADR-030 and
ADR-032. Empty and Partial are capacity statuses independent from geography;
either may publish one current structured Service area or Capacity route, and
neither carries a date. Each provider may separately publish no more than one
undated regular-service signal. That signal is either a Service area with a
center and three through five surrounding cities or a two-way Capacity route
with two through five ordered cities. It is a market signal and must say that
current availability needs confirmation.

Remove the next-trip and regular-working-area endpoints, projections, controls,
seed records, and persistence tables. Existing local and cloud data is pruned
destructively because it is fixture/pre-launch data: future-trip and regular-area
rows are deleted, while regular-service records are retained newest-first up to
one per provider and rebuilt from demo geography near a current truck.
Application commands and database triggers both reject a second signal. The
public Board, Driver workspace, map key, selected map layers, list cards, and
provider microsites all use the same model. List cards expose the complete
regular signal without a disclosure control and use a two-card desktop grid
that collapses to one card per row on narrow screens.

## ADR-034 — Seven-day Daily Featured Transporters and one public Truck Market

Represent Daily Featured Transporters as an administrator-curated schedule, not a
ranking or automatic endorsement algorithm. Ethiopia's current 12 regional
states and two city administrations fit a stable seven-day programme: Monday
Addis Ababa; Tuesday Oromia; Wednesday Amhara; Thursday Tigray and Afar; Friday
Somali, Harari, and Dire Dawa; Saturday Sidama, Central Ethiopia, and South
Ethiopia; Sunday Benishangul-Gumuz, Gambella, and South West Ethiopia. One
schedule owns one `Africa/Addis_Ababa` calendar date, its fixed weekday group,
an optional allowlisted TikTok event URL, a variable-length ordered provider
roster, and one bounded automatic or manual Ethiopia-time day schedule.
The rotation is a discovery programme, not a political or service ranking.

Eligibility is recalculated at publication and anonymous read time. A fleet
provider needs its three current organization evidence categories; a
self-managed provider needs National ID, Driver License, and either approved
ownership or an unexpired authorization for at least one active truck. Every
provider also needs a published microsite, one public contact method, one
structured base place, and a selected base region in the day's group. Vehicle mix and current capacity may enrich a card
but do not determine membership. An ineligible slot fails closed without
substituting another provider or place, leaving a visible administrative gap.

The homepage presents the current schedule below one Truck Market. The Market
has Map/List views of current trucks only; there is no Provider Market,
provider map, provider list, or Area Market. `/providers` redirects to the same
Truck Market, and provider-name search returns only that provider's current
trucks. Daily Featured Transporters uses an always-visible seven-day
programme and a large responsive provider board whose spacing and hierarchy
match the Market. The section-level TikTok action opens the daily event; each
provider portrait leads with the transporter-owned profile image or the Loadgistic default transporter portrait,
shows only provider-level summary facts, and links to filtered current trucks
when available. Provider microsites remain reachable from truck details. Add
schedule storage and authorization additively. Rollback disables the public
projection and admin writes while retaining schedules and audit history.

Owner clarification, October21: the public TikTok label reports the broadcast's
explicit scheduled/live/ended state separately from the vehicle timetable.
Only an authorized Featured manager can mark it Live after starting the stream
in TikTok; programme time never implies that a broadcast is live.

## ADR-035 — Composed public marketplace, featured-transporter board, and sponsorship

Replace the detached regional-provider carousel with one attached Daily Featured Transporters
workspace: fixed weekly programme and public event context above a realistic
public-feature billboard, with administrator-ordered provider portraits and a compact
Sponsors panel beside the billboard. A sponsor is either an eligible Loadgistic
transporter or a bounded outside advertisement with a public name, description,
and validated HTTPS website and/or phone. Sponsorship is explicitly labeled Sponsored,
is limited to five active placements for the selected regional group and date,
and never changes ordinary Market order, featured-slot order, trust eligibility, or
public review state. Sponsorship payment and settlement remain offline.

Administrators control the featured-provider headline, short introduction, TikTok link,
automatic/manual two-session schedule, ordinary variable-length roster/order, sponsor
catalogue/placement order, inclusive schedule, and active state. Providers receive no
self-service placement or page-design controls. The billboard is algorithmically
generated rather than a fixed fifteen-card illustration: its responsive grid adds
rows and height from the roster while filling the featured workspace width. One
empty photorealistic display surface with a single restrained perimeter establishes
the physical billboard treatment while every provider, action, schedule, live
state, and dimension remains generated from records and semantic HTML. The
rendered surface contains no baked roster data, logo, card, number, or schedule.
It has even light without nested frames, decorative borders, directional sunlight,
or cast-shadow treatment, preserving clear portrait text at every size. Portraits
remain readable without pan, zoom, fit, or drag controls. On wide screens sponsorship
uses a bounded solid command-style panel to the right of, and visually separate from,
the rendered billboard; on narrow screens that panel moves above the roster and exposes
exactly two deterministic cards at a time. Pairs advance automatically without manual
carousel controls, hold while keyboard focus is inside, and do not animate for reduced-motion users.
The automatic schedule works inside an 08:00–22:00 Ethiopia-time envelope. It
splits the ordered roster between morning and evening sessions, preserves a
four-hour midday intermission, gives every provider equal presentation time,
and budgets changeovers and Sponsor breaks separately. Each Sponsor break names
the next active managed sponsor without changing presentation duration or order. Lower participation
shortens the active sessions toward late morning and late evening instead of
padding the day. Administrators may adjust bounded break settings or replace
the generated suggestion with validated non-overlapping provider intervals.
The public timeline highlights a provider only during that provider's interval
and identifies changeovers, Sponsor breaks, and the intermission without a false
live-provider state. Providers are labeled Fleet transporter, Owner-operator, or
Self-managed driver from current organization and truck evidence. Loadgistic
retains control of board geometry, responsive behavior, safety copy, and visual
tokens so admin content cannot break public usability. Public reads
re-evaluate eligibility and fail closed without substitution while excluding
exact coordinates, files, account data, private contacts, payment data, and admin
notes. Additive persistence and audited commands permit public/admin rollback
without deleting schedule history.

## ADR-036 — Shared provider template and relative truck maps

Provider microsites remain provider-specific in facts, images, contacts, fleet,
capacity, evidence badges, video, and reviews, but no longer render stored custom
colors. Every provider uses the same Loadgistic white-space template and approved
brand assets. Each active truck receives a safe detailed card. A truck map is
created only after visitor intent and only for a current public Empty or Partial
signal; Off Duty trucks never expose an old location. Visitor location remains
browser-only and reuses the selected Capacity Market map semantics.

Provider-led discovery is intentionally absent. The public Market clusters and
selects current trucks only; provider-name search narrows those truck results.
Provider microsites remain canonical but are reached through Provider details
on a truck card or selected-truck panel. The homepage hero and featured-provider
introduction remain compact so the Market and featured board are reached quickly. The
hero image uses subject-aware responsive cropping and white edge fades on phone
and desktop, while its eyebrow remains plain text without a filled pill.
Rollback removes microsite truck-map controls while retaining the public truck
capacity projection.

## ADR-037 — Multi-city capacity geometry replaces demo circles and endpoint pairs

Current Capacity routes and regular Capacity routes store two through five
ordered catalog places. Service areas store one searchable center and three
through five surrounding catalog places; the boundary is rendered as a polygon,
while search evaluates the selected place against the complete polygon boundary
and its requested proximity tolerance. Capacity-route search evaluates both
freight endpoints against every ordered route segment and respects direction;
it does not reduce a multi-city path to its first and last cities. Plain-text
search also covers every stored current-route, regular-route, and Service-area
place label. Approximate truck location remains a separate Driver-controlled
privacy circle.

The product has no customer capacity records, so the local and cloud migrations
replace every fake endpoint-only route and circular work-area fixture. The
replacement is keyed to the truck's approximate city or the transporter's base:
current routes use concise city sequences along plausible Ethiopian road
corridors and include the truck's area, while each Service-area boundary contains
its nearby center. Intermediate cities clarify the route and are not filler.
Public and
provider projections do not reconstruct retired geometry when the new place
collections are absent. Rollback restores the preceding application and resets
the deterministic demo database; it does not require preservation of old fake
geometry.

Browser geolocation permission has a separate presentation purpose. Success
adds the visitor marker and recenters the map without refetching, ranking, or
filtering trucks. Only the explicit nearby-truck filter displaces a browser-held
point and sends that bounded query to the server.

The Daily Featured Transporters board uses a neutral warm-stone rendered surface
with one navy perimeter. Its HTML roster remains dynamic and the separate
Sponsored panel retains its solid teal advertising treatment.

## ADR-038 — Public-first PWA and role-specific mobile application shells

Use one installable Loadgistic application rather than separate visitor and
provider PWAs. The manifest identity and start URL are `/`, so a first-time
installer always reaches the account-free Truck Market instead of being sent to
a protected workspace. Manifest shortcuts expose Truck Market, Daily Featured
Transporters, guest Track, and the transporter workspace. The service worker
continues to ignore navigation responses, authenticated routes, and Next.js
runtime chunks; only stable brand and vehicle artwork is cached.

On narrow public screens, replace the desktop header and footer with a compact
brand/session app bar and five direct bottom destinations: Market, Featured,
Track, the session action, and About. The session action is Log in while signed
out and Dashboard while signed in. Signup remains on the Transporter login page
rather than taking another Market navigation position.
Provider workspaces retain their role-specific five direct destinations and a
branded top bar; no provider or public phone surface depends on a hamburger
menu. Both shells reserve iOS/standalone safe-area space, keep 44-pixel targets,
and preserve every existing route and authorization boundary. Desktop keeps the
full website header/footer or workspace sidebar because those layouts use the
available space more effectively. Rollback restores responsive headers without
changing sessions, routes, public projections, or persisted data.

## ADR-039 — Route-level public application workspaces

Retain `/` as the canonical account-free Truck Market, move Daily Featured
Transporters to `/featured`, and present all public tasks through one persistent
application shell. Desktop uses a compact floating workspace rail and supported
phones retain the five-destination bottom navigation. The current route is
identified visually and with `aria-current="page"`; login changes to Dashboard
for an authenticated provider without replacing the public destinations.
The wide-screen rail groups Market, Featured, and Track as primary workspaces;
the one session action under Account; and About, Privacy, and Terms under
Loadgistic. Phones retain only the five direct task destinations, with Privacy
and Terms available through the About family rather than expanding the fixed bar.

The Market and Featured programme remain separate Server Component route trees.
The Market route does not query or render the featured roster, and the Featured
route does not query or render public truck capacity. Next.js route splitting,
prefetched `Link` navigation, and route loading states provide app-like
transitions without turning Loadgistic into a client-only SPA or hiding state in
unshareable tabs. `/capacity` and `/providers` remain query-preserving Market
compatibility redirects. Current internal links move from homepage fragments to
real routes; a legacy `#featured-providers` visit is forwarded client-side to
`/featured` during the compatibility window.

Rollback restores the combined homepage rendering and fragment navigation while
leaving all public projections and stored records unchanged. This decision adds
no public data, account capability, or mutation.

## ADR-040 — Truck-scoped Private capacity network and Assisted matching chat

Private current capacity is access-controlled per truck rather than modeled as
a restored demand-side member network. An assigned Driver may grant an email
access to an assigned truck; the owning provider can inspect and revoke all
owned-truck grants. One ten-minute single-use email OTP opens a restricted
rolling visitor session containing every active share for that normalized email
and receives exactly the Driver-selected approximate
location radius. A distinct Loadgistic platform audience supports assisted
matching without inventing an email identity. Regular service remains public.
Public Market projections exclude Private current geometry and approximate
location, but may retain the truck's categorical Empty/Partial marker at the
midpoint of its public regular Capacity route or the center of its public
regular Service area. That fallback is labeled as regular service—not current
location—and anonymous search cannot infer the hidden current geometry.

Shared capacity access ends after 30 minutes without deliberate visitor
interaction. Bounded renewal is initiated only by pointer, keyboard, touch,
scroll, or map interaction; map reads, polling, rendering, and other background
network activity do not renew access. A visible Log out command clears the
restricted cookie immediately. Expiry or logout returns to email verification
without creating a member account or retaining private truck data in the page.

Account-free visitors may ask Loadgistic for Assisted matching through the
persistent public-shell chat launcher instead of creating a shipment request or
account. Required email and callback phone permit private follow-up after a
disconnect. Conversations
join the bounded Support assignment pool, choose the least-loaded available
agent immediately, expose truthful team availability, and refresh the visible
local thread every two seconds. Requested JPG, PNG, WebP, or PDF files remain
private and every read reauthorizes the conversation. Minimizing or navigating
keeps the signed browser session, while guest or team End chat makes the retained
transcript read-only and permits a distinct new session. Recovery codes are
deterministic, not stored or logged in plaintext, and use the idempotent managed
email adapter.

The local Supabase stack and managed deployment use authorized Realtime
notifications for committed PostgreSQL rows and fall back to bounded polling on
disconnect; PostgreSQL remains authoritative. Public production stays blocked
until managed repository and identity parity, shared rate limiting, durable
scanned private storage, email delivery, and retention operations pass readiness
gates. Rollback disables new grants and guest conversations while retaining
audited private records for their approved retention period.

## ADR-041 — One Supabase runtime from development through Production

Supersede the local SQLite and signed-cookie runtime adapters. Loadgistic uses
Supabase PostgreSQL, Auth, and private Storage in local development, browser
tests, Preview, and Production. Local work runs an isolated Supabase CLI project
on Loadgistic-specific ports so it can coexist with other repositories without
sharing records or credentials. Browser tests reset a distinct local Supabase
project rather than exercising a second database engine.

Repository, identity, and storage remain explicit server-side ports; this is not
permission for UI components to query private tables directly or for a service
role key to enter browser code. Public projections use narrowly granted RLS or
server-authorized RPC/query adapters, protected commands verify the Supabase Auth
user and active Loadgistic role projection, and private files are read only after
record-level authorization. If Supabase is unavailable, health and readiness
fail closed instead of falling back to SQLite or Netlify's ephemeral filesystem.

The ordered migrations must replay from an empty PostgreSQL database and pass
RLS/authorization tests before they are pushed remotely. The pre-customer SQLite
fixture contains no customer data and is replaced by deterministic Supabase seed
data; it is not dual-written or kept as an operational cache. Rollback restores
the prior application artifact against the same PostgreSQL schema and reviewed
backup, not the retired SQLite runtime.

## ADR-042 — Managed transporter sign-in is Google or email code

Use Supabase Auth's SSR-compatible authorization-code PKCE flow for Google and
numeric email one-time codes for the managed transporter login. Google requests
only OpenID, email, and profile scopes. Email-code requests never create an
unknown Auth identity. Both flows receive application authority only after the
authenticated subject resolves to an active Loadgistic role projection.

OAuth returns through the fixed `/api/auth/callback` path on the deployment-owned
`APP_URL`; the callback accepts no arbitrary post-login destination. Each Google
start stores a signed, HTTP-only, short-lived Login or Signup intent bound to the
Supabase PKCE flow identifier. The callback exchanges only the matching flow and
clears the one-time intent; starting Login also clears any abandoned Signup
handoff so it cannot misclassify a later callback. Preview and Production keep a
fixed exact Supabase Site URL and Redirect URL entry because the flow selector
remains in the signed cookie rather than the callback query. Provider tokens and
upstream error details are not persisted or shown. Password login is
retained only behind an explicit non-Production fixture flag so deterministic
local and browser tests remain available without creating a second Production
credential system.

Rollback may temporarily disable Google or email-code buttons independently at
the Supabase provider boundary, but must not re-enable passwords in Production.
Public launch still requires verified custom SMTP, the numeric-token email
template, and Google console configuration. Managed onboarding uses a
signed 15-minute HTTP-only identity handoff followed by a server-only intent
and one transactional provisioning command. Google and a six-digit email code
both reach the same concise provider-details step. A signup email request may
create one Supabase Auth subject, but the bootstrap keeps it inactive until its
provider workspace, draft page, approved signup record, seven-day trial, and
audit record exist. Existing-account login email requests continue to use
`shouldCreateUser:false`.

## ADR-043 — Durable email uses one managed port and a bounded scheduled worker

Application email is produced from escaped, customer-safe templates and sent
through a server-only provider port. The initial managed adapter calls Resend's
HTTPS API directly with a verified sender and one stable SHA-256 idempotency key
derived from the durable queue row. An HTTPS webhook remains an optional private
integration adapter; neither adapter may expose credentials, recipient data,
access codes, bodies, or provider responses in logs.

Immediate request handling may attempt delivery. Every 15 minutes in UTC, a
Netlify Scheduled Function performs only one authenticated dispatch so it stays
inside Netlify's fixed 30-second scheduled limit. It sends a short-lived HMAC
authorization derived from the server-only session secret to a separate
Netlify Background Function; it never sends the secret itself and the
background endpoint rejects an unsigned, stale, malformed, or documented
placeholder-secret request. The dispatcher derives the background URL from
the exact invocation origin and binds that origin into the HMAC, so an explicit
Preview verification cannot fall through to the main Production site and a
captured Preview authorization cannot be replayed against Production. The
background worker processes bounded Tracking and access-email leases plus
bounded guest cleanup inside the longer background limit. PostgreSQL
`SKIP LOCKED` leases prevent concurrent claims, successful delivery is
terminal, and worker output contains only provider names, safe status codes,
and counts. Failure never rolls back the domain transaction that queued the
message. An operation-level failure is logged and remains queued for a later
schedule; it returns an empty terminal response instead of relying on Netlify
to replay an aging signed request. Netlify automatically schedules only
published deploys, so Preview and local verification invoke the dispatcher
explicitly.

Access-email recovery has an additional two-minute scheduled dispatcher for
the ten-minute Shared capacity challenge window. Like the main schedule, it
authenticates one background invocation and performs no provider I/O inside
Netlify's 30-second scheduled limit. The access worker claims one row at a time
immediately before processing it, rechecks the active lease for both Shared
capacity and Assisted matching, and preserves at least a 30-second Shared-code
validity margin at submission. A provider-accepted send whose terminal database
acknowledgement fails remains an at-least-once acknowledgement failure; it is
never rewritten as a provider failure.

Supabase Auth SMTP and application delivery use the same verified domain but
remain separate adapters. Rollback disables the schedule or restores the prior
application artifact without deleting queue, shipment, grant, review, or audit
history. Production remains blocked until the sender, delivery, retry, cleanup,
quota monitoring, and alert behavior are verified remotely.

## ADR-044 — Shared request limits use atomic PostgreSQL windows

All managed login, signup, Shared capacity, Assisted matching, and member
Support limits use one Supabase PostgreSQL counter contract. The application
HMAC-digests each scoped request key before persistence, so the counter table
never stores a raw email address, IP address, account identifier, access code,
or message body. One security-definer function validates bounded limits and
windows, atomically resets or increments the row, and returns only the allowed
state and retry interval. Anonymous and authenticated browser roles receive no
table or function grant.

Supabase is the only request-limit runtime in development, browser tests,
Preview, Production, and scheduled work. If its counter call fails, the request
fails closed; protection never falls back to a process-local Map. The bounded
scheduled-operations worker removes expired windows, and its output contains a
count only. Rollback restores the previous application artifact and preserves
the additive counter table; public Production remains blocked if the managed
counter verifier or health contract fails.

## ADR-045 — Private uploads quarantine before synchronous release

Every upload enters one purpose-independent private quarantine boundary only
after size, declared MIME, and magic-byte checks pass. The application then
submits the in-memory bytes to one scanner port. Only an explicit clean verdict
allows the bytes to be copied into the purpose-specific private bucket and the
quarantine object to be removed. Dirty, malformed, timed-out, quota-limited,
unavailable, or unexpected results fail closed, remove transient objects, and
return no reference for domain persistence. Reads accept released bucket
references only and continue to reauthorize the owning record.

The pilot managed adapter uses Cloudmersive's advanced HTTPS file-scan endpoint
with executable, invalid-file, script, password-protected, macro, unsafe-archive,
embedded-object, and unwanted-action allowances disabled. Its documented free
quota is a pilot boundary, not a scale claim. Operators must review its privacy
terms and disclose the security processor before configuring the server-only
API key. The free public VirusTotal upload is prohibited for customer or
identity documents because private VirusTotal scanning is a paid product.

Local development uses a deterministic EICAR-aware scanner only for workflow
and cleanup verification; it never satisfies Production readiness. Rollback
disables upload entry points or restores the prior application artifact without
making quarantined objects readable. A scanner outage must not cause direct
final-bucket writes or a configuration-flag bypass.

## ADR-046 — Retire the authenticated Directory and local identity fallback

Supersede ADR-018. Current transport discovery belongs to the account-free Truck
Market, and current transporter detail belongs to the canonical public
microsite. Former `/app/providers` and `/companies` collection links redirect to
the Truck Market while preserving a useful name query; old detail links redirect
to the matching public microsite. The retired member-directory API returns a
bounded `410 Gone` response and cannot query compatibility storage.

Managed Supabase Auth is the only application identity runtime in local
development, browser tests, Preview, and Production. The explicitly enabled
local fixture-password form remains a test convenience, but it authenticates
the isolated Supabase Auth fixtures and never creates a separate signed-cookie
or SQLite identity system. Missing managed Auth configuration fails closed.

## ADR-047 — Pilot application email may use bounded authenticated SMTP

Keep Supabase Auth email and application-owned email as separate adapters. Auth
continues to send account login and signup codes through Supabase's configured
SMTP boundary. Shared capacity remains a no-account six-digit application OTP,
while Tracking retains its stable customer-owner and review codes with distinct
customer-safe templates. Neither guest workflow creates a Supabase Auth user to
reuse an Auth email template.

The durable application-email port continues to prefer Resend's HTTPS API and
its provider-enforced idempotency key. For the bounded launch pilot, it may use
one explicitly configured authenticated SMTP transport before the existing
HTTPS-webhook fallback. SMTP configuration is server-only and complete-or-off:
host, port, user, password, From address, and optional Reply-To never enter
client bundles, logs, queue errors, or health output. Port 465 requires TLS from
connection start; port 587 requires STARTTLS. Connections use bounded DNS,
connection, greeting, and socket timeouts, no pooling, no debug logger, and no
file or URL content access.

Every SMTP retry reuses a deterministic Message-ID and a non-secret
`X-Loadgistic-Idempotency-Key` derived from the durable queue row. This helps
receiving systems recognize retries but cannot provide provider-enforced
exactly-once delivery after an ambiguous SMTP timeout. Production readiness
therefore accepts a complete SMTP pilot configuration with an explicit
at-least-once warning; queue leases still prevent concurrent sends and a later
verified API provider removes that warning. Rollback removes the SMTP variables
and leaves queued domain records untouched for Resend or webhook delivery.

The standard isolated local configurator separately writes a loopback Mailpit
URL for application-email verification. Development and tests prefer that sink
over external providers, submit through its bounded HTTP API, and expose a
direct local-inbox link without returning a code in the application response.
The adapter rejects remote hosts, credentials, non-root source paths, and every
Production runtime. Removing the ignored local variable restores the explicit
unconfigured-development fallback without weakening Production readiness.

## ADR-048 — Focused capacity edits retain the map

`FEAT-CAP-001` and `FEAT-UIX-001` use a native dialog per signal group instead
of rendering a replacement editor page or an Edit all workflow. Local drafts
exist only for the lifetime of the dialog; confirmed server facts drive the
background map. Existing HTTP form routes also accept JSON response negotiation,
so successful saves can refresh server-rendered data without document navigation.
Native POST redirects remain supported and every mutation retains its existing
server and PostgreSQL actor/ownership checks.

The separate groups are status, current coverage, sharing, load preferences,
regular service, and approximate location. Direct refresh remains independent.
New signals start Private until explicitly opened through Sharing; separating
that control must not silently expose a new truck. After a save, edit controls
wait for the server-data refresh to finish before another draft can open.
This prevents a rapid second edit from republishing a stale snapshot. Known
validation failures have actionable messages; unexpected failures log only
the operation and a safe SQL/PostgREST code, never submitted data.

Migration `077` lets non-location Driver edits preserve the last confirmed fix
and its timestamp through the same branch used by fleet owners. Regular-service
replacement composes the existing scoped removal and addition commands in one
PostgreSQL transaction; invalid input or denial restores the original signal
and audit state. No new service or browser database authority is introduced.
Deploy the migration before the client. Rollback can restore the former client
without deleting capacity history or dropping the additive RPC.

## ADR-050 — Launch access and durable Featured automation

`FEAT-BIL-001` and `FEAT-FTR-001` use a singleton platform policy, not rewritten
subscriptions or a client-only switch. The launch default is Free access.
An active administrator can enable Trial, then payment only after confirming a
fresh seven-day activation window for existing unpaid providers. Re-saving an
unchanged mode does not restart it. Existing paid periods, sponsored access, and
payment history remain intact. Returning to Free stops expiry enforcement and
new payment-proof submission, not record retention. Server identity, workspace
guards, and PostgreSQL operating scopes evaluate the same policy.

Featured defaults to automatic selection with a configurable one-to-twelve
Driver target. The existing signed Netlify scheduled worker fills missing dates
through the next seven Ethiopia days. It uses the existing truck-type rotation,
the active Driver-link resolver, published contactable profiles, configuration
round-robin, and least-recently-featured ordering with stable tie-breaking. No
document approval is required. It records exact truck/Driver slots, not random
choices during public rendering. Advisory locking, date uniqueness, and one
transaction make overlapping jobs and retries harmless. Every saved day is
preserved, including manual drafts; Manual only stops generation. A separate
administrator command runs the same bounded preparation immediately.

`FEAT-UIX-001` shares neutral component skeletons and native-POST pending feedback
without adding a dependency. Route placeholders keep existing shells; lazy maps
and chat have their own bounded state. Submitters retain their names/values and
are not disabled before the browser serializes the POST. Fetch-driven controls
retain ownership of their existing pending/error behavior. Reduced motion and
screen-reader status are supported without fake progress.

Migrations `079` and `080` are additive and depend on `078`. Apply schema before
the client/worker. No new vendor, scheduler, paid plan, or browser database grant
is needed. Hosted rollout remains separate: verify the signed worker and actual
public roster after publication. Rollback can first set Featured to Manual and
restore reviewed prior functions/client; retain policy, payment, and roster rows.
Do not delete rosters or downgrade schema to silence a failed check.

## ADR-049 — Driver assignment is eligibility; documents are optional evidence

`FEAT-FLT-001`, `FEAT-CAP-001`, and `FEAT-VER-001` distinguish publication
eligibility from trust evidence. A fleet truck needs an active assigned Driver
with active same-company membership; an independent provider's active Driver
identity is the explicit link for their trucks. Document uploads and approvals
remain optional throughout signup and authorized software use.

Migration `078` shares one service-role-only Driver resolver across capacity
publication, Driver location/duty writes, Open/Private reads, and the authorized
workspace projection. Unassignment or deactivation removes discovery eligibility
on subsequent reads without deleting history. A missing or expired approval stays
neutral and means no current reviewed evidence, not that the document does not
exist. Public review summaries expose category metadata, never uploaded files.

Deploy after `077` and before the client. No new vendor, credential scope, or
ordinary-browser database permission is introduced. Rollback restores prior
functions/client while preserving records. Local database regression writes and
the 5,000-truck/Driver performance fixture roll back in full; hosted release
verification is separate and still pending.


## Private transport callback requests — FEAT-TRQ-001 (local, 2026-09-23)

The owner requests four-field transport enquiries and an admin-only Support list
for offline calls and referrals. Keep these as private callback records, separate
from email-recoverable chat, market capacity and shipments. No email, member
identity, public demand or automated provider dispatch is created. Migration 103
uses RLS, service-only commands, explicit active-ADMIN authorization, retry IDs
and version-checked updates; audit details exclude contacts and notes. Retain
original requests and history on app rollback. Local visual review and normal
production migration/release gates remain required.

### 2026-09-24 — launch journey recovery (FEAT-LUX-001)

Owner placement correction: guest login is labeled Share your trucks; a joined
floating Ask for help / Request transport control opens the respective panel
directly. The owner subsequently requested one task per panel: remove internal
tabs, keep the outside buttons as the only task selection, and preserve the selected
task across reloads. Transport requests must not mark support messages read.
Remove the added map-top action strip. Existing auth routes are retained;
GPS requires an explicit visitor action. This accepted usability change does not
alter capacity eligibility or require manual loading. Contextual language rules
live in `resources/i18n/CONTEXTUAL_COPY.md`; user content is never translated.

Access requests bound transport and response-body waits to 15 seconds. Tracking
creation never automatically retries an uncertain write. Its committed shipment
and existing outbox determine success; mail delivery runs through Next's existing
post-response pattern and pending deliveries remain retryable by the dispatcher.
No new queue, permission, hosted setting or server idempotency claim is introduced.


### 2026-09-24 — independent Brokerage and Support (FEAT-TRQ-001 / FEAT-SUP-001 / FEAT-GST-001)

The owner clarified that finding transport belongs to a separate Brokerage team.
The initial admin-only callback design above is extended with an independent,
default-off staff capability. Retain the existing internal staff identity instead
of changing authentication role enums. Admin grants Support and Brokerage separately.
General help copy explicitly covers questions, issues and disputes.

Brokerage uses manual claims and admin handoff for offline work, with scoped
contacts, versioned writes and private event snapshots. Support keeps its existing
available-agent/chat-capacity assignment and gains admin guest-chat reassignment.
Open brokerage work is released when access is revoked or an account is suspended.
An admin can reopen closed work; invalid former ownership is cleared on reopening.
Migration 104 and application changes are local only. Do not backfill staff access.
See operations/TEAM_INQUIRY_WORKFLOWS.md for the staff workflow and rollout limits.

### 2026-09-24 — understandable Featured operation and separate team access

FEAT-FTR-001 / FEAT-LUX-001: preserve the random no-repeat algorithm and saved-day
protection. Migration 105 wraps generation with private, bounded status and an
atomic failure boundary; its admin/team overview describes actual latest checks,
not a promise of future job execution. Public Featured timing is not a live-video
or availability claim. Copy polish removes decorative/internal wording while
retaining freshness, approximate-location and document-review limits.

The owner explicitly chose a separate Featured permission. Migration 106 adds it
default-off and limits access to roster/day/sponsor management, preparation and
Featured selection settings. Separate settings RPCs cannot return or change
billing/access controls. Identity/team projections retain existing capabilities;
mutations lock current authority before work. Admin alone grants/revokes access.
No existing staff grant or production setting is changed. The worker's service
entry remains separate from authenticated staff preparation. See
operations/FEATURED_PROGRAMME.md for daily operation and policy limits.


## 2026-09-24 — Official Featured broadcast pacing (FEAT-FTR-001)

Owner confirmed 08:30–12:00 Ethiopia time, a maximum of eight showcases and four
two-minute sponsor mentions. Automatic timing reserves the closing mention too;
eight trucks share 202 minutes. Sparse days keep actual pair counts and no-repeat
fairness. Staff can seed Manual from Automatic, move trucks without moving slot
times, and edit intervals. Manual gaps (including opening/closing) define mentions.
This prepares a running order, not a TikTok broadcasting integration.

Migration 107 validates the write boundary and retimes only future automatic days,
leaving pairs/history and historical/manual days untouched. Legacy read support
remains explicit; saving a legacy manual day requires resetting/reviewing its times.
Local implementation only; visual approval and coordinated release remain separate.


### 2026-09-24 — public assistance is request-only

Owner retired public Ask for help to reserve live support for all transport-provider
users, including company drivers. Keep one Arrange transport launcher, one dialog
title and Send request. Four fields feed Brokerage; no guest chat or email is created.
API and migration 108 enforce retirement even for stale clients. Existing guests
retain authenticated-by-recovery-code read-only history and files; staff can finish
old work. No bulk closure/deletion. Full checks and deployment follow visual review.


## ADR-073 — Email-verified Tracking without reusable customer codes (2026-09-28)

Owner requested simpler access and 30-minute sessions. One email OTP verifies a
recipient for all shipments currently shared with that exact normalized email.
The list is paginated and private; every detail, proof and review rechecks current
recipient grants. A single result opens directly; multiple results show a short
shipment list. No account is created. Public responses reveal no eligibility.

Use a separate signed HttpOnly/SameSite cookie subject for email-wide access;
legacy shipment-bound cookies are never upgraded to broader access. Expiry is
server-enforced: 30 minutes idle, renewed only after deliberate foreground activity,
with an eight-hour absolute maximum. Reads/polling cannot extend it. Logout and
expiry hide private UI; browser history restores revalidate. Secrets stay out of URLs.

A verified customer-owner email can review a completed shipment without another
code. A recipient-scoped database wrapper rechecks owner role, current access,
completion and uniqueness. Other recipients cannot review. Existing code-based
RPCs remain for migration compatibility, but current UI/emails do not ask for codes
other than the six-digit email OTP. No provider status transitions change.

Migration 114 is additive, reusing private OTP/outbox tables and their existing
expiry/attempt/cleanup controls. Deploy migration before app; rollback app first,
retain data and helpers. Rehearse 102–114 together before hosted rollout.
Reference: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html.

## ADR-074 — Android-first native application alongside the deployed web

Implement FEAT-MOB-001 with Expo/React Native and MapLibre, retaining the current
web root and independent mobile dependency lock during the compatibility proof.
Use existing server application services through versioned native adapters; do
not open business-table grants or ship server secrets. Provider and visitor
workflows are in scope; staff administration is excluded. Android development
build and owner review precede complete workflow gates and test APK distribution.
Google Play publishing is deferred by the owner. No production settings change
is part of the development setup.


ADR-074 implementation detail: native capacity uses the same existing pure
location-privacy function as web, imported from the scoped shared source directory
while dependencies remain separate. Foreground-only capture obscures coordinates
before transmission. Native adapters reuse current assignment/permission commands;
no new database grant or hosted Auth change is needed for the local proof.

ADR-074 visitor implementation: mobile email-verified Tracking and capacity use
separate signed subjects and SecureStore entries from provider login and browser
cookies. Existing OTP, rate limits, recipient grants and review commands remain
authoritative. Renewal follows foreground user activity, not background timers;
Tracking retains an eight-hour maximum and both scopes expire after thirty minutes
idle. Profile publication and private sharing reuse existing owner/assignment
commands rather than granting broader native access or changing discovery rules.

ADR-074 clock handling: native visitor credentials include server issue time.
The client conservatively anchors server lifetime to local request start and keeps
that clock offset in scoped secure storage. Device clocks need not exactly match
the API clock. This changes display/session handling only; server expiry and grant
checks retain their existing limits. Test both skew directions and restart before
claiming native OTP completion; cold-start stateful controller changes after edits.

ADR-074 native public services: reuse published Featured/provider projections and
PostgreSQL capacity profile search through explicit mobile DTOs. Native private
search uses only its capacity grant, never client-selected staff authority. Native
geometry imports web’s pure display-offset logic; changes cannot alter matching
coordinates. Native guest brokerage uses a separately purposed signed capability,
SDK-matched Expo Crypto and SecureStore-persisted idempotency keys. Its request
and messaging authority remains in the existing transport-chat services. No new
hosted Realtime, search vendor, database grant or staff-native screen is required.


ADR-074 native continuation: normalize external native intents before Router; known
route identifiers never grant account or visitor authority. Preserve the unresolved
transitive audit findings until compatible fixes are verified. Native translations
reuse explicit shared app-copy catalogs bundled for offline use, with a separate
device preference and native-only additions. Generic text components never translate
user records. About is native; published legal documents remain browser links while
WEB-MOB-006 awaits review. Full language coverage is tracked separately.

ADR-074 navigation continuation (October 6): owner chose two native areas,
Marketplace and My workspace. Stable Expo Router tabs own one Stack per area;
the header switches the parent tab without choosing a new child screen. Existing
public/provider URLs remain unchanged through route groups. Workspace navigation
is keyed by account identity; tab visibility does not grant backend permissions.
Native forms must not overwrite unsaved fields on refocus. Public browsing stays
account-free; admin/staff operations remain web-only. This supersedes the earlier
implicit Dashboard/public navigation switch, not the accepted resource grouping.


ADR-074 release continuation (October 6): localhost Expo Web reuses native screens
with browser-only MapLibre GL and tab-scoped storage; native keeps MapLibre Native
and SecureStore. Browser evidence is distinct from Android permission/install
checks. Pin patched decode-uri-component 0.5.0 with a hash-checked query-string
7.1.3 export adapter until Router supplies a compatible upstream consumer. Native
CI retains raw audit findings and rejects new/critical findings, version drift or
affected npm packages in the actual Android bundle; reviewed tooling paths permit
internal builds only. Expo target is @falmatad/loadgistic, ID
a2d7e0a9-2fe4-4188-804e-40d8c3486ac7, package com.loadgistic.app. Google Play remains deferred.


ADR-074 navigation refinement (October 7, local implementation): preserve the
owner-approved Marketplace/My workspace areas and their native nested stacks,
but expose both choices directly rather than behind a switch sheet. Keep no more
than five primary destinations per area and move supplementary language/legal
controls out of the primary destination list. Personal evidence belongs to the
person; company evidence and usual service live with the transporter profile.
Self-managed identity/license retain their authorized PROVIDER_PROFILE subject;
presentation regrouping never migrates/reassigns documents. Web return bookmarks
are actor-keyed, tab-local, allowlisted URLs; only public map camera numbers are
stored. Do not cache private feed payloads or claim arbitrary web form drafts
persist. No new routing package or permission boundary. New owner review and
release evidence remain pending.

ADR-074 Home clarification (October 7, local): role-based task Home is distinct
from Account settings. Active TRANSPORTER Home directly reuses managed fleet
controls; active DRIVER Home retains the map, including driving owner-operators.
Remove the redundant owner Fleet primary destination while preserving deep links
and their active Home indication. Do not infer driver identity from an email or
reclassify the owner's company account to satisfy a test expectation. Native role
labels now expose the verified operating model. Actual named local-account checks
pass; browser evidence does not certify native background location or publication.

October 7 browser map compatibility (FEAT-MOB-001): retain MapLibre GL JS6.13.0
and its current UI/tile lifecycle. A temporary Loadgistic-mobile-only postinstall
adapter aligns raster AbortError handling with existing vector/GeoJSON loaders.
Validate package identity, local realpaths, exact version and full source/imported
bundle hashes before either write; reinstallation is idempotent and unknown drift
requires review. Genuine HTTP/decode errors remain failures; no global console
filter, cache/cancellation disabling, map redesign or other-project repair. Remove
the adapter when a reviewed compatible upstream release supplies this fix. The
browser module changes; MapLibre Native and the unchanged worker do not.

Browser raster transport refinement (October 7, FEAT-MOB-001): injected fetch
observers can create side-promises that escape the map loader's cancellation
catch. Use MapLibre's supported custom-protocol port with a typed bounded XHR
adapter for canonical public OSM tile coordinates only. Preserve browser cache,
expiry/attribution, image decoding and existing error feedback; allow no arbitrary
host, proxy, credential or global fetch replacement. Read only headers exposed by
CORS rather than asking XHR for an inaccessible ETag. The before/after browser
regression deliberately models the broken observer and proves the same abortTile
failure before repair. Native map style remains unchanged. Rollback restores the
original HTTPS browser style and removes this port; it changes no stored data.


## October 9 — Play privacy and review boundaries (FEAT-PLY-001)

Account/data deletion is distinct from retained-history deactivation. Verify the
existing account email, record an idempotent request, hold unresolved work/shared
records with a reason, freeze the erasure scope, remove files before Auth and
complete only after authoritative cleanup succeeds. Failed stages stay retryable.
Administrators review the exact account; no autonomous production erasure worker.

Public profile visibility and capacity signal sharing are independent. Moderation
and synthetic review exclusion must guard all public projections before pagination;
a profile-only hide is insufficient. Blocking is reversible on the viewer's device.

Reviewer password login uses normal Auth plus trusted metadata and a live private
workspace registry. Demo guest grants use unrelated digests, expire normally and
recheck workspace/revocation; they cannot authorize customer records. Production
provisioning/rollout require the existing reviewed-operation safeguards.

Location disclosure consent is per account/device, separate from OS permission.
Decline/stale identity/permission revocation prevent task start. Firebase startup
registration is disabled until explicit notification opt-in. No keys or broad
media permissions are added. All of these changes are locally verified only.

## October 13 multi-option capacity filters (FEAT-MKT-001 / FEAT-CAP-001 / NR-37)

Keep the existing query keys and encode each meaningful option group as one
bounded canonical comma-separated value. A scalar remains a singleton, with no
new provider or dependency. Alternatives within configuration, load, occupancy,
stops and freshness match any chosen option; the other groups and every selected
document requirement must still match. Shipment endpoints/direction/distances
retain their existing coherent meaning. Profile search remains separate until
the explicit profile-to-map action.

Patch current public-page, public-profile and private-payload SQL predicates,
preserving sharing, content policy, cost/cursor behavior and privileges. Validate
unknown/oversized/repeated input before SQL and within SQL, and keep truck
registration's configuration picker single-select.139 and the matching web/mobile
controls are locally verified; their owner visual review and hosted rollout are
pending. This does not expand the consumed Featured137 release exception.

## October 24 account network and Featured accounts (FEAT-CON-001)

Directory is the signed-in place to find accounts, request or end connections,
and manage which vehicles a provider shares. A connection alone grants no
capacity. Shared capacity is a separate signed-in map of the vehicle grants
available to the selected account or team workspace; public Capacity remains
separate and public-link Tracking keeps its own authorization. Old email-only
private-capacity entry does not remain a parallel guest route. Server-side
identity, membership and current vehicle authority decide each operation.

Featured rotates eligible Transport Provider accounts through persisted rounds,
with one representative vehicle stored in each existing slot for compatibility.
Saved and manual days remain intact. A saved day imported after the schema
change is counted before the next automatic selection. The additive local schema
and web/Expo implementation are specified in [FEAT-CON-001](../specs/features/FEAT-CON-001.md);
this decision does not claim a hosted rollout.

## November 18 — Signed-in account identity

Web and Expo continue to call the same no-argument public identity RPC. Migration
235 runs that entry point with the caller’s privileges and confines its privileged
read to the unexposed loadgistic_identity schema. The underlying projection still
resolves account and organization from the authenticated session. See FEAT-SEC-001.

## December 1 — Capacity confirmation and broker lanes

Create a vehicle-scoped Capacity review in the Loading transaction and resolve
the current authorized publisher when reading or dispatching it. A review can
prompt users to check the offer. An explicit confirmation updates the reported
estimate time and can clear only the matching review. Keep saved broker searches
private to the member and workspace, and re-run them against current grants.
Reuse Updates and opt-in notification delivery for immediate work. Keep email
for access and shipment records. See [pilot workflows and alerts](PILOT_WORKFLOW_ALERTS.md).

## December 3 — Provider discovery, record URLs and public search

Find Transporters filters the transport service provider. Primary criteria are
provider type, base city, current reviewed account-document categories, listed
fleet size, preferred service coverage and actual broker/delivery history.
Vehicle types offered remain an optional fleet capability. A two-city coverage
search must match one published corridor in either direction. Private vehicle
capacity, current/planned-route estimates, freshness and location source belong
to Private Capacity Network and retain their exact workspace/vehicle grants.

Public provider URLs use the unique @handle. Vehicle capacity links use the
canonical LG-VEH reference within the provider and authorized business context;
old number/report aliases continue resolving the same immutable record. Public
provider information does not grant operational vehicle details. Anonymous
example flags, public employee identities and another provider's vehicle query
cannot bypass the private projection.

The public site uses page-specific titles, concise descriptions and a common
branded social preview. Real opt-in directory handles can enter the identity-only
sitemap; examples, reviewers, hidden/unpublished providers and private pages do
not. Public website structured data describes Loadgistic without fabricated
ratings or product offers. Workspace tabs describe their actual task and retain
noindex metadata. Native links claim supported canonical HTTPS routes and
repeat the normal sign-in, current membership and exact record authorization.

These changes are implemented locally under FEAT-MKT/IAM/MOB/SEO-001. Local
tests, Android installation, hosted migration and publication remain separate
receipts. Migration 300 only adds the bounded, service-only public sitemap query.

## December 4 — Transport Network inspection and return paths

Find New Transporters uses the selected broker or enterprise's accepted connections
to exclude existing partners before rendering results, filters and markers.
The service-role migration 311 lookup checks workspace membership and its
revision. It reads the complete accepted transporter set separately from the
capped connection history. Direct public profiles use the public directory.
Android can read a complete older server response during a staged rollout.

Wide maps keep the record beside the map. A phone starts with a compact details
view and opens a focused sheet when needed. Keep return and primary actions in
reach. Use separate route views for distinct trips and keep their capacity,
timing and evidence together. Optional material follows the next usable action.
Test reflow at 320 CSS pixels and check that headers and footers leave keyboard
focus visible. [Android adaptive layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [GOV.UK Details](https://design-system.service.gov.uk/components/details/) · [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) · [W3C Focus Not Obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum)

The local refresh seeds stable vehicle-level service corridors from the reviewed
demo catalog. The map keeps a fleet's published base and places each listed vehicle
on its preferred corridor. Only the selected vehicle draws its route. Tracking
retains validated workspace, origin and list-page context on the detail return.
Only map clusters show counts. Search results and the fleet roster keep entries
reachable when markers compete for room. The phone map opens directly to its
workspace tabs. The private preview has one signup action, and the header keeps
the existing sign-in path.

## December 6 — Owned fleet map and explicit route progression

Provider Vehicles keeps its management List and gains a map of that same owned
roster. It reuses the existing signal inspector rather than creating a second
per-vehicle map page. The server projects only the caller-authorized workspace,
enriches only its assigned-driver contacts, and returns a private, non-cacheable
response bound to that actor. The client rejects account changes and malformed
nested data before replacing its last authorized snapshot. Draft, Off Duty,
unreported and unlocated vehicles retain truthful states; preferred coverage
never supplies an invented private vehicle location.

Public Discovery is a different projection: preferred route or area coverage
is required for a vehicle pin, while provider discovery and the basic vehicle
listing remain available without that pin. Route offsets are display geometry
only. Taps compare visible centerlines and approximate-location outlines in
screen pixels, with labeled controls retained for ambiguous overlaps.

The latest owner decision replaces the two-upcoming-route limit with one current
and one upcoming route. Future percentages describe reservations, not loaded
cargo. Starting the upcoming route still requires an explicit actual-space
confirmation; elapsed time does not promote a trip or complete a shipment.
Provider editing preserves ordinary legacy commitments for deliberate resolution;
partner projections show the earliest upcoming route. Managed examples adopt
one upcoming route through a scoped, journaled refresh. Cargo-space photo
metadata, capture, requests and reads bind only to the exact current route;
historical files remain stored and shipment milestone proof stays separate.


## December 6 — customer links belong to the shipment owner

Only the actual shipment-owning broker/shipper or its explicitly authorized
workspace management shares customer links. Provider operation and assigned
driver access remain distinct permissions. Show both sides a focused Tracking
activity history: customer sharing and successful anonymous link openings,
plus openings by the opposite operational side. Use server time and retry-safe
visible-entry IDs; polling and preview bots are not recorded as human opens.
Keep a bounded 90-day history and label it as access context, not proof of
identity or reading. This supersedes provider customer-link controls; it does
not remove owner attachment, agreements or assignment workflows. Migration 340
is part of the local combined candidate. Production remains on hold.
