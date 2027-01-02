---
id: FEAT-MKT-001
title: Frictionless public capacity marketplace
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-CAP-001, FEAT-FTR-001, FEAT-PRV-001, FEAT-SPN-001, FEAT-TRK-001, FEAT-VER-001]
problem: Manufacturers, workshops, growers, producers, and other capacity seekers need to discover legitimate road-freight options immediately without creating an account or posting demand.
behavior: Signed-out Discover Transporters, Dispatch Vehicles and Discover logistics providers use managed demonstrations. Signed-in members discover eligible published accounts and can hide example profiles. A new workspace starts with its own empty fleet or private dispatch network.
contracts: [PublicAppShell, PublicWorkspaceNavigation, PublicMarketplaceView, PublicCapacityProjection, PublicTrackingEntry, LocationConsentPrompt, ProgressiveCapacityMap]
observability: [public_workspace_navigation, public_capacity_query, public_tracking_entry, location_consent_outcome, anonymous_projection_review]
rollout: Release the public capacity surface with retired-route redirects, purge fake local demand records, and require a backup plus operator approval before any destructive cloud purge.
---

## Vehicle filters for sample routes

Given approved routes across several vehicle types, when a visitor combines
a vehicle filter with route or space filters, then return the same ordered
vehicles, route matches and next page as the full authorized reader. Multiple
vehicle types use OR. A blank vehicle filter leaves the eligible set intact.
An excluded vehicle cannot reappear through a future leg.

Migration 441 reduces work in `public_capacity_page` before the batches of
twelve. The existing reader still checks authorization and all filters. Never
discard a planned leg based on current space, location or time. Keep the
19-vehicle visitor limit and private team access unchanged. For NR-08/13,
check ordered cursor output, unmatched configurations and the unscoped
5,000-vehicle timings. Apply after 440. For a regression restore the previous
function definition with the same owner and grants. No data backfill.

## Guest Dispatch partners

Migration 391 scopes both the guest map and partner list to the same managed
roster of 19 vehicles across three fleets and five individual transporters.
Intersect filters with this roster before pagination. Never grant a real
connection or limit a member's private Dispatch records to the demo roster.

When a cluster can separate into individually selectable markers, replace its
count with connector lines and individual pins. Keep the original coordinates.
Leave the map visible until a pin or the list control is selected. Keep a
list fallback for groups that cannot fit without overlapping.

`GET /api/public/capacity/providers` lists the transporters with visible
vehicles in the guest Dispatch map. Count each vehicle once across report
pages, verify its owner as a managed example and return only the public
handle, display name and vehicle count. A signed-in session does not expand
this endpoint's audience. It never reads a member's private connections.
Selecting a transporter scopes the guest map to that exact handle. An
unknown handle returns no vehicles. A conflicting vehicle number cannot
override the transporter filter.

Run `tests/demo-dispatch-providers.test.mjs` for the projection and denial
cases. With local previews running, `node scripts/verify-demo-dispatch-providers-local.mjs`
compares every roster count with the paginated guest map.

## December 22 — public and member workspaces

Visitors choose Logistics Teams or Transporters. The transporter tabs are
Manage Fleet, Manage partners and Discover logistics providers. Solo Owner Operator and Self-Managed
Driver open single-vehicle reporting. Saved owner filters still select owners.
Returning members open their working home or the partner directory. The fleet
publication label is Published. Location freshness uses observation time.

## December 21 — public workspace header and service directory

This decision supersedes previous instructions to promote Featured or sponsors.
Given a signed-out visitor, when moving among Discovery, Dispatch, the
transporter workspace and the logistics directory, then one shared heading
and summary sit above two task links for the selected audience. On small
phones show the short platform summary above the task links. Keep distinct
metadata for each indexable route. Profiles, tracking, account entry and About
keep their task-specific content. Exclude programme URLs from the sitemap,
social previews and alternate language links.

Given a fresh example refresh, when browsing the logistics directory, then
brokerages, third-party logistics providers and forwarders are represented
with distinct service areas. Exercise the next cursor. Hiding example
listings must exclude them before counts, search and direct profile reads.
Re-running the refresh preserves identities and creates no duplicate records.
Roll out with FEAT-FTR-001 and FEAT-SPN-001 retirement, keeping NR-95 in force.



## Discover Transporters and Dispatch Vehicles

Discover and Dispatch use the same blue, indeterminate bar at the top of the
map while results load. The map controls remain reachable. A failed Discover
read replaces the bar with the existing retry action. The same indicator
appears for the retried read and disappears when results arrive.

Given an eligible provider in Discover Transporters, selecting the provider
emphasizes its anchor and offers a way to close the selection. Its publicly
listed vehicles use smaller configuration markers. An independent provider has
their own identity marker and reveals the vehicle after selection. Closing
restores the prior search and map. Display public preferred corridors or service
areas with the transporter and vehicle context. Open preferred coverage
first. In Discovery, location, current route and planned route explain access
inside their own rows without reading private signals. Use **Add to Network**
on the transporter and **Connect with Transporter** on a Discovery vehicle.
Pending requests open the existing relationship. Guests sign in first.
Guest Dispatch represents connected partners and uses **Assign shipment**.
A guest must never acquire a real connection or assignment from demo data.

Given a workspace has requested a connection or received a request
When a planner opens that partner’s profile
Then the existing relationship goes to Manage partners. Only an accepted
connection in either direction plus an active, authorized vehicle share can
enable dispatch. Check both when requesting and accepting. Preserve existing
shipment obligations if network access changes. See FEAT-TRK-001.

A temporary 502, 503 or 504 from the public directory can retry that cursor
once within the original read deadline. Keep membership checks separate,
abort superseded requests and do not retry permission denials or mutations.

Desktop Discovery gives the map most of the workspace and aligns its results,
transporter and vehicle panels to the same edges. Compact layouts keep the map
and provide explicit Results or Details actions.

Discover filters open over the map and current results, keeping the workspace
visible behind a light backdrop. The dialog keeps a draft until the user applies it. Closing the dialog
discards the draft and returns focus to the trigger. Clearing a search leaves
the committed filters intact. The directory preserves the last visible results
and selection after a temporary refresh failure within the same scope. A
permission denial clears the results, and a scope change starts a clean read.
Public Discovery retrieves up to twelve provider records per cursor request.
The map follows the cursor across the eligible directory so coverage and filters
include later pages. Exact handle links use the same visibility rules.

Guests explore only operator-managed accounts in Discover Transporters and
Discover logistics providers. Keep one shared introduction and use compact localized
badges on managed records. Phones show a short summary above the active tab. The server checks owner provenance
before pagination, search results and exact-handle reads. The guest directory
serves no real contact records. Legacy browser and device preferences cannot
clear a demonstration. There is no visitor switch.

Given a user compares transporters on web or mobile, when they select several
vehicle types, show providers with at least one listed vehicle of any selected
type. When they select several reviewed documents, require every selected
document on the same provider. Both groups combine with the other applied
directory filters. Vehicle-type and vehicle-level coverage criteria match on
the same vehicle. Clear restores the unrestricted group. A saved single-choice
history entry still opens with that choice selected.

Signed-in members can show or hide examples even when their search is empty.
The account preference applies across Discover, Dispatch, Featured and partner
lists. Hiding examples preserves existing connections and private grants.
### December 20 — member directories and guest demonstrations

Given a signed-out visitor, when opening a directory, a profile, a portrait,
Featured, or a vehicle on web or mobile, only managed examples may appear.
A valid real handle and an unknown handle receive the same sign-in invitation
without a contact, image, vehicle, title or search snippet identifying a member.
Marketing entry pages stay indexable. The individual profiles stay unindexed.
Guest navigation remains interactive. Add to Network opens sign-in. A
demonstration never supplies a real recipient for a connection request.
Given a signed-in member, when reading a profile, honor publication, blocking,
hidden examples and account permissions. The Featured card opens the profile,
which owns vehicle inspection. The connection and vehicle grant control dispatch.
Team Tracking remains in the authorized workspace. A private link and code
provide separate shipment access to a customer.

Check the visitor and member API projections and browser account transitions
without logging handles, links or phone numbers. Deploy the service projections
before the clients. A rollback must retain the more restrictive read gates
and purge caches that could serve old profile pages or assets.

