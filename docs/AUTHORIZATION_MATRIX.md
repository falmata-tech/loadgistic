# Authorization matrix

## Current authority — local candidate, December 6

This older inventory contains retired email-only Capacity, guest Support,
Loadgistic audience and subscription rules. Those entries are historical; they
must not authorize current access. Current contracts are [FEAT-CON-001](../specs/features/FEAT-CON-001.md),
[FEAT-ENT-001](../specs/features/FEAT-ENT-001.md),
[FEAT-FLT-001](../specs/features/FEAT-FLT-001.md) and
[FEAT-TRK-001](../specs/features/FEAT-TRK-001.md), plus current server commands.

| Current action | Current boundary |
| --- | --- |
| Resolve a personal @username | Transporter and platform staff identities choose a private username. A brokerage or enterprise has one workspace username for its owner, admins and team. Staff with Customers permission can search an exact business username to find its active owners. Each result labels the workspace and opens the individual account through the existing audited read. Fleet employees’ personal URLs return 404 to other visitors. |
| Publish a fleet or independent profile | Publication requires an eligible active owner. A fleet employee can also own a separately published provider with its own independent signup or active vehicle. Fleet membership and assignment create no personal provider page. |
| Open a vehicle from Find Transporters | The directory shows the published transporter, vehicle number, equipment, public verification and preferred service corridors. Opening its transporter profile retains that public scope. |
| Browse the Example Network | Account-free. Public Capacity requires operator-managed example provenance and the current public projection rules. |
| Manage partners from Private Capacity Network | A member reads their workspace’s connections. Discovery requires Capacity permission and an eligible network. Requests also require owner or admin authority. Commands check the displayed workspace and current membership revision. A different tab’s workspace selection cannot redirect a request. |
| Share a vehicle or enter Tracking from a partner | The transporter accepts the relationship and separately grants access to each vehicle. A route link rechecks the current vehicle grant, the exact route and workspace Tracking permission. The shipment owner and transporter complete the ordinary Tracking request and acceptance. |
| Activate a business network | BROKER and enterprise SHIPPER require current approved business-owner National ID, business licence and location proof. Evidence must match the current workspace and actual OWNER. Pending, rejected, expired or stale evidence does not qualify. Signup, public browsing and existing agreed Tracking/Support stay available under their own permissions. |
| Read private Capacity | Brokerage or enterprise with all three current business reviews, the user's workspace permission and a current grant for the exact vehicle. |
| Read a Vehicle capacity profile | Require the current business membership, Capacity permission, transporter identity and exact vehicle grant on each read. A vehicle number, historical report ID, tracking agreement or sample URL flag confers no grant. |
| Publish shipment ratings | The shipment owner may submit one rating after handover, with an optional comment. A transporter profile shows the average and count from the latest ten eligible, published completed-shipment reviews. Private comments and reviewer identities stay in the authorized review workflow. |
| Start Tracking | An eligible shipment owner with Tracking permission may request a session for a vehicle they can currently access. A transporter or assigned driver may start Tracking under their own vehicle authority. Pickup and delivery are required, with an optional intermediate city. |
| Read the partial-load warning | Authorized private Capacity and Tracking participants receive only the verification state of other current tracked loads. |
| Read shipment Tracking from a guest link | Exact per-shipment link and separate code, with short-lived viewing authority. |
| Use software Support | Authenticated customer/provider workspace; platform Brokerage and guest intake are retired. |
| Read example activity | Active platform administrator. The service-only read reports synthetic worker status without write controls. |
| Review transporter identity/business/location | Encouraged and optional; a missing review is shown honestly and does not itself prevent ordinary transporter use. |
| Activate provider vehicles | Any provider owner may keep multiple Draft vehicles; one unreviewed Live vehicle, with exact qualifying ownership/financed-licence authority for additional Live vehicles. Employees act only within current assignments and explicit permissions. |
| Subscription/payment access | No current commercial enforcement; do not revive old plan denial branches from this matrix. |

Independent self-signup records an approved application. Fleet onboarding rejects existing providers and prior applications. Legacy imports can include a manually published personal provider alongside a fleet assignment. Review such records against the original independent signup or a provider-owned vehicle. The compatibility resolver accepts historical independent applications carrying a pending or more-information status.

