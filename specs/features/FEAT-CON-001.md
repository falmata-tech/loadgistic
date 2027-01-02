---
id: FEAT-CON-001
title: Account directory, connections and shared capacity
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-IAM-001, FEAT-ENT-001, FEAT-SHR-001, FEAT-FLT-001, FEAT-VER-001, FEAT-FTR-001, FEAT-UIX-001, FEAT-TRK-001]
problem: People need one clear place to find transport accounts and manage connections, plus a Capacity map that can show only the vehicles shared with them. Email-only private Capacity makes the boundary and team experience unclear.
behavior: Enterprise shipper and brokerage workspaces require current approved business-owner National ID, business licence and location proof for network activation before they can request connections or use private vehicle Capacity. Transporters receive requests and manage vehicle grants. Signed-out directories and Dispatch Vehicles use operator-managed examples. Members discover active logistics team and transporter identities and Dispatch Vehicles requires private vehicle grants. Authorized customer Tracking links remain separate. Account and driver labels derive from current relationships and reviewed evidence. Featured rotates eligible provider accounts.
contracts: [AccountDirectory, ConnectionRequest, ConnectionDecision, AccountCapacityGrant, DriverVehicleShare, SharedCapacityProjection, AccountStatusBadge, ProviderFeaturedRound]
observability: [connection_requested, connection_approved, connection_declined, connection_revoked, account_capacity_denied, directory_count_visibility_changed, provider_featured_selected]
rollout: Introduce account-bound grants and requests. Remove obsolete demo email Capacity grants, challenges and their delivery jobs; constrain those legacy tables against new email access and exclude that path from private Capacity reads. Keep the visitor's Shared with you entry as a sign-in invitation; it never opens private rows anonymously. Keep public Tracking untouched. Convert Featured selection only after account eligibility, history and saved/manual-day rehearsals pass. Back up and rehearse the demo-data removal before any hosted rollout; roll back UI and new commands without deleting account request, grant or roster history. Never expose private rows through public discovery.
---

# October 24 account network change — approved for local build

The owner approved agent-led local visual review. This spec does not authorize a
hosted database write or a release. Implementation and test evidence belong in
`specs/TRACEABILITY.md` when they exist.

## December 23 — private Play reviewer access

Given an ordinary active member, including eligible platform staff, the
same member directory remains available. Given a registered private Play
reviewer, browsing, searches, direct handles and structured filtering use
only the published guest examples. Do not return ordinary teams or details
of incomplete businesses. Hiding examples results in an empty directory.
A disabled reviewer cannot regain member scope. Connections stay blocked.

Apply migration 386 after 384 and rerun public-logistics-directory.sql,
play-review-business-isolation.sql and the partner and business visibility
tests. Monitor counts of authorization denials without logging search input.
Retain the guard on client rollback. Correct any regression in place without
restoring the unscoped reader. See NR-98.

## December 23 — services, requested vehicles and areas

Given a logistics owner saves their profile, when they choose services,
vehicle configurations and up to eight service cities and eight directional
routes, store only the submitted catalogue choices. Resolve city labels on
read. Reject invalid choices, duplicate places, self-routes, stale versions
and edits by another account. A draft stays private. Publish and withdrawal
cover all optional details together. Earlier clients retain their original
response shape and cannot erase the new details or republish a hidden
structured draft.

Given an active published team, when a member or visitor narrows Discovery,
match any selected service, any requested vehicle and a selected area or
pickup-to-delivery pair together before handle pagination. An area includes
declared cities and route endpoints. A route requires that exact direction
on one lane. Nearby catalogue duplicates of the same locality can match.
Do not infer routes from office locations, shipments, personal saved lanes,
marketing text or adjacent cities. A missing declaration cannot meet a
structured filter. The signed-in basic identity remains discoverable without
those filters. The visitor and hide-examples policies are unchanged.

Apply migration 384 before opting clients into structured=1 and rechecking
the owner, guest, member, authorization, consent and filtering scenarios in
public-logistics-directory.sql. Monitor validation failures, revision
conflicts and query time without recording contact or payload contents.
To roll back the UI, remove the opt-in and retain the database protections
and owner data. Old clients can edit visible text and hide details. Reopen
a hidden structured draft using a client that can display it before publishing.

## December 23 — Discover logistics providers

