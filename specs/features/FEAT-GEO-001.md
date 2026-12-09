---
id: FEAT-GEO-001
title: Privacy-aware public capacity geography
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-PLC-001, FEAT-CAP-001, FEAT-PRV-001, FEAT-LST-001, FEAT-MAT-001]
problem: Capacity seekers need to understand nearby and route-based truck availability without exposing an exact Driver or visitor position.
behavior: Empty capacity uses either a Service area or Capacity route, while Partial capacity uses a Capacity route only. Drivers obscure device location before publication, the selected signal always shows a separate approximate-location circle sized by the Driver's accuracy, and each provider may publish one regular Service area or Capacity route.
contracts: [AvailabilityGeometry, CurrentRadiusArea, CurrentCorridor, RegularCapacitySignal, VisitorSearchArea, TruckPrivacyCircle, PublicCapacityGeography, GeographicMatch]
observability: [geographic_match_kind, visitor_location_consent_outcome, bounded_geography_query, public_map_open]
rollout: Reuse structured place references, prune pre-customer regular records deterministically to one per provider, add regular geometry fields, rebuild demo signals near reported truck locations, keep visitor proximity an explicit filter rather than a ranking input, and select one attributed HTTPS tile origin through public runtime configuration without proxying or bulk-copying tiles.
---

## Worldwide map and driver coordinates — October 7

Valid driver coordinates and map navigation are worldwide, rather than limited
by the initial Ethiopia catalog. The client sends only an approximate cell center within the
chosen privacy radius; longitude wraps into [-180,180] without exceeding its
distance from the device fix. Stored coordinates are finite and valid, including
latitude/longitude zero. Public/private proximity filters use the same world
bounds and cannot invent a (0,0) point for omitted inputs. Wrapped map copies and
dateline-crossing viewports are normalized to valid bounds rather than issuing
reversed/out-of-world queries or snapping the camera to East Africa.
Town labels come from a nearby catalog place or a neutral approximate-area label;
overseas positions must never inherit the nearest Ethiopian town. Place/route
selection retains the actual catalog; global navigation is not a claim that a
worldwide place catalog or reverse-geocoding integration is installed.

### Scenario: search for a place by a published local spelling

Given a catalog place has a local spelling in its alternate names+When a user types that spelling into a web or Android route place picker+Then both pickers return the same catalog place ID and coordinates+And an exact alias ranks ahead of broader script-only matches+And searches by canonical name retain their existing ranking.

Deploying alias search requires the corresponding aliases in the hosted catalog.
Fill verified blank aliases by catalog ID and source, preserving the existing
place ID, canonical name and coordinates.

### Scenario: a shared Capacity pin has a readable area and radius

Given a visitor or authorized partner opens Current Location on a Capacity map\
When that shared, already-obscured pin has a catalog area label\
Then the inspector shows the named area with approximate wording and explains
that the radius is measured from the map pin\
And the existing location source and report age remain visible\
And a missing or generic name leaves the radius anchored to the map pin in words\
And hidden or unavailable locations do not expose an area name\
And displaying the existing label makes no additional location request.

### Scenario: name the area shared with each audience

Given a phone or GPS tracker has supplied an authorized approximate position\
When Capacity publishes that point or Tracking reads the current shared point\
Then the local `place_catalog` lookup uses the already-obscured point at that
audience's selected precision\
And it names a known settlement only when one is within 25 km of that point\
And the name describes a nearby place without asserting an exact address,
municipal boundary, or the current position of the driver\
And an area outside catalog coverage still shows its shared map pin, radius,
source and age when available\
And viewers without location access receive no place name\
And Tracking history keeps its original observations.

The Capacity and Tracking projections retain their existing coordinate, area
label, source, radius and freshness fields. The service-only lookup uses a
coordinate index in Supabase Postgres and the imported OpenStreetMap settlement
catalog. Tracking resolves the latest eligible point at read time. Capacity
stores the name when it accepts a fresh report, so existing Capacity points keep
their saved labels until the next accepted report or republish. Browsers and
phones send no extra request for a place name. Check indexed lookup time,
known-place coverage and generic labels using local fixtures. Apply the backend
migration before verifying current GPS and phone labels on a hosted release.
Existing clients can still show the same shared position and radius if a label
is missing. Recovery restores the previous lookup and projection functions and
can remove the new index without rewriting location history.

# Public capacity geography