### Transport network entry and return

| Viewer and entry | Destination and actions |
| --- | --- |
| Visitor opens Find Transporters or a published transporter profile | Browse service corridors, published verification, shipment history and the contact details the provider opted to publish. A sample provider points contact actions to business signup. |
| Visitor opens the Private Capacity Network preview | Explore sample signals and route photos inside the preview. Sign in or create a business network to use an actual partner’s shared updates. A historical sample vehicle link opens its public transporter profile. |
| Visitor opens an ordinary private vehicle link or legacy partner search | Sign in by email. The checked vehicle or partner-search intent survives verification. A new business actor can choose or create a workspace before returning. |
| Broker or enterprise member opens a vehicle | The selected eligible workspace must hold an active grant for that vehicle and permit the member to view capacity. Old report and vehicle-number links repeat these checks. An ungranted member receives a workspace choice without vehicle details. |
| Fleet operator, self-managed driver or owner-operator opens Network | Open the provider’s own accepted relationships and vehicle-sharing controls. Assigned fleet drivers use their delegated permissions. A provider managing its own vehicle uses its operational workspace. |
| Shipment participant opens a tracking link | Access follows that shipment’s agreement. The participant may open a published transporter profile. A private Vehicle capacity profile requires a separate vehicle grant. |
| Platform staff or administrator follows a public link | Public pages show the same published information. Authorized platform work opens in the corresponding web workspace. |

Use [PROGRESS](PROGRESS.md) for observed schema/release evidence. A metadata readback
is not a full live role/write regression.

## Historical authorization inventory

This inventory documents past releases. Use the current table and linked
feature specs for active roles and data access. Historical records are retained
under their current authorization rules.

## Audit boundaries (090–095 applied locally; SQL/concurrency/browser verified)

Public profile metadata (095) is filtered in PostgreSQL before rendering: hidden
contacts are null, private image paths are omitted, and bounded Driver names
contain only the first name. The public renderer never receives those private
values in intermediate responses, including development RSC debug data.

| Action | Required current authority | Preserved boundary |
|---|---|---|
| Retire/restore truck; recover nonterminal Tracking | Independent provider owner, transporter OWNER, or current Operations permission; locked record, reason and Tracking revision | Same owner replacement; Company drivers denied; terminal history retained; cancellation revokes guest access; assignment location reset |
| Correct workspace name | Customers permission, exact workspace kind/id, observed name and reason | No ownership, handle, contact, role or identity editing |
| Admin Tracking map | Operations permission and a permitted travel-phase LOCATION_AND_STATUS record | Current obscured events after reassignment fence only |
| Change own login email | Active provider, fresh current-email code, signed actor/action/target handoff, own Auth session plus email confirmation | No admin identity shortcut or public-contact update |
| Deactivate own account | Active provider, recent proof, explicit confirmation and no active-work blockers | Retain identity/history/files; platform-team denial; prevent new active work after closure |
| Public viewport overview | Existing latest public-capacity eligibility | At most 200 aggregate cells; no per-truck contact/identity payload |
| Private viewport/detail | Current email grant or Operations authority in SQL on every page | All filters precede bounded pagination; invalid bounds do not broaden |
| Unchanged Support response | Current member/assigned-team/guest scope verified before ETag comparison | No transcript or file metadata in revision; revoked access never receives 304 |

At this historical checkpoint, Capacity seekers were anonymous visitors and
authenticated users were transport providers or platform team members.