When a signed-in user opens Dispatch Vehicles from Discover and uses browser
Back, restore their committed directory filters, search, and last completed map
position. The map position belongs to the directory's own history entry.

Given a new business or provider workspace, the real network starts without
invented connections. The separate example view uses only managed public example
inventory. Opening it creates no connection, grant or shipment and provides a
return to the signed-in workspace. Local role fixtures provide a populated
network for walkthroughs.

The signed-out Dispatch preview uses **Find the right vehicle for your next
load**. Explain space, routes and departure times. A member controls
**Show example listings** in Account. Hiding them excludes managed records
before counting or paginating results. Direct entry must also respect the
preference. The read-only **Workspace tour** is a separate opt-in view.

Dispatch filters also leave the map visible behind the dialog. In the journey
filters, departure and arrival each have their own date, hour, minute, and AM/PM.
Date and time share a row where there is room, and the clock stays full width
under the date on narrow screens. The date picker returns to the journey filters.

## Broker map navigation

A visitor looking for a transporter sees one result per eligible demo transporter. A
fleet with one published truck still has a company marker at its published
base. Opening a fleet scopes the map to that fleet's vehicles. Its name and
each vehicle's number distinguish similar vehicles. An independent driver has
a driver marker and a separate, smaller vehicle marker when opened. Returning
to discovery preserves the search and filters.

Individual directory vehicle markers and shared-city chooser rows use configuration-specific
vehicle artwork with a driver-at-the-wheel cabin badge. Fleet operators use a garage
symbol. Independent drivers and fleets form separate groups at every zoom. A single
result keeps its own marker. When both types share a city, each has its own
selectable marker and list of results. Multiple vehicles use the capacity map’s
numbered cluster style. Independent-driver and fleet-operator counts have distinct
visual styles and an accessible operator label. Inside a fleet, the count refers
to vehicles. Individual rows retain their configuration artwork. When a closer
view can separate the anchors, tapping a group advances by up to two zoom levels.
A group that would remain together at city detail opens its list immediately
and centers on the shared area in the same action.
On maps with space, the same interaction spreads the individual markers into
separate tap targets with short links to their original locations. The full
list is available on compact maps and for larger groups. These offsets only
affect the screen and never change a saved location, published corridor,
search result or sharing permission.
Fleets have navy rounded-square count markers and a matching navy accent around
each garage. Independent drivers have cobalt round count markers and the same
cobalt accent around each driver marker. Inside a fleet, vehicle counts and
individual vehicle markers share their vehicle-category accent. On private maps,
an individual truck carries the availability color of its corresponding group.

A short triangular tip joins the marker rim and faces the published coordinate.
The artwork sits clear of the city name. A single pin opens its account or
vehicle immediately. The selected pin grows and shows a close mark. Back
restores the map, filters and search. Where controls leave too little room for
a pin, its category list remains available.

Public transporter results display the provider’s @handle. A vehicle also
shows its unique Loadgistic vehicle number. Search accepts both the current
`LG-VEH-` prefix and older `LG-TRK-` references to the same vehicle.

The detail header names the previous view. Its return control and system Back
restore a selected fleet vehicle’s fleet and the fleet’s originating directory
view, including the prior search, filters, and map position. A vehicle opened
through a fleet can also return directly to the original search. On the provider
overview, the base city, reviewed documents, and public relationship and delivery
counts appear above the fleet and coverage lists. The vehicle view leads with
that vehicle’s signals. A transporter profile
opened from private Tracking returns to that record without carrying its access
parameters onto the public profile. Direct profile visitors can open the public
directory.

A selected vehicle has the same controls in the private map, signed-out preview
and provider vehicle profile. Show the vehicle, its number and configuration,
and driver once in the header. Provide Current Location, Current route, Planned
routes and Preferred routes in that order when the corresponding information is
available. Current Location opens the last reported area and source under existing
visibility rules. Header actions open the authorized profile or documents.
A fleet driver appears on their assigned vehicle. Their fleet owns the public
profile and contact link. An independently published provider can have their own
profile.

Current route opens the present trip's stops, dates, reported available space
and its capacity photo. The single upcoming plan opens directly with its dates
and estimated reserved space. Capacity photo viewing and requests belong to the
current route. The **Current trip photo** filter applies to the current trip even
when searching all journeys, and is cleared when choosing upcoming plans or
preferred coverage. If the selected report disappears,
clear its estimate and evidence. A preferred corridor describes the provider's
usual service and carries no estimate. A route detail shows stops in reading
order with alternating diagonal arrows. A planned trip has forward arrows. A
preferred corridor supports both directions. Area boundaries retain their list
of places. A two-stop route has one connector and a five-stop route has four. The map, legend, controls and details
use the same route colors and line patterns. Coincident lines have bounded display
offsets. A nearby map tap selects the nearest distinguishable signal. Each signal
also has a labeled control for keyboard use or tightly overlapping geometry.
The public directory offers only
its published discovery information. Opening real current details from a profile
requires a workspace vehicle grant and goes through the same scoped feed.

## Directory discovery and private map preview — December 2

Given an ordinary transporter has published a truck and a public profile, when
a member opens that profile, the member can see the vehicle and its current
verification. Switching its capacity to private preserves the public profile.
Signed-in Discover lists eligible transporters automatically. A provider with an
unpublished full profile still has a directory summary with their public
handle, provider type, registered fleet name or independent handle, and a
catalog-based town when recorded. A suspended, deactivated, moderated or
private review account stays excluded. Withdrawing the full profile removes
its profile link, public vehicle details, contact and proof facts while keeping
the basic listing. Capacity sharing, private grants and the examples-only
Dispatch preview remain independent of Discover.
Featured fleet size counts published trucks. Its availability indicator requires
a marked example with an open report, a current driver and a valid planned route.

Given a transporter publishes their full profile, when
a signed-in member selects the transporter, they can open the published profile, choose
a fleet truck, and inspect preferred routes and current reviewed credentials.
A fleet company has one directory marker at its base city, including when it
has just one published vehicle or the search shows one matching vehicle. A
single-vehicle independent operator appears at their published base city or at
a preferred corridor midpoint if they have no published base. Selecting a
provider opens its vehicle map and vehicle list. A vehicle marker requires a
valid published preferred corridor or area. It uses the first valid corridor's
midpoint, or an anchor within or on the boundary of its preferred area. Curated
example fleet vehicles may be spaced along their advertised corridor. Vehicles
without published coverage remain in the provider's list with a coverage status.
Providers remain discoverable and their eligibility to connect is unchanged.
Opening an individual vehicle draws its published preferred corridors and areas
while retaining the provider marker, which returns to the provider overview.
Each vehicle shows its platform
number, including in a group of overlapping markers. Visitors can return to
their previous directory search, filters and map position using the visible
controls or system Back. A profile opened from the directory returns to the same
selected transporter or vehicle. The directory uses the Capacity vehicle
illustration with a driver-and-wheel badge and a compact garage with three
vehicles for fleet operators. Each chooser row identifies its own transporter
or fleet vehicle. The attached tip faces the published city or corridor.
The base city is the labeled fallback. No GPS or phone fix, planned journey,
load state, available space, customer or cargo photo enters this directory.
Account-level moderation removes the entire account from the next read.

Given the owner saves multiple ordered corridors for the whole fleet or selected vehicles, a new fleet vehicle inherits the fleet-wide corridors. A vehicle keeps its own scoped corridors across driver reassignment. Existing driver-pair preferences retain their assignment checks. Each matching private vehicle exposes all its preferred corridors independently of its planned trip.

When a web profile's preferred route save is uncertain, the editor keeps the selected cities and vehicle scope and reads the latest routes before allowing the owner to resume editing. If the save was acknowledged and the read failed, Refresh reads the saved routes without submitting the change again.