Given a transporter searches for a partner by area, when the published office
city, coverage or introduction contains that term, both the website and app
return matching eligible profiles in the existing handle order. A phrase is
a literal substring. This is not an inferred route or an available load.
Given a visitor, a member hiding examples, a withdrawn listing or a private
phone, when a user searches or opens a handle, apply the existing audience
and document gates before paging. Keep @ searches limited to handles. Retain
exact opt-in phone matching for genuine member profiles. A connection status
failure offers retry without an actionable request until status is known.

For detailed cards the response and cursor are unchanged. Roll out migration 378
before both clients. Check search empty states, errors and latency without
logging entered phone numbers. Restore the previous five-argument function
definition from the pre-release backup to roll back the extra text matches.

## Automatic member listings and optional profile details

Given an active logistics business with a current owner and reserved handle,
members can browse or search its business name and @username immediately.
A missing city, draft profile or outstanding verification cannot hide this
basic identity. No contact, manager, document status, network count, coverage
or draft text can be inferred from a basic match. Review workspaces, inactive
accounts, hidden examples and mixed example partnerships retain their guards.
The member directory uses includeBasic=1. Older clients keep their published
cards until upgraded. The legacy four-argument reader uses the guest scope.

Deploy migrations 380 and 381 together before clients. If the new presentation
needs reverting, use the published-only API request and keep the narrowed
search permissions in place. Rehearse business-directory-privacy and
public-logistics-directory with a disposable business and transporter.

Given an active Logistics provider workspace has current owner identity,
business licence and location approvals, and a catalogue business city, its
owner can publish a profile for signed-in members. The preview and directory expose
only the business name, @username, city label, short bio, services, requested
vehicle types and coverage entered
for publication, and an optional business phone entered separately by the owner.
Details are private by default. Hiding them or losing eligibility restores the
basic listing, including on direct links. Search matches the same visible
fields. The primary directory contains no manager, personal contact, review
files, relationship history, live shipments or truck locations.

Visitors explore only managed demo logistics providers. The server checks
owner provenance before handle pagination, direct profile reads and searches
by name or @username. Demo callback numbers are excluded from results and
phone matching. Members can search by a published business phone to find real
businesses that chose to publish. A saved hide-examples preference takes
priority over query parameters. Review workspaces stay private. The server
verifies the cookie or bearer identity and prevents shared response caching.
Sign-in, a connection request and acceptance each preserve an empty private
dispatch network until a transporter explicitly grants access.

Given a signed-in eligible transporter opens a verified logistics account, a
connection request resolves that exact public handle in the database and enters
the existing pending connection workflow. An incoming or existing connection
keeps its state. Hiding details leaves network eligibility unchanged and preserves
existing requests and authorized partner records. Viewing or requesting a
connection grants no capacity, location, Tracking or account access. Older
business-to-transporter connection commands keep their current authority.

## Marketplace examples and private partnerships

Members can browse example profiles and hide them in their own marketplace.
The actionable partner search, direct request, acceptance and vehicle sharing
require both accounts to be real or both to be managed examples. Check this
before counting and paging results, and again at each write. Public visibility,
client filters and knowing a username never grant access. The private reviewer
boundary remains in place. Email invitations require real accounts on both
sides, including at preview and redemption.

Keep historical connections, grants and shipment records when an account
changes category. Allow decline, cancellation and revocation. Exclude mixed
accounts from private vehicle lists and new dispatch requests. The accepted
partnership and a current vehicle grant are both required, whichever side
initiated the connection. A link to a driver alone cannot expose fleet vehicles.

Apply migrations 367 and 368 before releasing either client. Verify that a
mixed pair cannot be found through an exact handle in the actionable search,
while the approved public listing remains visible. Existing clients can use
the same RPCs. If new requests must be paused, the 368 rollback script
temporarily removes service access to new request and invitation entry points.
Retain the scope guards and restore execution only after checking both roles.

## The two daily destinations

Given a signed-out visitor opens public Capacity or a public provider profile
Then public discovery remains usable, while Network and Shared with you expose
no account list, request button or private vehicle data
And the Shared with you switch stays visible as a reason to join
And opening it leads to sign-in or account creation, not an email-only access form
And existing authorized public-link Tracking remains usable without an account.