| Action | Allowed actor and scope | Denial behavior |
|---|---|---|
| Edit own account details | Active TRANSPORTER, DRIVER (including Company driver), or ADMIN; session actor only, including limited subscription access; bounded shared name and optional private phone | Inactive/signed-out/SUPPORT or tampered fields denied; no email, role, membership, permission or public-phone write; browser RPC execution denied |
| Manage public Driver photo | Active DRIVER, self only, including Company drivers and limited plans; explicit consent for uploads; persisted checks before Storage and activation | Non-Driver/inactive/other-account actors denied; no account/contact/assignment changes; browser table/RPC grants denied |
| Read public Driver photo | Anyone with its opaque current portrait URL; current ACTIVE image and active DRIVER identity rechecked each time | Old, removed, pending, unknown or inactive portraits return 404; no-store response; raw private bucket objects inaccessible |
| Browse public capacity | Anyone; only the latest published Empty or Partial provider signal, with separate capacity and approximate-location age labels | Off Duty, inactive, unpublished, and unauthorized private records are omitted; older active signals stay visible with confirmation guidance |
| Use visitor proximity | Anyone who grants browser geolocation; exact visitor point stays in browser and only a bounded query point is sent | No prompt loop; normal Board remains usable |
| View provider microsite | Anyone; published provider-selected fields and contact channels only; 12 active owned trucks per fleet page, current public capacity scoped to those IDs | `NOT_FOUND` for unpublished/unknown handle |
| Read Shared capacity | Anonymous browser with a valid email-OTP session that has not been idle for 30 minutes; only trucks actively shared with that normalized email | Generic invalid-code or expired-session response; no grant or truck existence leak |
| Manage truck Capacity access | Assigned Driver for that truck or owning fleet/provider; owner may view/revoke all owned-truck grants | `FORBIDDEN` or `NOT_FOUND`; no grant mutation |
| Read Loadgistic private capacity map | Platform administrator with Operations permission; only trucks explicitly shared with Loadgistic | `FORBIDDEN`; no private-capacity projection |
| Publish or edit current capacity | Fleet owner for owned truck; assigned company Driver with capacity permission; self-managed Driver for owned truck | `FORBIDDEN`, `INVALID_VEHICLE`, or validation error; no mutation |
| Refresh truck location | Assigned company Driver or self-managed Driver from its current device | `DEVICE_LOCATION_DRIVER_ONLY`; fleet owner cannot replace the Driver point |
| Manage regular service | Provider owner only; one Service area or Capacity route per provider | `FORBIDDEN` or `REGULAR_CAPACITY_LIMIT`; no mutation |
| Read or change Fleet Driver access | Active fleet owner for Drivers and trucks in the same owned organization; assignment and Capacity/Tracking permissions change in one transaction | `FORBIDDEN`, `NOT_FOUND`, or `SUBSCRIPTION_ACCESS_REQUIRED`; no partial assignment/permission change and no browser RPC access |
| Register a truck | Active Fleet transporter owner for its organization; active Owner-operator or Self-managed Driver for its own provider profile | `FORBIDDEN`, `SUBSCRIPTION_ACCESS_REQUIRED`, or bounded validation error; Company drivers, unrelated providers, anonymous callers, and browser RPC clients create no truck or successful audit |
| Manage sponsors and placements | Platform administrator only; transporter sponsors recheck feature eligibility and outside advertisers require bounded public copy plus HTTPS website and/or public phone | `FORBIDDEN` or validation error; no sponsor or placement mutation |
| Manage provider business information | Active provider owner for its organization/profile with current workspace access; theme, hero, and video fields are outside this command | `FORBIDDEN` or `SUBSCRIPTION_ACCESS_REQUIRED`; Company drivers and browser RPC callers receive no owner editor, mutation, hidden-contact disclosure, storage reference, or presentation overwrite |
| Start Tracking | Provider owner, self-managed Driver, or company Driver assigned to the selected truck with Tracking updates enabled | `FORBIDDEN` or `INVALID_VEHICLE`; no session, grant, email, or success audit created |
| Read provider Tracking | Owning provider and assigned company Driver with Tracking updates enabled | No provider history is returned to an unrelated or restricted actor |
| Manage Tracking parties | Owning provider or assigned Driver with Tracking permission for one active shipment | An unrelated actor cannot list, add, or revoke recipients; the customer owner cannot be removed; revocation supersedes outstanding OTPs |
| Add tracking event | Owning provider/authorized Driver; explicit state transition only | `INVALID_TRANSITION` or `FORBIDDEN`; no event |
| Share Tracking location | Assigned Driver for a location-enabled session, only during Going to pickup or En route | `ASSIGNED_DRIVER_LOCATION_REQUIRED`, `TRACKING_LOCATION_NOT_ENABLED`, or a throttled no-op; no unauthorized location event |
| Upload status proof | Same provider scope, and only Loading, Unloading, or Issue events | `PROOF_NOT_ALLOWED`; no file record |
| Read status proof | Current owning provider/assigned permitted Driver, active Operations-authorized team member, or verified active shipment recipient; event must belong to that exact shipment | Same 404 for absent/expired/unrelated access; recheck in service-only SQL before Storage; no public paths or caching |
| Create platform team member | Active administrator, verified in persisted profiles before any Auth mutation | `FORBIDDEN`; no external identity created by a non-admin, inactive actor, or failed authority lookup; SQL repeats the check |
| Request guest Tracking OTP | Anonymous visitor supplies one exact active recipient email and the matching shipment Tracking code | Generic outward response; an unknown or revoked email or wrong code creates no challenge or email delivery |
| Unlock guest Tracking | Anonymous visitor supplies the same approved email and Tracking code plus its unexpired single-use OTP | Generic denial; no customer detail leak or Auth account creation |
| Read guest Tracking | Browser session holding the short recipient-bound Tracking grant | Revoked/expired recipient or mismatched shipment returns no projection and the visitor must verify again |
| Submit provider review | Emailed customer owner for completed Tracking, once | `FORBIDDEN` or `REVIEW_ALREADY_SUBMITTED` |
| Dispute review | Rated provider, only for one- to three-star review | `REVIEW_NOT_DISPUTABLE`; rating stays visible/counted |
| Review evidence, ratings, billing, support | Platform role with the corresponding server-side permission | `FORBIDDEN`; action audited when allowed |
| Start Assisted matching | Account-free visitor with valid email, required callback phone, and bounded message | Rate-limited generic validation response; no public demand or account |
| Read or reply to Assisted matching | Signed guest session or matching email/recovery code; assigned Support actor; administrator with Support permission | `NOT_FOUND` or generic access denial; no contact, message, assignment, or file leak |
| Read Assisted matching attachment | Same guest-conversation session, assigned Support actor, or Support-authorized administrator | `NOT_FOUND`; every read reauthorizes the conversation |

