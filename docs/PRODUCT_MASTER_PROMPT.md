# Loadgistic product brief

This is the current source-product overview, not a deployment certificate.
[PROGRESS](PROGRESS.md) records the active task and release state;
[traceability](../specs/TRACEABILITY.md) routes each capability to its controlling
spec, implementation and tests. Read only the relevant contracts. Earlier product
notes are preserved in the [historical snapshot](PRODUCT_MASTER_HISTORY_20261020.md);
they do not override the current specs or latest owner decisions.

The [marketing agent handbook](operations/MARKETING_AGENT_HANDBOOK.md) maps
the product narrative to roles, actual screens, synthetic sign-ins and capture
guidance for the dedicated marketing agent.

## Purpose and people

Loadgistic helps transport providers share vehicle capacity and routes with
the enterprises and licensed freight brokers they work with. Shipment owners
build private transport networks and follow agreed shipments. Visitors can see
how a network works through operator-managed examples. Loadgistic does not own
the fleet, publish customer demand or guarantee availability or service.
Public marketing leads with planning freight with transporters and keeping
customers informed. Label example inventory where people actually browse it.

- A brokerage or enterprise chooses one business @username during setup.
  Owners, admins and invited members sign in privately and work under that
  workspace identity. Permissions and shipment history follow each person's
  stable membership. When a person also operates a transporter, their
  transporter identity applies in that workspace.
- Visitors discover opted-in transporters on Find Transporters. Fleet pins use
  the published base city. A single truck uses a preferred corridor midpoint
  or its published base city. Private Capacity Network opens an interactive
  example workspace for visitors and the team's own vehicle grants after sign-in. Guest Tracking uses a per-load link and separate code.
- Transport Provider owners manage their vehicles, drivers, capacity, sharing,
  devices and Tracking. Locally qualified work-first Home (FEAT-UIX/MOB-001)
  opens My capacity when driving, otherwise Manage vehicles when authorized.
  Find Transporters follows those work tabs. Explicit transporter search and
  provider/vehicle links retain browsing intent. Pressing Home within any current
  Home tab preserves it. Phone controls evenly fill their row and wrap labels;
  desktop tabs align with the page content.
- Brokerage and enterprise shipper network activation requires current approved
  business-owner National ID, business licence and business location proof.
  The ID belongs to the active workspace OWNER. Signup, public browsing and
  existing agreed Tracking/Support retain their own permissions. Transporter
  identity/business/location reviews are encouraged and optional; the separate
  additional-Live-vehicle authority safeguard remains.
- Enterprises and licensed freight brokers find providers in Discover Transporters
  and open Manage partners to review incoming, outgoing and accepted connections.
  Owners and workspace admins can send and decide requests. A signup link helps a
  new transporter register, then the business can find the account and connect.
  A transporter chooses each vehicle to share after accepting the relationship.
  Transport providers manage those shares in their own Manage partners workspace.
  Dispatch Vehicles handles vehicle-level capacity, route and tracking actions.
- Open Tracking on a shared route carries its vehicle and route into the
  authorized workspace. Open Tracking from an accepted transporter starts with
  that partner. The shipment owner chooses a shipment and confirms a tracking
  request. The transporter then decides whether to accept and which location
  permission to give. Changes to capacity estimates leave those agreements intact.
  Partial capacity shows the verification state of other current tracked loads.
- Platform administrators and assigned software staff manage customer accounts,
  software Support, document review and operational tools on the web. These are
  not customer-team roles and do not gain blanket private-location access.

One application shell keeps public navigation available and adds role-appropriate
menus after sign-in. Providers use Home tabs for their driving controls, managed
vehicles and example inventory. Enterprises and freight brokers open their
Private Network after sign-in. Group related management within the relevant record or Account;
avoid turning every database resource into another menu item. Web desktop, phone
web and Android preserve the same task structure, essential labels, icon meanings
and feature outcomes in layouts suited to each device. Admin and platform-staff
management remain web-only. Privacy stays inside the native app; external Terms
opens the published legal page. FEAT-MOB-001 controls installed parity qualification.