When people compare transporters, the directory can filter by operator type, base, equipment and current reviewed evidence. Two places must match one preferred corridor or one preferred area. An area match uses published place coordinates inside or on its boundary. Equipment and vehicle coverage must match the same vehicle. The public profile and map report distinct accepted licensed broker relationships and distinct tracked shipments with approved completion. Only aggregate counts are public. The server verifies operator-owned examples. The directory shows one disclosure when its results include examples. An embedded directory inherits the profile disclosure. On wide screens, an adjacent workspace holds transporter results and the selected fleet or vehicle. On phones, the map shows a compact selected record and offers separate, explicit Results and Details tasks. Transporter identity and profile/network actions stay accessible while the visitor scrolls vehicle records, reviewed evidence and preferred corridors. The list places vehicles with published corridors first. The full profile provides the contact methods that the transporter published.

Given a visitor inspects a provider or vehicle in Discover Transporters or its
public profile map, **Add to Network** or **Connect with Transporter** starts at sign-in.
An eligible signed-in business can request the transporter from discovery using
its network permissions. Live location, Current route, and Planned route on the
public card describe the signals available after sharing. The transporter
chooses which vehicles to share with the business workspace.

Given a visitor opens Dispatch Vehicles, they can interact with operator-managed
examples, inspect an illustrative cargo photo and try requesting an update.
The preview cannot write a real request or notify a driver. Sign in remains in the
header. The selected vehicle offers the connection action. Authenticated private
maps use real grants.

## Visible Capacity freshness — November13 owner direction

Given a visitor or authorized private viewer has an active Capacity map\
When new saved phone/GPS or capacity reports become available\
Then the visible feed checks every15seconds without a new user action\
And hidden tabs stop polling/cursor work and return with one fresh request\
And a slow paginated window is allowed to finish; a timer cannot repeatedly
abort it or reduce its complete results. Each page has a30-second deadline,
with normal retry on a later visible tick.

Given a new eligible signal replaces the selected Capacity record for the same
existing public vehicle identity\
When the authorized page returns that replacement\
Then the selected details follow its new values and record ID without a
duplicate old marker, changing the current viewport or adding another click.

Given a completed viewport omits the selected vehicle signal\
When the client makes at most one automated exact-truck read using the same
authorized feed and filters, without viewport/cursor, within10seconds\
Then a fresh eligible result preserves the selected popup outside the viewport\
And a200 response without that row removes the old signal and selection\
And private failed/malformed/denied revalidation cannot preserve the cached row;
public transient failure may retain its honestly dated prior report and error\
And a deliberate new selection cancels the old selection task and immediately
requests the latest scope, never applying the old task's result to it.

Given a private feed or exact lookup returns401,403 or404\
When that response still belongs to the current request generation/audience\
Then cached private vehicles and selection are cleared for account, business and
retained private routes\
And an old response cannot erase or restore a new authorized scope. Normal200
omission of an individually revoked grant is also a denial of that selected row.

These are read/polling changes. They do not change real phone capture intervals,
source consent, privacy radii or server-side grants and do not claim push Realtime.
Actual local Chrome/Expo, database and installed-device qualification remain
separate from the focused request-effect regressions in
`tests/capacity-feed-refresh.test.mjs` (NR-81).

## Account-centered provider discovery — October 25 change in progress

Given a public or authorized private Transport Provider search\
When eligible provider accounts and their assigned fleet drivers are indexed\
Then each provider account has one searchable profile using its chosen account
name, handle and manager's published first name\
And a self-managed driver remains a searchable Transport Provider account\
And an employed fleet driver is not a separate profile result or an independent
profile-name match; the driver's permitted details appear within the provider's
vehicle/account view\
And eligible vehicle/driver capacity pairs remain discoverable on the Capacity
map with the same visibility, filter and permission boundaries.

Given a visitor opens a provider profile\
When they inspect its fleet and trust information on web or Android\
Then account identity and account document status lead into the provider's
vehicles, each assigned driver and the relevant vehicle/driver document groups\
And reviews/About remain reachable below the fleet\
And selecting an available vehicle retains the exact Capacity map target and
return path; legacy provider URLs still resolve to the same account\
And public output retains first-name-only identity and safe review summaries,
never private proof files, document identifiers, login emails or reviewer notes.

This is pending implementation and actual Chrome/Expo/installed qualification;
the ledger208 index still supports separate company-driver entries. FEAT-VER-001
controls truthful authority facts and badge presentation.

# Public marketplace

### October 13 transporter search refinement — locally verified; review pending

Given truck configurations, load space, current load, reviewed documents,
freshness, locations, routes or an exact profile are applied to the truck map\
When searching for a transporter by name, handle, published office city or description\
Then those truck filters do not affect the profile-search request, results, count or ranking\
And profile search sends only its text, page and existing blocked-profile exclusions under the public or verified-private authority\
And a profile still requires at least one eligible available assigned truck in that authorized audience, independently of the map filters\
And only Show trucks on map applies that profile's identity to the truck map\
And that explicit action retains the map's existing truck-filter choices\
And changing map filters does not restart, clear or restrict an otherwise unchanged profile search.

Given a visitor or authorized private-capacity team member optionally filters by a minimum estimated space-free percentage\
When a current Empty or explicitly reported Partial signal is eligible in that same audience\
Then the percentage condition combines with the other vehicle filters before pagination and map clustering\
And an omitted minimum remains neutral\
And the public map never reveals or matches a percentage from a Private current signal merely because a separate Preferred offer makes the vehicle publicly discoverable\
And an authorized private map may use the reported percentage only after its existing vehicle grant and team-permission checks\
And profile search remains independent of the vehicle-map filter.

Given an older Capacity link contains a transporter `q` query
When the page opens
Then that query initializes the independent profile search and its results,
while the vehicle map still loads without using `q` as a vehicle filter.

Given JavaScript is available when applying the existing truck-filter GET form\
Then client navigation submits the same form fields and action through the existing router while preserving profile-search state\
And server validation, private authorization, multi-selection values and the map reset key remain unchanged\
And the ordinary GET action remains a working no-JavaScript fallback.

This newest owner clarification supersedes older coupling of profile eligibility
to the map's selected truck facts or route/document filters. Preserve privacy,
assignment/availability eligibility and blocked-profile exclusions; do not add
unavailable/unassigned profiles, expose extra driver data or broaden private access.

Given transporter search finds an account while vehicle-map filters are active\
When its account card shows the vehicle count and the person opens its vehicles on the map\
Then the count identifies the account's eligible vehicles in this audience, independently of the map filters\
And the map still applies the selected vehicle filters to that account\
And an empty filtered map offers a direct way to review those filters without clearing them or changing the selected account.

Given a visitor opens the profile-search drawer on web, phone web or mobile\
Then its title and entry control say Transporter search in the chosen language\
And a visible, accessible Clear search control beside the input immediately clears the text, results, queued query and result page\
And any already-issued response is invalidated and cannot restore cleared results\
And clearing profile search leaves the map camera, applied truck filters and selected profile-to-map restriction unchanged.

Given at least two characters are entered\
When typing pauses for 500 milliseconds while the drawer is open\
Then the existing authorized search API fetches only its bounded result page\
And only one automatic search request runs at a time; further typing keeps only the newest query waiting\
And obsolete results are discarded immediately and cannot present old matches as current results\
And empty or one-character input sends no automatic search request\
And web text composition is completed before automatic search\
And Search or Enter submits a valid query immediately when idle, or queues the newest query while an existing request finishes\
And a changed query starts on page one, errors remain retryable, and private search still requires the existing verified session.

Clearing or closing cancels queued work and visible interest immediately. An
already-issued HTTP request may finish without updating the interface; the
latest interested query runs only after it settles. Unmount/access-scope cleanup
and the existing request timeout abort transport. Browser cancellation is not
treated as proof that a database query was cancelled.
The browser regression must explicitly pause its fake clock before checking the
499/500ms typing boundary; installing the clock alone still advances time during
browser work. Keep cancellation, composition, request counts and map-preservation
assertions unchanged. This corrects test timing, not application behavior.
Typing does not query or filter the truck map. Show trucks remains the explicit
profile-to-map action. Verify request coalescing, cancellation, clearing,
pagination, private authorization and existing server cost before claiming live
search is ready. No new search provider, schema or driver-profile policy is
authorized by this refinement. The owner's driver-profile question is advice,
not permission to remove existing records or publish additional personal data.