## Privacy invariants

- Public capacity returns the provider-selected obscured truck point, not an exact visitor point or private shipment location.
- Contact phone, WhatsApp, email, and website are independently opt-in.
- The shipment Tracking code is stable and retrievable by the owning provider, but persistence stores only its keyed digest; the code never grants access without an active shipment recipient and email OTP.
- The owner grant expires 30 days after completion.
- The customer-owner email is private and is scrubbed with expired guest access; the provider retains the operational record.
- Verification files and tracking proof paths are never included in public projections.
- Private current-capacity grants are truck-scoped and revocable. A private truck
  is absent from anonymous discovery, including its identity, capacity and
  regular-service geometry. An Open truck may also be explicitly shared with a
  private recipient. A Shared capacity guest receives the Driver-selected
  approximate radius, never an exact device point or another email's grants.
  Background map traffic cannot renew the 30-minute idle boundary, and logout
  clears the restricted cookie immediately.
- Guest Assisted matching is private support. It creates no Load, demand post,
  ranking record, transaction, or account, and access codes are never stored or
  logged in plaintext.
- Member and guest message-history cursors identify a boundary inside an
  already-authorized conversation; they never grant access. Every page repeats
  current member ownership, assigned Support permission, administrator scope,
  or the guest's session-bound email digest. Unassigned Support actors cannot
  read a guest transcript or attachment, reply, or close it before a claim.
  Historical reads do not acknowledge newer messages. Attachments retain a
  separate authorized download and private no-store response.
- Guest Tracking projects only the Driver's already-obscured point and selected uncertainty radius, and only during Going to pickup or En route; no exact device coordinate is stored.
- Retired demand-side member-network and Business-profile routes do not
  authorize reads or writes. The current provider `Network` is a distinct,
  truck-scoped private-capacity access feature.

## Member Support attachment scope (migration 089)

| Action | Required current authority |
|---|---|
| Reserve/upload/attach reply | Active conversation owner, assigned active Support actor with Support permission, or administrator; conversation must allow reply; authorization before Storage and again at commit |
| Download recent/older/closed-chat file | Active conversation owner, currently assigned active Support actor with Support permission, or administrator; attachment and message must belong to that conversation |
| Reassigned staff, other member, anonymous download | Denied without bytes or private Storage path |
| Reservation/table/cleanup RPC access | Service role only; browser roles have no table or function permission |
| Background deletion | Claimed RETIRED/stale PENDING/retryable DELETING files only; never ATTACHED history |