The web shell's compact company footer identifies MarketVision Technology and
the Jigjiga, Somali Region, Ethiopia office. It reserves normal-flow layout space
above phone navigation rather than covering map controls or attribution. Native
company details remain in About. FEAT-UIX-001 controls the current local candidate;
the release checkpoint records publication separately.

The homepage leads with “Plan freight with your transporters. Keep your customers
informed” and lets visitors choose Find Transporters or Private Capacity Network. About uses a truck with room on a route the reader needs to show how
transporters share available space and routes, and how brokers and shipping teams
plan freight and follow agreed shipments. Signup explains each role’s work. Use
location-neutral phrasing in public positioning, examples, metadata and campaign
copy.

Team invitations use the ordinary signed-in workspace permissions. The pending
Android invitation-entry repair in FEAT-MOB-001 preserves the invitation
destination through sign-in and Join; it grants no authority from a link and
does not restore a separate workspace navigation switch. Installed owner/admin/
staff qualification remains required before the replacement Play candidate.

The current provider-profile contract keeps provider accounts, including
self-managed drivers, as searchable identities; employed fleet drivers sit within
their provider's vehicle/profile view while eligible vehicles remain on Capacity.
FEAT-MKT-001 controls that change. FEAT-VER-001 now specifies flat blue/neutral
verification states and one current-authority basis for vehicle badges and
document filters. Installed native card/section qualification remains separate
under FEAT-MOB-001; use PROGRESS for exact source, schema and artifact status.

## Discovery and identity

In Find Transporters, visitors can search by account name, handle, city or
vehicle type. Filter by provider type, base city, current reviewed provider
documents, listed fleet size, connected licensed brokers and completed tracked
deliveries. To find service between two cities, match both on one published
preferred corridor in either direction. A fleet-wide corridor or a listed
vehicle’s corridor can qualify the transporter. Vehicle types offered are a
secondary filter. The separate signed-in network
finder also supports a published manager's first name. Selecting a transporter
opens its public card. Find Transporters shows a fleet marker at the published base city and
lets people open its profile or explore its vehicles. An account with one listed
vehicle shows a truck marker on a preferred corridor or at the published base city.

Private capacity markers show the latest eligible on-duty vehicle and driver
report, including Empty, Partial and Full. Going Off Duty removes the truck
from the private capacity map. A future trip can be fully reserved while the
current marker still shows room. The public directory shows service corridors
independently of each truck's current space. Capacity and location retain their
own age labels. Load preference and cargo photos belong to the selected route. Future trips
show reserved space, while the current route shows available space. The freight
catalog offers vans, pickups and cargo-appropriate heavy vehicles. Historical
equipment keeps its recorded identity. Use “vehicle” in shared UI copy.

The vehicle's current or next-work Empty or Partial offer uses a Planned route
of two to five catalog stops. Preferred route and Preferred area describe its
separate regular coverage. Older Planned areas remain in saved history.
Map and private Capacity return a vehicle matching any complete offer once,
while its other selected vehicle, status, permission and document filters still
apply. A route is ordered travel. An area is service coverage. The reported
GPS or Phone position has its own source, age and uncertainty radius. There is no separate
search mode that excludes Preferred availability by default. FEAT-CAP/GEO-001
own the acceptance and public/private consistency checks. An Area search compares
both advertised route points and area coverage within the chosen distance;
it does not exclude a vehicle merely because its offer uses a Route. Saved
coverage can render without a reported location; it never invents a vehicle
position, source or uncertainty circle at a coverage city. Current local source
and Chrome/Expo qualification, physical-device limits and remaining rollout
steps are recorded in PROGRESS and traceability.

Historically, the public provider-profile producer applied Planned/
Preferred geography and Empty/Partial eligibility rules through migration 217.
Its focused dispatcher/profile regressions, exact recovery, local postchecks and
canonical scale gate are recorded in traceability; hosted installation through 217
is independently confirmed in PROGRESS. The historical bounded
compiled-preview broker walkthrough confirmed a matching public account for
Partial Area search, plus representative private searches and permission denial.
It does not qualify the complete filter cross-product or independent Preferred-
only matching where Planned coverage overlaps. Public profile result counts are
accounts; matching vehicle counts remain separate. Private business profile
search intentionally remains text/page discovery, independent of map filters.