Local verification: `tests/transporter-search.test.mjs`3,
`tests/transporter-search-web.test.mjs`8 and native
`apps/mobile/tests/transporter-search.test.mjs`9 checks pass, plus5 retained
map/layout/access checks. `tests/e2e/transporter-search.spec.ts` and the updated
real-API `capacity-people-search.spec.ts` pass4 desktop/phone cases;
`mobile-transporter-search.spec.ts` passes2 actual Expo preview cases. Eight
bounded local endpoint checks confirm15-row pages and unauthorized private401;
four SELECT-only database timings establish the need for request coalescing.
Evidence/captures: `.local/transporter-search-20261013/` and
`.local/transporter-search-web-20261013-final/evidence.json`. Root/native types,
focused native lint and translation checks pass. Browser setup retries corrected
rounded-corner hit samples and obsolete5s dev readiness waits; no product timeout
was extended. Owner visual approval, full release gates, standalone Android and
production throughput/publishing remain unverified.

Latest independence verification supersedes the earlier coupled UI:11 web and11
native search regressions pass, including negative public/private filter leakage
and persistence above map-query remounts. A genuine320px web browser case and
390px Expo case prove results/count/page stay unchanged through restrictive map
filters without another automatic profile query; Show trucks alone adds identity
and retains the applied map filters. Installed Next Form preserves the original
GET action/fields, server validation and fallback using client navigation. No
SQL, API or authorization change. New empty-state guidance is translated in all
four non-English catalogs. Evidence:
`.local/transporter-search-web-20261013-independence/evidence.json` and
`.local/transporter-search-20261013/independence-review-artifacts.json`.
The earlier six browser cases preceded this final boundary; latest focused
checks/types pass, but owner visual approval and full release gates remain pending.

### October 13 accepted multi-selection filters — locally implemented; review pending

Given a visitor opens Truck filters on web, phone web or the mobile app\
When choosing truck configurations, current load, published location source, stop options or update-age options\
Then each meaningful option list permits more than one selection and shows the selected options clearly\
And a truck matching any selected option within one list may qualify\
And it must still satisfy every other supplied filter group and the public or verified-private access policy\
And no selection means that group is unrestricted\
And selecting or removing options remains in the draft until Show matching trucks applies it\
And Clear all restores the map and clears every selected option.

Given a visitor selects reviewed document requirements\
Then the existing requirement to match every selected document remains explicit and unchanged\
And public profile search remains separate from truck filtering\
And numeric distance, shipment origin/destination, direction and date bounds keep their coherent single-value meaning\
And an existing single-option URL/client remains compatible\
And invalid, unsupported or excessive selections cannot silently broaden results\
And canonical multi-option queries preserve pagination and cache isolation.

Given an initial Capacity deep link is rejected for invalid filter selections\
When the map viewport changes, a visible polling tick occurs, or the same invalid selections are applied again\
Then the known filter error and Review filters action remain visible without a viewport or periodic Capacity request\
And a delayed failed refresh cannot replace that error with loading or hide its recovery action\
When the visitor explicitly applies valid filter selections\
Then the corrected query loads its matching results and normal automatic viewport and fifteen-second refresh resumes.

This fail-closed recovery preserves the existing controls and valid-query
coverage, selection and retry behavior (NR-37 / NR-81). The existing invalid
multi-option browser regression covers viewport/timer stability and explicit
valid correction; rollout uses the normal reviewed web artifact, with no data or
API contract change. Application rollback restores the prior client behavior.

Given a visitor filters public or authorized private Capacity by location source\
When one or more of GPS device, phone or manual update are selected\
Then a truck qualifies when its published capacity location source matches any selected source\
And that choice combines with every other truck filter before cursor paging\
And a truck without a published source does not acquire a guessed source\
And the same source choices apply to a business workspace's authorized Capacity map\
And no tracker identifier, phone installation ID, exact telemetry or private location data is returned because of the filter\
And invalid or excessive source choices fail closed under the same bounded filter contract\
And leaving the source filter empty preserves current results and eligibility.

Acceptance requires combined-option regressions against the authoritative matching
adapter, equivalent public/private and web/mobile results, and focused desktop/
phone previews before owner visual review. No additional hosted SQL is authorized
by the separate approval of Featured137. Inspect existing contracts before choosing
whether a new SQL adapter is needed.

### October 13 accepted people-search drawer — locally implemented; independence review pending

Given a visitor opens Capacity on desktop, phone web or the mobile app\
Then the map fills the available workspace down to the application navigation\
And the transport-chat launcher floats over that map without reserving a separate bottom strip\
And map gestures, attribution, filters and people search remain usable around the launcher\
And opening chat or the keyboard preserves the existing conversation and safe-area behavior.

Given a public visitor or verified private-network viewer opens Capacity\
When the map initially renders\
Then maximize the usable map and expose only two floating entry controls: people search and truck filters\
And the people drawer contains its own search input with no automatic initial results\
And searches match only authorized public profile facts (name, handle, published office city and description), never private emails or plates\
And profile results identify Drivers, independent drivers and transport-company/owner profiles backed by eligible available assigned trucks independently of applied truck-map filters\
And each result opens its profile or explicitly shows that person's associated trucks on the map\
And typing or viewing profile results alone does not apply their text search to the truck map\
And truck filters affect map trucks independently of the people search\
And an explicit profile-to-map action combines the selected identity with current truck filters under the existing public/private authorization\
And the same working distinction exists on desktop, phone web and native Android.

Given a truck is selected and its close control is tapped at its center or edges\
Then selection closes and restores the prior camera/filter context\
And the close tap cannot hit the truck-information target\
And native full marker hit rectangles do not overlap, regardless of visual drawing order.

Keep existing profile availability/assignment eligibility and approved detailed
truck filters. Reuse the two map controls and profile cards; do not introduce a
standalone truck search category, expose private records or expand staff access.
Capture and review the actual local layouts before extensive release gates.

Multi-option verification: `tests/capacity-filter-{values,http,ssr}.test.mjs`,
`tests/sql/capacity-multiple-options.sql`, web control/browser tests and native
`multiple-truck-filters.test.mjs` prove bounded canonical alternatives, draft/apply/
reset, retained single truck registration and public/private authorization.139
is installed only in the backed-up local preview and disposable rehearsal;
production remains separate. Native/web pictures and five-language copy are
included in the focused preview, not a claim of installed Android acceptance.

Local evidence: `tests/e2e/capacity-people-search.spec.ts` passes12 focused
desktop/phone web/Expo cases with actual local APIs, including independent search
and truck filters, explicit profile map actions, deep-link dismissal and obscured
US visitor-location filtering. `selected-truck-exit.test.mjs` proves the native
exit is outside the marker registry and restores the previous camera. Actual
installed Android edge/center taps remain unverified. NR-29/35 apply; owner
visual approval, full release gates and publication remain pending.

### Scenario: capacity-network purpose leads the interface

Given a broker, shipper or receiver opens the public or privately shared map\
When the introduction or About page explains Loadgistic\
Then it leads with viewing transporters' reported space, routes and approximate locations together to plan loads\
And public discovery and email-authorized private sharing are explicit choices\
And providers retain control of public, private, combined and exclusive sharing\
And private shipment Tracking is a supporting workflow after transport is agreed\
And the same contextual meaning is present on web and mobile in English, Amharic and Afaan Oromo\
And no copy implies a paid subscription, platform-owned fleet, guaranteed availability or automatic capacity alerts\
And the compact introduction preserves map space and the existing navigation.

Verification: `tests/platform-narrative.test.mjs`, focused map-introduction and
unified-capacity browser workflows, actual phone/desktop preview review. The
October 10 narrative correction is implemented only after these checks; owner
visual approval remains required before release of the changed interface.

### Scenario: ordinary text search avoids unnecessary document scans

Given profile text or office-city search has no document filter\
When matching evaluates eligible trucks\
Then it reads the same public profile facts without loading document categories for every candidate\
And any requested owner, driver or truck document filter still reads authoritative reviewed categories\
And profile-card document presentation retains its complete metadata\
And result eligibility, search score, privacy and user actions are unchanged.

Verification: `tests/sql/capacity-search-metadata-cost.sql`, the existing ranked
search/document regressions and the unchanged five-second 5,000-truck scale gate.

### Scenario: transporter search and vehicle map stay bounded at scale