Given a signed-in business opens Manage partners from its navigation
Then the standalone workspace shows incoming, outgoing, accepted and past connections
And the workspace shows loading until the first connection list is available
And an empty result is shown only after a successful read
And members with Capacity permission can find eligible accounts in Discover Transporters
And an exact provider selected from Discovery can open the scoped request task
And owners and admins may request a connection or create a partner invitation for a transport provider
And an accepted partner's shared-vehicle action opens Dispatch Vehicles filtered to that provider
And the selected workspace and membership revision bind every partner command
And the business can open Dispatch Vehicles separately to work with each vehicle's private signals
And the partner workspace retains search and selection when returning from an authorized vehicle or shipment.

Given a business or eligible transporter has several pages of connections
Then Manage partners shows eight connections per page, with pending and accepted
connections before historical requests. The current workspace and membership
revision govern every business page. Vehicle sharing can reach every accepted
partner, including partners past the first 100, through bounded accepted-only
pages. Hidden example accounts stay outside these counts and pages. The older
unpaginated response remains compatible during rollout. Public Discovery uses
only its separate authorized connection-handle projection.

Old `/shared-capacity` bookmarks support the current Dispatch criteria after
sign-in, including combined selections from repeated filter parameters. A signed-
out exact vehicle or partner request can resume through the existing allowed
sign-in continuation. The old email, link token, or verification code carries no
authority and is dropped from those redirects.

Given a broker or enterprise opens Find New Transporters
When a listed provider has an accepted connection with the selected workspace
Then the provider is omitted from discovery results, filters and markers
And the provider's connection and shared vehicles remain accessible through Manage partners.
Pending and historical requests do not hide public providers. Another workspace,
signed-out discovery and direct public transporter profiles retain their own view.

Given a provider or assigned driver opens Manage partners
Then the provider's existing Connections and Vehicle sharing views remain available
according to the current assignment and sharing permissions.
The public Discover Transporters directory remains available separately.
Providers connect with shippers or brokers using accepted connections and
email-bound invitations in Network.

## Inviting a known partner

A business network manager can create an invitation for a transporter. A fleet
owner or independent transporter can invite a shipper or broker. The sender can
share or copy the link, replace it for the same invited address, or revoke it
while it is pending. The link expires after seven days and can be claimed once.
A fleet employee cannot invite on behalf of the fleet merely because the
employee can share an assigned vehicle.

Opening a link never accepts it. The recipient verifies the invited email and
can resume the pending task after signing in or setting up an account. When
more than one business workspace is eligible, the recipient chooses the exact
workspace before reviewing or confirming the invitation. Current ownership and
permissions are checked again when the recipient confirms. Brokerage and enterprise shipper accounts
need all three current business reviews to participate.

Given a recipient confirms from a different business than the workspace open
in the app, the confirmation names the business that sent the request. The
workspace switch preserves the link to that business's Manage partners view.
Inviting or confirming never switches the current workspace by itself.

Accepting a business invitation connects that business and the transporter.
Confirming a transporter invitation sends the business workspace's connection
request to the transporter. The transporter accepts the pending request in
Network. These operations reuse the same connection records and leave vehicle
Capacity grants, team membership, and Tracking to their respective workflows.
The shared token stays in the HTTPS URL fragment and in protected client
storage during the handoff. It is exchanged as a POST body with the server.
If the invitation preview times out or the service is temporarily unavailable,
the recipient can retry the preview with the same link. An invalid, expired,
revoked or used link shows the corresponding unavailable message.

Given a team member opens Tracking from a private route or accepted partner
Then Tracking checks the workspace and its current grant or relationship.
For a vehicle route it resolves the platform number and checks the physical
vehicle and stable route ID. A newer estimate on that route preserves the link.
The member chooses the shipment and explicitly sends a tracking request.
Existing tracking agreements continue when capacity estimates change.

Given a provider shares a vehicle privately from web or Expo
Then they choose a registered shipper/broker account, directly or through an
accepted Network connection, without entering an email address
And that account's permitted Capacity team sees the vehicle after the share
And obsolete demo email Capacity grants, access challenges and delivery jobs are removed
And retired email-grant API and database mutation paths reject new grants.

## Exclusive vehicle sharing