The December directory and route decision supersedes the historical matching
behavior above. The public discovery map describes preferred service. In a
private capacity workspace, a current or future space estimate belongs to a
single planned trip. Search cannot use another route’s time or percentage.

Public capacity and reported-location ages use the existing bounded localization
helper. Final web am/om320/390 freshness checks pass; Expo Map/Location/Vehicle
passes those sizes/locales, while direct Expo profile proof is limited to Oromo320
against its own DTO. A hidden Preferred Area caption has renderer-only evidence.
Current local source gates, JavaScript export and compiled web build pass;
PROGRESS and traceability retain exact evidence, earlier withdrawn captures,
artifact/physical limits and remaining rollout work.

In the default market view, when no restored viewport or explicit visitor/vehicle
centering applies, public and authorized Capacity maps start at the densest group
of available approximate vehicle locations. One distant signal therefore does
not shrink the active market to a world view. This camera choice never filters
signals. Visitors may pan and zoom globally; there is no Ethiopia or regional
camera clamp. Web desktop, phone web and Expo use the same cluster-selection rule,
with the map-engine zoom scale adjusted so the same area occupies a similar share
of the screen.

Public and private projections disclose only authorized information. Individual
manager/driver identity uses first name only; private last/father name, login
email, device identifiers, raw location and private proof files remain private.
Shippers and brokers retain their chosen account identity and safe reviewed-document
facts. They use the shared “Shippers & brokers” workspace label. Their owner
National ID, business licence and business location proof need current approval
before network/Dispatch activation. Public browsing and business-directory
identity remain separate; missing reviews do not reveal private evidence or
suspend existing agreed Tracking/Support. Current approvals add only their
matching safe trust badges through the private Trust review process. Transporter
profile reviews remain optional. Any review fee is handled offline.

## Fleet, documents and location

Owners may add multiple Draft vehicles. One vehicle may go Live without document
approval. More than one Live vehicle requires current exact-provider ownership
or the applicable operating licence verified in their name for an owned/financed
vehicle. Renting or permission to drive/manage does not qualify. Assignment,
publication, declared relationship and reviewed authority are distinct. Employees
control only their assigned vehicle with current permissions. Retirement,
reassignment, restoration and erasure preserve protected history and ongoing work.

Documents are optional evidence, not a service guarantee. Submission, Pending,
More info/Rejected, replacement, review and expiry/revocation have real private
file and authorization workflows. Business verification concerns the business,
manager and address; it cannot establish vehicle ownership.

New Capacity location reports come from the selected GPS device or Phone
installation. Historical Manual reports remain in the record. Markers show
the actual saved source for eligible reports. Public and shared locations use
the configured privacy area.
Source changes must not relabel old reports. Phone installation IDs and tracker
identifiers are private. Demo movement is confined to registered synthetic
accounts, with real-device takeover; it must not alter customer records.

The separate Traccar gateway/bridge and device controls require their own
operational evidence. Local simulation is not a deployed GPS server or physical
device certification. Real engine control remains disabled without the specified
hardware safeguards and separately authorized commissioning.

## Tracking and Featured

Provider-created Tracking requires pickup and delivery cities. A passing-through
city and a registered shipment owner can be added when applicable. The
authorized owner and explicitly permitted
staff can view the selected location source on the map, with its actual privacy
radius and age. Invited route/status viewers cannot receive the moving vehicle's
location. Membership alone does not authorize it. Loading/unloading proof,
ordered events, owner unloading approval, short verified-email sessions and
appeal/retention rules remain controlled by FEAT-TRK/SHP/ENT-001.
An open active per-load Tracking view checks for saved updates about every 20
seconds while foregrounded. The Tracking list checks active rows once a minute
and reflects confirmed changes from the selected detail immediately. Older
verified-email views retain their 60-second cadence. Manual refresh remains
available. Checks use the existing private projection and never extend access.
Hidden, completed and denied views stop automatic reads.

Pending October26 provider-detail presentation keeps a single current-status
summary, the route map, focused update controls, shipment facts and dated history
in distinct sections on web and Android. Location data and map camera behavior
remain unchanged; the owner's US phone location is intentional. Recovery controls must match the server's
editable fields and actual eligible replacement vehicles. FEAT-TRK/MOB-001 owns
qualification; the public guest Track layout is unchanged by this work.