October20 unscoped regression requirement (pending): provider-selected timing
does not establish the ordinary map's performance. Measure no-provider initial
and combined occupancy/configuration reads as well, including continuation
pages and multiple provider scopes. Preserve exact JSON results and ordering,
current owner/publication qualification, driver assignment, sharing, document
filters and every matching cursor page. Keep the existing five-second query gate
and the mobile complete-map workflow; neither a503 recovery response nor a
narrower test query constitutes a latency repair. Any new SQL optimization needs
isolated parity/negative checks and separately reviewed local/hosted installation.

The local installed-body plan attributes about96% of this filtered page's time
to8,484 repeated assigned-driver lookups. Candidate179 may materialize the exact
current Driver once per latest vehicle and reuse that ID within the installed
map query. It must not change assignment authority, page size, visibility, filter
predicates, public fields or cursor ordering. Retain a service-inaccessible old
definition for exact parity and rollback.179 is installed on the backed-up local
preview;23-provider exact JSON/order/denial SQL, existing query/security gates
and the affected Expo profile/filter workflow pass. Expanded unscoped scale
timing and complete CI remain pending; hosted installation remains pending.
Verification: `tests/sql/public-map-assigned-driver-cost.sql`, required by the
CI SQL loop, `tests/e2e/mobile-transporter-search.spec.ts`, and the additional
unscoped initial/filter/continuation calls in `scripts/market-scale-audit.mjs`.

Given at least 5,000 disposable, explicitly shared vehicles with distinct assigned
drivers under one published, reviewed, operator-designated example fleet\
When Transporter search requests that fleet's handle\
Then the result contains one company, its matching-truck count includes all
5,000 synthetic vehicles, and its response stays bounded\
And the normal no-text vehicle-map page and route-filtered page for the
selected provider, plus the map overview, remain bounded and complete\
And provider-scoped map optimization preserves the exact vehicle rows, order,
public fields, publication eligibility, sharing rules and cursor behavior\
And each measured query stays within the existing five-second scale limit\
And all synthetic vehicles and identities are rolled back afterward.

The seven timed calls cover company search, its vehicle page, its route-filtered
vehicle page, overview clusters, and the initial, filtered and continuation pages
of the unscoped map. A failed timing still reports all completed measurements
and post-rollback fixture counts. To investigate, set `MARKET_SCALE_DIAGNOSTICS`
to a measured path (`profile`, `map`, `route`, `overview`, `initial`, `filtered`,
or `continuation`) or `all`. The optional replay runs after the timed calls and
saves the installed SQL plans and helper timings under the ignored `.local` directory.
A fleet that already opted into the public directory also has its single-provider
response size and latency observed after the seven gates. That observation has
a 30-second diagnostic limit and never changes directory consent.

On December 2, 2026, local migration 278 passed exact ordered map-page,
profile-search and cluster parity, fleet and independent driver authorization
checks, and all seven measurements. The 5,000-truck fixture measured 2.311 s
for company search, 0.804 s for its vehicle page, 1.990 s for its route search,
1.486 s for overview, and 0.704, 0.854 and 0.767 s for the unscoped initial,
filtered and continuation pages. The cluster counted all 5,000 synthetic
trucks and every vehicle page returned 15 rows. The rollback left zero
synthetic trucks or identities. In the same run the batched lookup emitted
5,088 authorized pairs in about 99 ms. Checking the previous scalar helper
on the 5,000 fixture vehicles took 2.883 s.

The listed fleet's optional directory result included 5,015 trucks, took
0.700 s in PostgreSQL and occupied 1,013,502 bytes before compression. This
measures the database response. Cellular transfer, Android rendering and
multi-user concurrency require separate evidence.

`scripts/market-scale-audit.mjs` exercises the actual profile-search RPC and
these separate map paths. Its October 19 CI run failed the older map-text search
timing gate (7.52 seconds against five); an isolated local actual-RPC probe
returned 5,001 profiles and a 15-item first page but took 119.57 seconds under
Docker Desktop contention. Neither result is a passing scale gate. The revised
gate and any search-cost repair need a passing isolated CI run before release.
The October 19 profile-search repair passed that part of CI, but the normal
provider-scoped map page took 7.18 seconds and its route-filtered page 7.67
seconds. Migration178 is an internal map-query cost candidate; its exact
result and five-second gate still require verification before release.

### Scenario: obsolete overview requests preserve normal discovery

Given a caller sends the retired overview parameter with public profile and truck filters\
When the public capacity HTTP endpoint responds\
Then it returns the normal authorized cursor page with the same matching truck IDs\
And it does not expose legacy aggregation cells or their older search rules\
And missing/private sharing policies remain excluded by the normal public query.

Verification: `tests/e2e/public-capacity-contract.spec.ts`. The ordinary web and
native interfaces already use cursor results; this correction adds no UI mode.

### Scenario: initial map read fails

Given the public or authorized private Capacity page opens with valid filters
When its first database read fails
Then the map, selected workspace and filters remain in place with a retry state
And retry uses the same authorized feed, without replaying a write or exposing
an internal error. Invalid filters still require explicit correction.

### Scenario: capacity is useful before login

Given a visitor opens Loadgistic\
When the public application shell and default Market workspace render\
Then the selected Capacity navigation identifies the workspace and a shared introduction explains the platform\
And one visible “Plan freight with your transporters. Keep your customers informed” heading names the page\
And the web introduction describes available space, planned routes, transport partners and the Open Market. Short phone views keep the headline and map choices while preserving usable map space\
And the public introduction and About examples use location-neutral wording\
And native keeps the heading alone, with localized wording for all supported languages\
And the native heading and map choices sit together above a framed map, with clear selected states for both map choices and application navigation\
And the two map choices are “Open Market” and “Private Network”, with natural translations that describe access without implying an exclusive vehicle booking\
And on a supported desktop or phone viewport the primary Market begins inside the initial workspace view without a website-scale hero delaying it\
And the Market uses the viewport remaining between its application bars, with compact search, filter, view, and location controls over the Map instead of extending the page vertically\
And the complete Market offers one Truck Map without a Map/List or Trucks/Providers mode choice\
And the Map offers public-profile search and truck/Service-area/Capacity-route filters, selectable truck markers, compact truck details, and a Transporter details action\
And selecting a truck opens a compact dismissible information window inside the fixed map canvas without adding document height or narrowing the map\
And that window keeps only the truck identity, availability, transporter, contact, and profile actions needed before inspecting its map signals\
And the persistent public navigation links directly to the separate Daily Featured Trucks workspace as well as the Truck Market\
And `/featured` renders the current programme, featured board, and clearly labeled separate Sponsored transporters panel without rendering the Truck Market\
And `/` does not server-render or hydrate the featured programme while `/featured` does not server-render or hydrate the Truck Market\
And repeated educational or promotional sections do not interrupt either workspace\
And About explains discovery and customer Tracking for brokers and shipping teams, and capacity sharing, driver assignments, and location sources for Transport Providers\
And About explains that transporters control whether current capacity is public or shared only with trusted email contacts and that confirmed work can use private Tracking\
And a paginated mixed result drawer accompanies the map\
And the primary map initially centers and zooms for the current Ethiopia market while allowing unrestricted geographic exploration without a country pan lock\
And browsing cards, filters, the truck map, capacity details, provider microsites, and tracking-code entry require no account\
And the page does not ask the visitor to post demand or sign up as a Business\
And the legacy `/capacity` URL preserves its query string while redirecting to `/` rather than rendering a duplicate market page\
And `/providers` redirects to the Truck Market without rendering a provider list or selecting a provider mode.

### Scenario: map status does not steal map space

Given Open or Private Transport Capacity renders with loading, no results, a recoverable error, or more cursor results\
When that state changes\
Then its message or action occupies a compact positioned region inside the bounded map canvas\
And it never creates an implicit grid row, increases document height, or reduces the phone map below 300 CSS pixels\
And map search, filters, location, legend, selected-truck details, attribution, chat, and application navigation retain non-overlapping operable regions at desktop, 390-pixel, and 320-pixel widths.

### Scenario: authenticated discovery does not fork the public market