Given a transporter authorized to manage the vehicle has an accepted connection
with an eligible shipper or broker, when they choose **Share only with this
workspace**, save an explicit exclusive grant for that vehicle. A sole ordinary
share carries no exclusivity promise. If another workspace retains an accepted
grant or a direct legacy grant, ask the transporter to remove conflicting access
first. Keep all existing shares unchanged on failure. Both current and older
clients must respect the same vehicle-level write guard.

Given a permitted member of the exact recipient workspace opens Dispatch or a
private vehicle capacity profile, show **Exclusive to your workspace** only while
the explicit grant confers access. Directory and signed-out example data carry
no recipient or exclusivity data. Removing exclusivity keeps the selected
recipient's existing access. Disconnect or revoke stops access through that
grant. A temporary eligibility pause removes the badge and retains the owner's
ability to clear or revoke the share. Existing Tracking agreements keep their
independent permissions.

New sharing requests from older clients use the same accepted connection.
Historical direct grants remain visible to the transporter for removal.
Recipients require a current accepted partnership with the same transporter,
the same account category and the original grantor's continuing authority.
Apply migrations 334 and 335 before
the clients. Preserve grant revisions and audit records during rollback. If the
client rolls back before the schema, old clients still honor exclusivity.

## Connection authority

Given a signed-in account selects another eligible account in Directory
When it requests a connection
Then the recipient receives one pending request, not capacity access
And duplicate requests do not create duplicate grants or repeated alerts
And the requester's account identity, never a caller-supplied role or email,
determines the authority and destination.

Given a provider owner approves a request for its fleet
Then only the exact selected recipient account/workspace receives the explicitly
selected vehicles under each vehicle's current sharing mode
And business/team access is only for authorized members of that exact workspace
And a personal grant never silently becomes a business-wide grant.

Given an active driver has a current assigned vehicle and capacity-sharing
permission under its provider
When that driver approves a vehicle-specific request
Then only that current vehicle is shared
And reassignment, permission loss, inactive status or vehicle retirement
immediately removes the driver's grant authority
And the provider owner can inspect and revoke that vehicle grant at any time.

Given a grant is revoked, its recipient loses the corresponding private rows on
the next request; other grants, Tracking and audit history remain intact.

## Account identity and trust

Given a new person chooses Transport Provider or Shipper / broker before email
verification
Then the choice explains the intended workspace and survives the sign-in handoff
And each choice briefly previews its actual Capacity, Network and Tracking work
And the Transport Provider choice makes clear that one self-managed vehicle is
welcome, fleet management is available, and compatible GPS setup needs help
And the fuller About story remains readable on a narrow phone and in all three
supported languages without crowding the email/code form
But verified server-side membership and ownership, not that choice, authorize
workspace access; invited staff use their invitation rather than self-selecting
staff powers.

Given an existing person opens Sign in
Then it asks only for email and a verification code, with a clear Sign up link
And Sign up is a separate entry that explains and selects Transport Provider or
Shipper / broker before email verification
And an email new to Loadgistic reaches the account-type choice after its code
has been verified, without disclosing account existence before verification
And that choice accepts only the matching verified session, signed signup
handoff and still-eligible inactive identity; an unverified or suspended
identity cannot use it to gain workspace authority
And an active signed-in account returns to public Capacity unless it was opening
an intentional protected destination.

Given an account is displayed in Directory, Featured or a public profile
Then its primary status comes from its current provider ownership/financing,
active vehicle count and current driver relationship, or from its current fleet
employment/assignment for a driver account
And reviewed ownership, operating licence and permission are distinct evidence
badges; missing or expired review never becomes a verified claim.

For a signed-in Directory result, the status uses only currently published,
publicly visible vehicles. An employed assigned driver is a Fleet driver. A
provider with at least two such vehicles is a Fleet provider. A one-vehicle
provider personally driving that vehicle is Owner-operated only when ownership
is currently reviewed, or Licensed operator when their financed operating
licence is reviewed; otherwise it is Self-managed. A provider without a current
self-driving assignment is Account-managed. These are account operating styles,
not document-review badges or a grant of authority. An empty public fleet has
the generic Transport Provider label. Never reveal draft vehicle counts.

Given a shipper/broker owner chooses to show network size
Then signed-in accounts may see only a count of distinct currently connected
vehicles, not private vehicle identities or connection names
And the default is hidden, with immediate revocation when switched off.