Featured automatically prepares up to eight eligible Transport Provider account
showcases per scheduled day, rotates accounts through complete rounds, and keeps
their eligible vehicles and assigned drivers within each account's presentation.
Manual days remain protected. The current window is 22:30–23:59 Africa/Addis_Ababa
(10:30PM–11:59PM EAT). Rotation correctness must
cover later dates and exhausted rounds, not only today's populated demo.
The Featured header names the TikTok LIVE broadcast separately from the vehicle
timetable. It says when the broadcast is planned and says “TikTok LIVE broadcast
is on now” only after a permitted staff member confirms the stream has started.

Featured presentation shows AM/PM with EAT beside displayed
times, leaving canonical 24-hour schedule storage and calculations unchanged.
It omits the How Featured works disclosure and does not show a negative TikTok
strip when there is no scheduled/Live broadcast. The daily lineup remains
available independently of TikTok. FEAT-FTR-001 owns the display contract.

At most eight accounts receive at least ten minutes each; up to four two-minute
sponsor mentions fit inside that same 89-minute window. The heading is Daily Featured on TikTok
LIVE on web and Android. This identifies the programme; only a confirmed actual
broadcast is called on now. Past snapshots remain history, and incompatible
future manual schedules require exact review rather than silent rewriting.
Migration 210 is installed and the November 12 live public web review confirms the
evening window and eight-account lineup. This is not installed Android evidence
or proof that TikTok is broadcasting. FEAT-FTR/CON-001 and PROGRESS own the
contract and qualification respectively.

## Product boundaries and presentation

Platform transport-arrangement chat, Brokerage permissions, guest-support intake
and the special Share with Loadgistic audience are retired. Software Support
remains for authenticated customer/provider workspaces. Loadgistic's separate
brokerage operation uses an ordinary Shipper / broker workspace and normal grants.
Retained history/compatibility code does not make a retired service active.

There is currently no enforced subscription, trial or platform payment workflow.
Paid Transport Provider and Shipper / broker workspaces are a future commercial direction; pricing,
payment and store-policy choices are not implemented and must not be advertised
as available. Keep the existing no-plan access and retired-payment denial rules.

English, Afaan Oromo, Amharic and Somali are the supported UI languages. Write natural
local phrasing around the task and audience, not literal translations or internal
implementation notes. Keep screens compact, saved records readable, edits
intentional and maps large. User-generated content, privacy/deletion, reporting,
review access, consent and notifications retain their existing policy contracts.
SEO applies to public discovery and profiles; private workspaces and verified
recipient data must not become crawlable.

Every screen should make the person's current task understandable and easy to
finish, including first-time users and internal teams. Organize around the work
and its related records, not the database schema. Empty states explain what the
person is seeing and give a useful next step; a new provider's empty Capacity map
must guide them to create and publish a first signal. Saved information is
readable before deliberate, focused editing. Actions have clear names and return
paths; loading, errors, retry and saved outcomes are part of the experience.
Icons support recognition but do not replace labels when the action would be
ambiguous. Apply the same care to public, provider, driver, business-team,
Support, staff and administrator workflows on web and Expo. Validate translated
intent, fit and task completion in English, Amharic, Afaan Oromo and Somali.

For shared workflows, phone use is the stricter design case: deliberately place
the primary task, touch targets, navigation, map overlays and return paths for a
small screen and one-hand reach before adapting that task structure to wider
screens. Clarity should come mainly from hierarchy, grouping, sequence and
focused disclosure. Keep explanatory copy brief and reserve it for a real choice,
consequence or unfamiliar action; do not make users read paragraphs to understand
the layout.

## Evidence and changes

The [feature index](../specs/TRACEABILITY.md) owns navigation to detailed contracts.
AGENTS and [production authority](PRODUCTION_AUTHORITY.md) govern engineering and
rollout. A local implementation, visual approval, passing focused test, CI pass,
installed-device check and hosted deployment are separate facts. Keep dated
receipts out of this brief; update its behavior only when accepted contracts
change. No hosted deployment is claimed by this documentation consolidation.