October26 owner decision supersedes the Partial-only-route restriction below:
Empty and Partial may each advertise Area or Route. Current and Preferred
coverage are all availability; a match to any complete offer returns the vehicle
once. Keep reported location independent and preserve same-offer endpoint,
direction and privacy rules. Implementation and cross-platform qualification are
pending under FEAT-CAP-001's October26 acceptance; no source-priority switch or
new geography engine is required.

### Scenario: current availability chooses one geography

Given an authorized Driver publishes current capacity\
When availability geography is selected\
Then Empty chooses Available in a Service area or Available on a Capacity route\
And Partial chooses Available on a Capacity route only\
And the choice is independent from the approximate current-location controls\
And immediate Service-area and Capacity-route signals do not require a date\
And an Empty current Service area or Capacity route is cobalt while a Partial current Capacity route is amber\
And geometry shape, status text, and the map key communicate the same state without relying on color alone.

### Scenario: current radius uses a Driver-obscured position

Given the assigned Driver chooses a supported privacy radius and grants browser location\
When current radius availability is refreshed\
Then the exact device coordinate is displaced in the browser before submission\
And only the displaced center, chosen privacy radius, safe general-area label, and timestamp are stored\
And the public map always shows a blue privacy circle sized by that chosen accuracy\
And all user-facing copy names that circle the Approximate current location or Approximate location radius rather than exposing the internal privacy-control term\
And Empty Service-area availability adds a separate cobalt hollow working polygon whose interior does not block route interaction\
And Fleet owners may preserve but cannot replace that Driver location with their own device position.

### Scenario: current Capacity route uses structured points

Given the Driver selects Capacity-route availability\
When two to five ordered route points are saved\
Then every point is selected from the reviewed place catalog\
And the public map shows a cobalt Empty or amber Partial route relationship with direction\
And no travel date is requested or inferred.

### Scenario: preferred routes are clearly labeled and limited

Given a provider records an undated preferred route or service area\
When they are published on the Capacity Board or microsite\
Then no more than one undated Preferred service area or structured two-way Preferred route appears\
And a route is presented as its complete ordered Place A ↔ Place B sequence while an area names its center and surrounding cities\
And the user-facing label states Preferred service area or Preferred route plus Confirm availability\
And it is not represented as a currently located truck.

### Scenario: visitor location is optional and client-private

Given a visitor opens public capacity discovery\
When the visitor grants location permission\
Then the exact coordinate stays in browser memory\
And a separately displaced search point and bounded search radius are sent only after the visitor enables the proximity filter\
And the interface confirms that a new device reading was received\
And the shared map shows a browser-rendered You marker relative to public uncertainty areas\
And public cards explain the resulting possible distance range when one is available.

Given the visitor denies or dismisses permission\
When the Board continues\
Then all public capacity remains browsable\
And manual place and route filters remain available\
And no repeated permission prompt blocks the page.

### Scenario: public map does not multiply map clients

Given a bounded cursor page contains many capacity signals\
When the Market renders\
Then one shared map is loaded and synchronized with the current filtered feed\
And no per-truck tile map or ranked List view is instantiated\
And its initial framing remains focused on Ethiopia while public and provider views may be panned only within a practical East Africa envelope\
And violet approximate location, status-colored current Service area or Capacity route, and muted-orange Preferred route or Preferred service area use shape, line style, icon, and text in addition to color\
And selecting a truck removes other truck markers and clusters until the selected card is closed\
And the selected marker remains visually distinct and above its signal layers at every fitted zoom while a compact in-map information window carries its essential truck actions\
And hovering or focusing one signal shows a temporary readable light-surface explanation with a restrained neutral border and signal-matched accent\
And clicking or pressing a signal pins the explanation until it is dismissed or another map target is chosen\
And clicking or pressing one signal pins only that signal's compact explanation until it is dismissed or another signal is chosen\
And overlapping current Capacity routes and Preferred routes use small opposite visual offsets on the public, Expo, and driver capacity-setting maps without changing their stored cities so each remains independently selectable\
And Service-area and approximate-location interiors remain non-interactive while their wide outlines remain available to pointer and keyboard users.

### Closed signal outlines — owner request, 2026-09-22