## Featured and identity

Given automatic Featured prepares an unsaved Ethiopia-calendar day
Then it chooses distinct eligible Transport Provider accounts, independent of
vehicle type, from those not yet shown in the current cycle
And it starts a newly shuffled cycle only after all currently eligible accounts
have had a turn, avoiding duplicate accounts within one day
And a manually saved day remains unchanged and may deliberately repeat an
account; its first eligible turn counts in the current cycle, while an intentional
repeat remains in manual history without adding a second turn to that cycle
And automatic scheduling does not reuse an account before every eligible account
completes that cycle
And after a cycle completes, a newly shuffled cycle may show that account again,
including on the next day; each day's accounts remain distinct
And an imported published day is observed at most once: a current-round
conflict must not become a new turn in a later round on retry
And retrying a saved week preserves its days, slots and account-turn history;
a failed slot write leaves no partial day, turn or publication audit
And TikTok LIVE status continues to describe only an actual/scheduled broadcast.

The October26 FEAT-FTR-001 programme-window and minimum-airtime rule applies
without changing these account rounds or silently replacing a saved selection.

Given the public or signed-in shell is rendered on web or Expo
Then it carries one Loadgistic header and navigation model: signed-out visitors
keep Capacity, Track, Featured and About in their existing order; their
Shared with you discovery/sign-in path also stays unchanged
And a signed-out person sees Sign in at the top right, while a signed-in person
sees their account control and only authorized destinations
And a Transport Provider's primary destination is Home, which opens capacity
reporting for drivers or vehicle management for non-driving managers
And a driver who also manages vehicles can open Manage vehicles from desktop
navigation or the phone's More menu, and use Home to return to reporting
And the driver map has no second navigation row, while fleet drivers still
have access to Network and Tracking through the workspace navigation
And explicit provider-facing links to the public transporter directory still
open its transporter map, with a return link to the role-appropriate Home view
And the signed-in business keeps Transport Network as a navigation destination.
Its Discover Transporters and Dispatch Vehicles tabs retain their separate data and actions.
Manage partners is a separate navigation destination where the business has permission.
And Transport Network stays prominent on desktop and phone, with Featured as its
own marketplace destination
And the phone More menu opens on its first enabled tap after page load and
keeps authorized destinations available until dismissed or navigation occurs
And the signed-in shipper/broker's Tracking destination opens the list of
shipments that workspace members may access, with role-authorized details and
actions after selecting a shipment; it does not ask for an email to find them
And the explicit public transporter map does not expose private data; the
signed-out visitor's existing switch and sign-in path remain unchanged
And each of the provider's own currently published public vehicles has a
distinct, labeled marker, including when nearby vehicles are clustered; its
Empty or Partial status color and location-source badge remain accurate
And this comparison cue comes only from the signed-in provider's authorized
vehicle workspace, never from a caller-supplied handle or a public claim
And public Track remains a visible navigation item for signed-out visitors;
it is not a signed-in workspace destination, although authorized public links
continue to work
And eligible providers and businesses have a Manage partners workspace for their
relationships, with vehicle sharing available under the provider's permitted scope
And signing in lands a provider on Home and a shipper/broker on Capacity unless
an intentional protected destination sent the person to sign-in; signing out
returns to public Capacity without a shell switch
And no Marketplace/My workspace switch is presented on web or Expo
And compact phone navigation places provider Home first, with Manage partners and
Tracking directly reachable and the remaining destinations in More; About is
last, while visitor navigation remains unchanged
And the About footer on web and Expo says Jigjiga, Somali Region, Ethiopia
and identifies MarketVision Technology as the platform owner, with the company
name linked to https://marketvisiontech.com/.

## Build order and evidence

1. Inventory and test existing personal/team grants, visitor OTP and Tracking
   separation. Add account-bound projection and negative authorization tests.
2. Add requests/decisions, owner oversight, driver-assignment invalidation and
   account-scoped Directory with server-side concurrency/idempotence tests.
3. Align signup, shell, Directory/Connections and Shared capacity on desktop web,
   phone web and Expo. Verify English, Amharic and Afaan Oromo task wording.
4. Add derived account badges and the optional directory count with privacy tests.
5. Rework Featured provider rotation and admin manual controls with fairness,
   preserved-day, scarcity and four-week advancing-calendar tests.