Given a Driver, fleet transporter, or administrator wants to inspect public capacity or featured transporters\
When the actor uses workspace navigation or an older authenticated Capacity market URL\
Then Truck Market opens `/` and Daily Featured Trucks opens `/featured` in the public application shell while the signed-in session remains active\
And `/app/capacity` and its former detail routes do not render another Market, provider directory, or administrator-only copy\
And Driver Home remains the private Capacity management workspace for publishing that Driver's own truck signal.

### Scenario: provider-name search returns that provider's trucks

Given a visitor searches the Truck Market using a provider name\
When the public capacity query is applied\
Then only discoverable Empty or Partial trucks belonging to matching providers appear on the Map\
And featured or sponsored View trucks on map actions apply the transporter’s exact public handle as well as its readable name\
And automatic visitor-location refresh keeps all trucks from that explicitly selected transporter visible while adding the visitor marker for relative map context\
And distinct provider and driver result cards accompany matching trucks without adding provider markers\
And each returned truck's details retain a Transporter details action to its canonical `/@handle` microsite\
And free-text search uses published profile details; truck configuration and current/regular geography use the truck filter dialog.

### Scenario: public search lists matching profiles

Given a visitor submits a profile name, public handle, published office city or service description\
When eligible available trucks belong to the matching provider or are driven by the matching driver\
Then the drawer shows distinct paginated profile cards backed by eligible truck/driver pairs\
And only an explicit Show trucks action applies a chosen profile to the map\
And provider cards select the exact provider handle without adding company map markers\
And driver cards identify the public first name and provider, and locate the assigned truck\
And truck-only facts, private plate, login/contact data and inactive assignments do not match profile search.

### Scenario: shipment needs determine matching trucks

Given an existing API caller supplies a full-load or partial-load requirement and optional pickup/delivery locations\
When filtering public or authorized private capacity (the current visitor UI offers current load but no separate Space needed control)\
Then the system checks accepted load types and both current and regular routes/service areas without asking the visitor to choose a signal geometry\
And route matching evaluates every ordered segment and the selected direction/tolerances\
And service-area matching evaluates the complete polygon for eligible Empty or Partial vehicles\
And one supplied endpoint may match independently, while two endpoints must both fit the same eligible route or area\
And truck configuration, stops, document requirements, freshness and reported-location proximity may further narrow the same eligible pairs\
And each map item remains one latest available truck/driver signal while the drawer lists connected profiles.

### Scenario: every supplied filter contributes to truck eligibility

Given a visitor supplies any combination of free text, exact transporter, Empty or Partial status, signal geometry, truck configuration, load type, stop option, signal age, shipment endpoint, Service-area place, or explicit nearby radius\
When the public capacity query is evaluated\
Then each supplied criterion must match and each omitted criterion remains neutral\
And Empty and Partial capacity can each offer a Route or Area\
And one shipment endpoint matches its selected tolerance against every segment of each eligible current or preferred Capacity route or against an eligible complete Area polygon\
And two shipment endpoints must both match the same eligible route or Service area\
And a directional Capacity-route match compares the projected position of both endpoints along the complete ordered polyline, including routes with intermediate points\
And Either direction permits the reverse projected order without changing the stored route\
And search geometry, truck facts, freshness, and explicit nearby location are combined as eligibility checks rather than converted into a provider rank\
And map items retain stable cursor order, while profile cards use text relevance without claiming a transport suitability score.

### Scenario: one visitor's filter response cannot replace another

Given the public capacity endpoint accepts query-sensitive filters or cursors\
When Netlify or another shared delivery layer handles two different query strings\
Then each response is evaluated from its own complete query\
And the response is not stored in a shared cache unless that cache key includes every accepted filter and cursor parameter\
And Empty, Partial, geometry, route, place, truck, freshness, provider, search, and cursor queries cannot reuse an unfiltered or differently filtered response body.

### Scenario: the Market distinguishes signal age from availability status

Given an Empty or Partial truck was not updated recently\
When its marker, selected summary, or capacity geometry is shown\
Then Empty or Partial still describes the provider's last published capacity state\
And a separate plain-language capacity-update label states Today, Past few days, Past week, Past month, or Older\
And a separate approximate-location label states when that location was last updated\
And the selected summary does not call an older location current or imply the truck remains available\
And visitors are prompted to call and confirm older signals directly\
And the Market remains unranked\
And update time is used only as a deterministic bounded-cursor retrieval key, without a provider score or ordered visitor list.

### Scenario: search and view controls remain consistent

Given a visitor uses the Truck Map on a desktop or phone\
When search, filters, view choice, or current-location controls render\
Then the same compact command surface remains visible without hiding beneath the workspace heading\
And clearing Transporter search removes its text/results while preserving the map's applied filters and profile selection\
And Show all transporters removes an exact profile/truck restriction while preserving other applied truck filters\
And Clear filters removes all filter values and closes the dialog\
And applying filters closes the dialog before navigation\
And selecting Partial availability preserves both Route and Area geometry choices.

### Scenario: filters close when results are applied

Given a visitor has opened the Truck Market filter dialog\
When Apply filters or Clear filters is activated\
Then the dialog closes before navigation begins\
And keyboard focus is not left inside the closing dialog\
And the resulting URL and Market state reflect the submitted or cleared filters.

### Scenario: visitor receives an immediate nearby-location request

Given the public Board is usable without location\
When the client becomes interactive\
Then Loadgistic immediately requests browser location permission\
And permission success centers and zooms the map around the visitor's surrounding area without changing, ranking, or refetching the current results\
And nearby-truck filtering remains a separate explicit choice in the Market filter\
And permission denial or device failure does not block the map or manual filters\
And the visitor may manually retry after enabling browser site permission.

### Scenario: Map loading remains bounded and geographic

Given more public signals match the active filters\
When the visitor explores the Truck Map\
Then the browser receives bounded result batches without duplicate capacity identities\
And additional batches append automatically without a manual Load more trucks control\
And a phone without visitor location opens at a useful Ethiopia-level camera rather than fitting a distant East Africa overview\
And status-specific map clusters preserve distinct regional and city markets instead of joining distant markets through transitive neighbors\
And bounded screen-space placement keeps nearby Empty and Partial groups individually readable instead of drawing their labels on top of one another\
And every marker or cluster remains anchored to the geographic center of its members rather than being displaced into another town, oscillating between arbitrary screen cells, or changing position when the same zoom state is revisited\
And clustering work grows approximately linearly with loaded markers rather than comparing every marker with every other marker\
And each cluster has a bounded membership so zooming out does not collapse a whole region into one misleading bubble\
And visible shipment origin and destination controls evaluate eligible current and regular Capacity routes and Empty Service areas without ranking transporters\
And filters constrain the map without creating a ranked result list.

### Scenario: public navigation reflects the one-sided marketplace

Given any public page is rendered\
When the shared public application navigation and calls to action appear\
Then Capacity, Track, Featured, About, and the session-appropriate Transporter login or Dashboard action are available as route links
And the map provides the Open Market / Private Network choice under FEAT-SHR-001\
And Track appears immediately before Featured in both desktop and phone public navigation\
And one current destination is communicated visually and with `aria-current="page"`\
And desktop uses a compact floating workspace rail while phones use the persistent bottom navigation\
And an anonymous visitor reaches transporter setup through the unified Log in flow rather than a separate Market navigation item\
And the authenticated Dashboard action replaces login without leaving a signup item behind\
And Provider Market, provider directory, and Area Market actions are absent\
And Shipment Board, Post shipment, Business signup, and Business Directory actions are absent.

### Scenario: retired authenticated Directory cannot reach legacy data

Given a visitor or provider follows an old authenticated Directory or company-profile link\
When `/app/providers`, `/app/providers/[handle]`, or `/companies` is opened\
Then the request redirects to the public Truck Market or canonical public transporter microsite\
And useful provider-name search input is preserved where available\
And the retired member-directory search endpoint returns `410 Gone` without querying a compatibility repository.

### Scenario: claims remain evidence safe

Given the homepage explains Loadgistic's purpose\
When it describes makers and transport providers\
Then it presents capacity reuse, partial space, current Service area or Capacity route coverage, and regular Capacity routes as options rather than guaranteed savings, service, income, or outcomes\
And every discovery surface reminds visitors to confirm availability, identity, authority, documents, cargo fit, price, and terms directly.