Given a selected truck has coincident current and regular service-area boundaries
or a Capacity route that returns to its starting city
When the map renders or zooms
Then the current and regular outlines occupy separate small screen-space lanes,
including the closing edge, regardless of vertex order or starting vertex
And each can be activated directly by pointer, touch or keyboard without a chooser
And the violet approximate-location circle retains its original center and radius
And stored cities, geographic matching, location precision and fit bounds do not change.

The map currently draws outlines only for the selected truck, with at most one
location circle. Current and regular closed outlines use inward/outward lanes up
to 12px, with corner displacement capped at 24px; open routes retain 6px lanes.
The inward lane reduces for tiny areas to avoid inverting their boundary.
Interiors remain transparent to map gestures. Crossings can intersect at a point;
they must not hide an entire coincident outline. Degenerate paths remain finite.

Plan: share a bounded pixel-path offset helper, close its joins consistently,
reuse existing signal interactions, and prove coincident boundaries/closed routes
with focused desktop/phone hit tests and screenshots. Local owner visual approval
is required before resuming full release gates. No database change; rollback is
the preceding renderer. Pure geometry and browser tests map to this acceptance.

### Partially shared segments — owner screenshot, 2026-09-22

The JAC X200 local fixture exposes a missed case: its current route is Dire Dawa
to Shinile, while regular service continues through Melka Jebdu to Dengego.
Canonicalizing each whole route from its endpoints places both strokes on the
same side of the shared first leg. Identical whole-route tests are insufficient.

Given current and regular signals share only a segment or part of a segment
When either path reverses, adds intermediate points, bends sharply, or shares a
polygon edge
Then the regular stroke chooses its display lane against the rendered current
segments, keeping at least 12px between parallel shared centerlines where a
bounded lane exists, regardless of overall endpoint order
And joins preserve the chosen segment lanes, using short bevels at sharp turns
instead of pulling a long shared segment back onto another stroke
And isolated crossings remain crossings, with no new chooser or loading step.

Prefer the existing lane when clear; choose the nearest clear alternative within
24px of the original edge, with corner displacement capped at 48px for those
clearance adjustments. Otherwise the normal 6/12px lanes and 24px corner cap remain. Test both synthetic edge
cases and actual mouse/touch selection along the shared Dire Dawa–Shinile leg.
The earlier local review request is superseded until this correction is verified.


### Scenario: tile delivery is centralized and attributable

Given any public, provider, Tracking, or location-picker map is rendered\
When its basemap loads\
Then the map uses the same centrally resolved HTTPS tile template and visible linked attribution\
And Content Security Policy permits only the exact resolved tile origin rather than a wildcard tile domain\
And an invalid, insecure, or subdomain-template configuration falls back to the direct `https://tile.openstreetmap.org/{z}/{x}/{y}.png` pilot endpoint\
And Loadgistic does not proxy, prefetch, scrape, bulk-copy, or self-host community tiles in the Netlify application.

### Scenario: legacy geography is migrated honestly

Given older capacity has Local, Long-distance, Both, dated Empty route, or preferred-route fields\
When compatibility projection runs\
Then resolvable active data maps to the closest current Service area, current Capacity route, or regular-service concept\
And obsolete Board fields are hidden\
And unresolved data stays preserved for rollback without inventing coordinates or publication.

## Contract ownership

- Domain: radius, route, direction, displacement, overlap, and update-age rules
- Persistence: current capacity, one regular Service area or Capacity route, and structured location fields
- Frontend: provider editor, public Capacity Board filters, cards, and one shared map
- Tests: domain, repository, authorization, E2E, and visual audit

The current map palette uses violet for approximate location, cobalt/slate for Empty/Partial capacity, and muted orange for Corridor routes or regular Service areas. Shapes, line styles and labels also carry the meaning. FEAT-LST-001 defines the compact map key, non-blocking details and catalog-city proximity acceptance.

## Location privacy across multiple views

Given the same driver shares capacity and shipment Tracking at different precision levels
When approximate locations are published
Then the shared point represents a stable area cell whose whole extent fits within the selected radius
And it is not a fixed-distance offset from raw GPS, which permits triangulation when several radii are compared
And repeated nearby fixes inside a cell do not reveal movement within that cell
And the same stored point is used for all authorized audiences at that precision
And longitude wrapping and pole handling remain valid; historical points are retained without claiming they used the new method.

This security correction preserves the radius as a conservative uncertainty bound,
not a promise that the actual driver is exactly that distance from the displayed point.
Tests cover many-to-one quantization, repeated fixes and world-wide distance bounds.