6. Exercise the full visitor, driver, provider owner, business owner/staff and
   admin journeys in actual Chrome/Expo against local authoritative state; run
   source/type/build/quality gates once inputs are frozen. Release separately.

Tests: `tests/account-shared-capacity.test.mjs`,
`tests/sql/account-shared-capacity.sql`, `tests/account-directory.test.mjs`,
`tests/sql/account-connections.sql`, `tests/sql/account-directory-status.sql`,
`tests/account-directory.test.mjs`,
`tests/sql/featured-provider-rounds.sql` and affected web/Expo E2E journeys.
These are required evidence targets, not a claim that they already exist.

## Freight Broker and Enterprise networks

Given a BROKER or enterprise SHIPPER workspace has current approved business-owner
National ID, business licence and business location proof, its authorized team
may activate the private network and Dispatch. Each review must match the exact
workspace and current evidence context; the ID belongs to the actual current
OWNER. A pending, rejected, more-information, expired or changed-context record
does not qualify. One or two approvals alone never activate either account kind.
This December 6 decision supersedes the former licence-only broker gate and
optional enterprise review. It does not require transporter ID/business/location
review or change the additional-Live-vehicle authority safeguard.

Given either business owner enters Dispatch before activation, the partner sheet
is closed and a compact three-document checklist shows the current saved status
of each requirement. The owner can open the focused Business documents uploader.
If the owner's private first name is missing, the existing Account details task
collects it and returns to the same business documents without another personal
@username. A teammate can read safe statuses but cannot upload the owner's ID.
A teammate without Capacity still has the existing Account/admin guidance and
any separately granted Tracking access.

Given the owner uploads evidence, Account and Dispatch read the same saved
private document state. A pending category suppresses a duplicate submission;
a correction exposes its review note and permits a new file. Expired or stale
evidence needs a new current review. After all three approvals, Check review
status refreshes session authority and enters Dispatch under server permission.
An unknown upload result requires authorized history/readback before another
write, retaining the same-scope draft. Storage, reviewer authority and private
history remain unchanged.

Signup, public browsing, owner document access, existing agreed Tracking,
Support, relationship history, decline/disconnect and authorized grant revocation
retain their own permissions while evidence is incomplete or lapses. New network
requests, invitations and pending dispatch vehicle selection require activation.
A legacy receiver can still receive authorized Tracking. Neither reverting the
checklist nor rolling back the predicate deletes review or relationship history.

Given a directory visitor inspects live location, the current route or a planned
route on an example vehicle, then the notice describes the example and the live
signals available in their own network. An eligible signed-in broker can still
request a connection with an ordinary, unconnected provider. Example profiles
continue to suppress contact and connection writes.

## Workspace audience on both clients

Given the selected workspace is a managed example, its operators can connect
only to eligible examples. Real workspaces connect only to real partners.
The authenticated workspace context returns this flag for each membership
from the same owner classification used by the write rules. A missing flag
does not enable a connection. Revalidate scope and authority on every write.
Opening a guest demo never sends a request or preselects its account.

## Partner lookup in a large dispatch network

Given a logistics team has many accepted partners, when a dispatcher filters
vehicles by location, then a matching vehicle beyond the first thousand
records remains reachable. Resolve the connection to the active vehicle's
owning fleet or individual transporter before checking account scopes.
Either party may have initiated the relationship. An unrelated connection,
a driver-only connection or a mixed real and example pair never grants access.

Migration 382 changes query evaluation order only. Existing callers,
permissions and response fields stay unchanged. Run the capacity viewport,
example isolation and private grant checks. Observe elapsed time separately
from the number of records returned. For rollback restore the function body
from 367 including the scope check introduced in 368. Keep all existing ACLs.

## Dedicated vehicle dispatch — local candidate

FEAT-CON-001, FEAT-TRK-001, FEAT-ENT-001, BASE-BE-001 and BASE-FE-001.
Manage partners → Dedicated vehicles. The server endpoint
`/api/vehicle-agreements` and the service-only `manage_vehicle_agreements`
RPC scope the shared vehicle list and all decisions to one accepted connection.
The logistics manager supplies the team and current membership revision.
Actor identity comes from the signed-in session.