### Scenario: public workspaces are visually light and purposeful

Given a visitor opens the Market or Daily Featured Trucks workspace\
When the route renders at desktop or mobile width\
Then warm white and off-white surfaces provide useful spacing around the primary tool\
And Loadgistic blue and orange appear in bounded navigation, actions, status, and trust accents rather than saturating whole sections\
And the hero visual shows young Ethiopian men at a metal door-and-window workshop handling incoming metal inputs and finished goods with local road freight, without presenting one truck as the product\
And its bright negative space blends into the white-first layout while navy, cobalt, and a restrained amber accent follow the approved Loadgistic palette\
And at mobile widths the full visual scales and crops to the available hero width, preserves its important workshop subjects, and uses soft white edge fades rather than exposing a rectangular image boundary\
And concise route actions lead directly to the Market, Daily Featured Trucks, Track, About, or transporter signup\
And the shell, selected navigation, and active tool read as one composed public application rather than stacked website sections\
And the Market uses a compact command panel beside the Map on desktop and progressive controls above the Map on mobile\
And explanatory copy stays subordinate to the two working marketplace tools.

### Scenario: mobile public workspaces open directly on their task

Given a visitor opens the Market or Featured route on a supported phone\
When the compact public app shell and selected navigation render\
Then the Market does not place a welcome or promotional header between the application bars and the map\
And the active Market or Featured experience begins in the first viewport\
And the page itself remains fixed while Map and board canvases fill their bounded workspace and List or disclosure overflow stays inside that workspace\
And map search, filters, location retry, legend, selected-truck details, and bounded loading remain operable above the fixed app navigation\
And Daily Featured Trucks opens as its own full-width app workspace rather than following the Market in the same document\
And the desktop footer is not duplicated beneath the mobile bottom navigation.

### Scenario: visitors reach the featured-truck board quickly

Given the current Daily Featured Trucks programme is published\
When its dedicated `/featured` workspace renders\
Then the date, daily truck type, 07:30–09:00 EAT window, and truck count are immediately understandable\
And the heading and introduction stay compact enough that the weekly programme and board remain close to the section entry\
And repeated explanation moves into provider detail, provider profiles, or About\
And the generated board blends into the public white-space system while retaining a realistic evenly lit surface, numbered truck images, Driver and provider identity, readable scheduled intervals, and current-live emphasis\
And no fixed illustration determines participant count, row count, or board dimensions.

## October 18 social account identity — approved local implementation plan

Given a visitor searches for a Transport Provider\
When a query matches its chosen public Account name, canonical handle or account
manager's first name\
Then these three published identity fields receive primary matching/ranking\
And existing explicitly public office city/About remain secondary matching facts\
And private legal/father names, login emails, unpublished profiles and hidden
records are never indexed or used as fallback account names.

Given a provider's public identity changes\
Then its profile/search/map/Featured/truck contact projections use the same
Account name and handle without changing its truck ownership or authority\
And personal and fleet providers retain the common Transport Provider label\
And profile search remains independent of truck filters; only an explicit Show
trucks action scopes the map to that provider.

Contract additions are Account name and first-name manager fields with existing
name/title aliases retained for older clients. Reuse bounded search, authorization,
normalization and existing trigram/text scoring; no managed search service or
private identity index is introduced. Focused authoritative167 SQL and adapter
regressions, followed by actual web/Expo tasks, are required before claiming
completion. Current stage: specification recorded, implementation pending.

## Contract ownership

- Pages: `/` as the canonical Truck Market; `/featured` as Daily Featured Trucks; `/capacity` and `/providers` as compatibility redirects to the Market; `/track`, `/about`, and `/@handle`
- Projection boundary: explicit public whitelists only
- Tests: repository, E2E, visual audit

### Editorial direction — owner clarification, 2026-09-21

Loadgistic helps transporters share capacity signals with known brokers and
enterprises shipping or receiving goods, or with the open market. Transporters
then provide professional private shipment tracking to brokers, their customers,
or enterprise contacts directly. Optional reviewed documents help people seeking
transport assess the provider, Driver and truck.

Apply this positioning concisely to About, public metadata, onboarding, Network,
Tracking and verification introductions. About carries the fuller story; working
screens explain the immediate task without repeating the platform pitch. Keep
real permission, privacy and badge limitations where relevant. Do not claim
screening guarantees, automatic/live tracking, bookings, payments, broker accounts
or enterprise dashboards that are not implemented. These are audience descriptions,
not new authorization roles. This is an editorial correction, not a workflow change.

Review: inspect desktop/phone About and entry pages plus local provider Network,
Tracking and Verification; preserve navigation/form actions and record captures.


Local editorial evidence: typecheck and source/spec checks passed; desktop/phone
captures of nine entry/workspace routes are retained in
`artifacts/narrative-review-2026-09-21/`. Setup after identity confirmation was
source-reviewed only. About's phone action obstruction is recorded as UIA-16;
owner visual approval and deployment remain pending.


## Ranked capacity discovery — owner request, 2026-09-27

Supersedes the earlier no-list/two-type suggestion presentation. Only entities
with a discoverable Empty/Partial assigned truck are eligible. The October13
clarification makes profile search independent of the truck map's filters.

- Given open capacity, when searching profile names, public handles, published
  office city, headline or About description, then rank exact names/identifiers
  ahead of prefixes, all-word text matches and conservative typo matches. Use
  PostgreSQL simple text parsing and pg_trgm, with no hosted search dependency.
- Given private capacity, then search uses only the verified email projection;
  no unauthenticated private search, hidden profile prose, private plate, login
  email, unpublished contact, inactive assignment or hidden signal is searchable.
- Given results, then distinguish Transport company, Owner-operator,
  Self-managed driver and Company driver using labels, icons and card structure.
  Company-driver results show only the already-published first name and provider.
  A provider/driver appears once per identity, with the count of matching trucks.
- Given any combined truck-map filter, then all criteria match the same eligible truck.
  Filters include existing capacity/geography/freshness/configuration criteria,
  current approved document type scoped to owner,
  driver or truck. Pending/rejected/expired documents never satisfy reviewed filters.
- Given the map workspace, then the sliding left drawer contains search and ranked
  results. All detailed filter inputs move into one Filters dialog with a light
  tinted backdrop, accessible focus/close/apply and scrollable phone layout.
- Given search changes, then stale responses are discarded, errors offer retry,
  and results are paginated server-side with stable ranking ties independently
  of truck-map filters. Clear search resets only profile text/results; map filter
  clearing resets the map/filter draft. Show trucks explicitly adds identity.
- Given English, Amharic and Afaan Oromo, then new controls and type labels are localized;
  provider-authored text is shown verbatim and never machine-translated.

Plan: inspect existing safe projections → implement additive migration 112 and
ranked typed endpoint → reuse shared map filters, replace suggestion dropdown with
results drawer → focused SQL, relevance, privacy, desktop/phone tests → owner
visual review before full gates. NR-01/02/03/08/10/13 apply. No production writes.
Rollback reverts search UI/API and preserves existing capacity/profile data; the
new read-only functions can remain until a separately reviewed removal.


Owner clarification: companies never become map markers. Company cards select
that provider and show all matching available truck/driver pairs; explicit Show trucks
loads complete matching cursor pages independent of the initial viewport, then
fits their truck geometry. Other applied filters remain in force. Empty search
continues the established viewport-driven map loading.


Owner's final search clarification: the drawer contains profiles only. Remove the
result-type/Show selector entirely. Truck facts, identifiers, routes and capacity
are filtered through truck filters and displayed on the map, not searched as
profile text or rendered as separate truck result cards. Search matches public
profile names, handles, office cities and published About descriptions, plus
already-public driver names. It never indexes private account details. Legacy
resultKind parameters have no effect. Companies still remain off the map; only
matching available truck/driver pairs render there. Public and private eligibility
retain the active-driver requirement.

Acceptance additions: GIVEN a truck identifier or make exists only on a truck,
WHEN entered into profile search, THEN it cannot match that truck's profile by
that fact alone. GIVEN profile search is applied, THEN result pages
contain profiles only and every profile has at least one eligible available pair,
independent of the map's applied truck filters.
GIVEN the filter modal, THEN no result-type selector is offered in any language.