- Given a shared vehicle on a verified team’s accepted connection, when one
  manager proposes 1, 7 or 30 days, only the other account’s manager can
  accept or decline within 48 hours. The author can withdraw. One proposal per
  vehicle and partner can be open at a time. No reservation starts on proposal.
- Given an eligible proposal, when the other manager accepts, exclusivity runs
  from acceptance. Serialize against vehicle assignments and competing offers.
  Reject activation while a different customer or team has an ongoing shipment.
  Reject new conflicting requests and acceptance of older pending assignments,
  including provider starts without this team. Continue existing shipments.
- Given an active agreement, either manager can release it. Expiry, disconnect
  or loss of the original vehicle grant ends its effect without restoring access
  on a later share. The agreement never enables capacity or location access.
  Keep proposal, decision, release and expiry evidence. No billing or penalties.
- Given read-only staff, a driver without account authority, a different team,
  stale revision, expired offer or withdrawn sharing, reject changes without
  leaking competing partner names or shipment data. Recheck NR-96, 99 and 100.
- Given an otherwise visible vehicle reserved by another team or on a
  tracking hold, the team's private capacity page returns
  `dispatch_unavailable: true`. The message **Unavailable for new shipments**
  replaces assignment actions in the selected vehicle and route. Never identify
  another team, its jobs or the cause. Refresh the selection when the hold
  starts or ends. Existing authorized tracking and sharing are independent.
  A missing flag alone cannot authorize a request.
- Given a shipment transfer, exclude a replacement vehicle dedicated to
  somebody else or on a tracking hold. A standalone transfer cannot use a
  reserved replacement. Keep the current vehicle eligible for a driver change
  subject to existing permissions. Recheck dispatch rules on save.
- Apply migration 404 to local Loadgistic after 403. Test the signed-in client
  and rollback-only SQL. Before hosted rollout rehearse against a backup and
  check application coverage on existing clients. Roll back client exposure
  independently. Keep database protections in place through the last agreement
  and retain the history on rollback.

### Work hours and optional GPS checks

Given both managers explicitly agree to the same schedule, a real hardware GPS
assignment and the enabled continuity service, check reports during that shift
on East Africa Time weekdays or every day. Support overnight hours and start
at the later of acceptance and shift opening. Declines, release and viewing
remain available if checks are disabled. Do not turn on location sharing.

Given an overdue report, create one review reference for the gap. Exclude
phone, simulator, stale or late reports. Stop checking after the shift or the
agreement ends. Recovery records a fresh fix without closing a human review.
A missed deadline does not impose a penalty or suspend a vehicle. Partners see
status and a reference, never coordinates or private investigation notes.
Given a GPS fix observed after the deadline but before the next sweep, record
a recovered gap once if its deadline was within the last ten minutes and the
shift remains active. A fix at the deadline is on time. Only partner managers
see the review cue on the relationship. Support decides whether to resolve it.
Test migrations 406 through 409, the service-only sweep and disabled/enabled
web and Expo clients locally before enabling new terms on any host. Keep enforcement and
review running for existing commitments during a client rollback.

## Private dispatch groups

Given a verified logistics workspace shares vehicles with its transport partners
When an owner or team administrator with capacity access organizes dispatch
Then they may save up to 20 named groups of up to 50 vehicles, including
overlap. Other capacity viewers can select groups. A group never changes
sharing, tracking, assignments, partner agreements or driver access.

Given a member's active grant or partner connection ends
When a dispatcher searches, lists or filters the map
Then remove that vehicle from the group even after a new connection or grant.
Check the viewer's current workspace and example visibility on every read.
Filter before ranking or paging map results. Do not admit another workspace's
group or silently broaden a missing group to all vehicles. A stale update
must fail without changing the list.

The Logistics maintainer owns migration 411 and tests/sql/dispatch-groups.sql.
Deploy the schema before the clients. Roll back by hiding group controls,
revoking group management API access and preserving saved membership. Verify
the named-group and ordinary map feeds separately during rollout.

## Agreed hours and voluntary review (FEAT-TRK-001, FEAT-IAM-001)

Given an assigned driver using a registered phone with current consent and a
recent real report, when the driver opts in and both managers agree on the
same phone, schedule and gap allowance, only reports from that driver and
binding count. A device change or withdrawal stops future checks against
that consent. No coordinates or extra collection are authorized.