Owner simplification: office city is searched using the main public-profile search
box. The filter dialog has no Office city field or empty Search filters group.
Published office-city matches constrain profile results only. Show trucks then
explicitly applies the chosen identity to the map. Truck-location geography
remains an independent truck filter.


### Scenario: overlapping map descriptions preserve native gestures

Given a short viewport places a signal description above truck document controls\
When the visitor wheels, drags or swipes across the description body\
Then Leaflet zooms or pans without activating the obscured controls\
And the description close button remains independently usable.

Evidence: `tests/e2e/map-clarity.spec.ts` desktop and phone native gestures;
the description remains inside the Leaflet container and bubbles body gestures
to it. This changes event handling, not its visible layout.


## Launch matching audit — October 7

Given any combination of public profile text and explicit truck filters
When search results and map candidates are computed
Then every supplied filter remains conjunctive; text relevance cannot rescue a failed hard filter
And profile cards contain only people/companies backed by currently matching available driver-and-truck pairs
And office-city words belong to public profile text while truck proximity uses only privacy-aware reported location
And recipient identity, internal notes, hidden contact data and unauthorized geometry are never indexed or projected.

Given a directional route crosses or revisits a place
When pickup and delivery can occur in order on that complete route within their independent tolerances
Then all qualifying segment occurrences are considered, not just the first nearest occurrence
And reverse order on a simple one-way route is denied unless Either direction is selected
And endpoints matching two disconnected signals cannot be combined into an invented route.

Given malformed, missing, out-of-range or degenerate route/area vertices
When geographic eligibility is calculated on either client or the server
Then the whole invalid shape is rejected rather than dropping vertices, coercing null to zero or inventing connecting legs
And self-intersecting/zero-area polygons cannot produce a service-area match
And valid zero world coordinates, complete concave polygons, narrow boundaries and intermediate route segments remain supported.

Implementation and property/matrix checks are in progress; no new matching-quality or
road-navigation guarantee is claimed. Reuse PostGIS geometry/geography and pg_trgm
with deterministic results. Existing profile-only search scope remains authoritative;
truck configuration, current location and shipment endpoints remain explicit filters.

## Marketplace/workspace switch — October 7, in progress

Given an authenticated provider browses public discovery
Then the header exposes Marketplace and My workspace directly, with the active
area indicated and no extra selection menu. Guests retain account-free discovery
and transporter login; staff entry remains web-only with its existing destinations.

Given the provider leaves a public map with an applied query and chosen camera
When they use the area switch and return
Then its safe return URL and public camera are restored. A new filter submission
or Clear all still resets the map as specified; stored presentation state never
contains feed records, exact driver fixes, tracking/email credentials or recipient
information. Unrecognized routes/query keys fall back to the area's home. Private
results are authorized afresh; a bookmark cannot grant access. Test narrow/desktop
layout and actual switch-return before owner visual approval and full release.

October13 regression lesson: NR-35 in `docs/SECURITY_REGRESSION_REGISTER.md`; local evidence and hosted/visual gates are tracked separately in `docs/PROGRESS.md`.


### Signed-out preview and vehicle profiles

The private-network preview has one page-level disclosure. Visitors inspect the vehicle and route, open an available photo, and use business signup to contact, request a photo or add a transporter. The preview never records a request. Shared-load verification comes from the recorded classification. Missing evidence shows an unconfirmed state. The provider profile renders vehicle details in the document flow. Its vehicle number identifies the truck across new capacity reports and its former report link remains usable within the same visibility scope.

## December 13 — About and signup narrative

About shows Logistics Teams and Transporters side by side or stacked on
phones. Each audience has a short summary and a direct, keyboard-accessible
signup action for guests. Signed-in members retain their navigation and the
policy links. The transporter operating model is selected during setup.
Business activation still requires
approved current-owner ID, business licence and location proof. Provider identity
documents remain optional; additional Live vehicles retain authority review.
All four languages receive the same capabilities without booking guarantees.

Use one reviewed coordination photograph consistently on About and web signup.
Native About bundles a JPEG so the new graphic adds no remote image dependency.
Check full image anatomy, equipment, cargo, device orientation and rendered phone
and desktop crops; reject defects instead of accepting plausible thumbnails.
Never generate invented Loadgistic interfaces or fake operational metrics.
Signup role selection remains task-first, with only the selected benefit visible;
Email and the verification action precede the About link. A business signup that
returns from code entry to use another email keeps its BUSINESS audience and
validated continuation. No registration, permission or verification requirement
is relaxed for presentation.

Returning from signup to About restores that browser session's selected audience
and transporter story. Store only one of the four known story identifiers.
Disabled storage leaves in-memory selection usable. Long role labels wrap at
phone widths. Reserve the native illustration frame independently from
the asset intrinsic dimensions and verify actual decoded pixels and displayed
proportions in the mobile renderer.

## December 13 — sign-in, public install and graphics

Sign-in uses a compact branded stage mark and focused email/code hierarchy while
retaining actual email delivery, invalid-code feedback, contextual continuation,
reset and reviewer access. The reset label can explain the existing resend path;
returning to email entry must not silently send another code.

After the existing verified-identity and signup-handoff guards admit a person
to transporter setup, its public shell omits the guest Sign in action. It keeps
the logo, language picker and ordinary public navigation, without presenting
an inactive identity as an authorized workspace. All other guest headers and
active-account controls retain their existing behavior.

The install page groups browser installation and Android beta access into two
clear options. Embedded browser installation retains the original one-shot
prompt, installed, waiting, dismissal and browser-menu fallback behavior. Its
primary touch target is at least 44px. The Android badge opens the existing beta
request form, and a clear browser alternative remains available. Preserve the
all-language copy, Gmail validation and request/status endpoints.

Use the reviewed conventional cab-over stake-body vehicle scene across the
public narrative and generic backgrounds. Prefer optimized public images;
format conversion must preserve the actual featured board and its actions.
Record full-image and rendered-crop checks in MARKETING_ASSETS.md. Tracking entry
is private. A received link opens a code-only form. The bare path offers recovery and no shipment lookup.

### Phone map, results and details

Discover Transporters opens on the map. Results opens the focused directory
search, and choosing a grouped pin opens its focused list. While a phone list
is active, its obscured map controls stay out of the interaction and focus
order. Back to map restores the camera, filters, and map access without a new
directory read. The explicit Results return restores focus to its trigger.

Selecting a transporter or vehicle returns to the map with a compact card
showing identity and available profile or network actions. Details opens
the fleet list, reviewed evidence and preferred coverage. A vehicle selected
there returns to the compact map card. Breadcrumbs and profile return preserve
the applicable vehicle, transporter, result query and filters. An unpinned
vehicle stays in its fleet list, with its missing coverage explained. Wide
layouts keep their map and companion panel.

Dispatch search finds transporters within its existing audience and permission
rules. On phones its Back to map action leaves the underlying camera and
committed vehicle filters intact. The focused search and map each expose their
own controls while active. On web, Use my location, its permission recovery
and its feedback belong to the map, separate from transporter search. Location
is still requested only by an explicit action, with precise coordinates kept
on the device and the existing obscured nearby filter applied to the map.

Browser coverage comes from
[`directory-loading.spec.ts`](../../tests/e2e/directory-loading.spec.ts),
[`directory-vehicle-coverage.spec.ts`](../../tests/e2e/directory-vehicle-coverage.spec.ts),
[`transporter-search.spec.ts`](../../tests/e2e/transporter-search.spec.ts),
[`mobile-transporter-search.spec.ts`](../../tests/e2e/mobile-transporter-search.spec.ts)
and [`map-feedback.spec.ts`](../../tests/e2e/map-feedback.spec.ts).

## Vehicle lookup before eligibility

Given a small fleet with many historical capacity reports, when loading
the newest eligible example results, then the website must return the same
ordered, filtered results and private-field projection as before. Verify with
the rollback-only search parity and designated example checks. Migration 383
resolves the exact vehicle before evaluating driver eligibility. It changes
no authorization or payload. Inspect the loop count for the vehicle scan in
a local execution plan. Rollback restores the previous join in that function
while retaining all visibility checks.