Given a newly recorded gap, when neither partner requests review, then
retain its timestamps, any recovery and closure privately. Never enqueue
a staff review or apply a restriction. When either current partner manager
requests review of that specific gap, record who requested it once, make it
visible to Trust and keep staff decisions private. Decline stale membership,
a different agreement, closed access or attempted review of unreported gaps.
Ship database changes before the new clients. On rollback disable new checks,
retain evidence and the database gate, and never silently reactivate consent.

## Independent services, groups and agreements

Given a business offers more than one service, when editing its profile
or filtering Discovery, accept freight brokerage, forwarding, third-party
logistics, courier delivery and local distribution together. Service tags
are optional. Grant no access or verification from a service tag.

Given a dispatch group, when a member opens a vehicle or starts a request,
keep the group as a private filter. Never require an operating mode on a
driver's report. Earlier group defaults have no effect on new work.
The office and driver decide vehicle use per shipment (FEAT-TRK-001).

A dispatcher who selects a group sees the most relevant current facts
in the map, list and new assignment. Pickup groups highlight additional
pickup visits and offer to pin a delivery stop. Depot groups highlight
the reported stage and offer a saved pickup stop. Direct freight keeps
route and space visible. Full and shared use remain decisions on the
shipment. Selecting a group never edits a report or creates a job.

Group summaries count distinct eligible vehicles within the authorized
result set. Show missing updates separately. Status filters narrow the
list. A dispatcher chooses one vehicle before sending a request. There
is no broadcast to the group or automatic reservation of a pickup.

Visitors can try the same decisions within a managed example vehicle
or partner. A preview may use illustrative readings on managed data.
Sign-in is required before sending or saving changes. A one-trip
handoff starts with a transporter.

## Pending offers

Given a pending offer and a later reservation for a different team or a
tracking hold, when either side refreshes, return acceptancePaused only
while blocked. Hide Accept, keep Decline and Withdraw, and reveal no other
party or review reason. A reservation for the requesting team alone never
pauses its own offer. After release, an unexpired and still eligible offer
can resume. Changing drivers invalidates the offer independently.

Migration 429 enriches the authorized pending request read and the inbox
with terms. Existing write checks remain authoritative even with an old
client or stale screen. Verify the pause by reading both sides after
reservation, release, hold and withdrawal. Do not log offer details.
Deploy the additive projection before clients. Older clients can ignore it.

## January 1 · Dedicated status in Dispatch

Given a private reader with capacity access for the team holding an
accepted reservation, expose its current deadline only for a vehicle
still shared through that agreement’s live connection and grant.
A proposal grants nothing. No deadline goes to visitors or another
workspace. Never expose the other team’s identity or contract.

The selected vehicle shows the deadline in East Africa Time. A hold
takes precedence. Drop the claim on expiry, on a failed refresh or when
the workspace goes into the background until it is revalidated. Sharing
visibility, per-shipment use, dispatch permission and dedicated time
remain independent. Ending a reservation preserves active work.

Deploy migration 438 before the client. Older clients ignore the new
field. Roll back the view by removing the new deadline from presentation
without removing the assignment guard or changing any agreed terms.

## January 1 · Private fleet shifts (BASE-BE-001, BASE-FE-001, FEAT-FLT-001, FEAT-TRK-001, FEAT-MOB-001)

Given a verified team with dispatch rights, when an authorized member plans
one shift across dedicated vehicles from different transporters, then all
selected reservations must still cover that window. Reject the batch on
conflicts, overlap, expired authority or a hold. Plans carry a reporting
point, operation, priority, optional pickup goal and instructions. They
grant no tracking, telemetry, vehicle management or shipment rights.
Given the assigned driver, when they confirm or report a problem, then
authorized dispatchers and the owning fleet see the reply for that vehicle.
A new assignment must never inherit the previous driver's answer. Given
concurrent changes, when a stale edit arrives, then preserve the new answer.
When a shift ends, the reservation closes or the underlying share disappears,
hide the plan and refuse further action. Retain the history privately.
Existing shipments and ordinary spot work remain independent. See NR-105.
Deploy migration 439 before /api/fleet-shifts and both clients. Monitor
denials and conflict counts without logging notes or locations. Roll back
new entry points and commands together, retaining private records and ACLs.
