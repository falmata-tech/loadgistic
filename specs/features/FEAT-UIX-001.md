---
id: FEAT-UIX-001
title: Low-friction public discovery and provider operations
related_ids: [BASE-FE-001, FEAT-APP-001, FEAT-SHP-001, FEAT-CAP-001, FEAT-FLT-001, FEAT-PRV-001, FEAT-TRK-001, FEAT-VER-001, FEAT-BIL-001, FEAT-LST-001, FEAT-MKT-001, FEAT-FTR-001, FEAT-SPN-001, FEAT-ADM-001, FEAT-SUP-001, FEAT-MOB-001, FEAT-TRQ-001, FEAT-GPS-001]
problem: Capacity seekers need immediate, understandable discovery while transporters need simple mobile-first controls that represent their work professionally.
behavior: Public, provider, support, and administration workflows use a confident professional freight voice, consistent icon-first visual language, short labels, strong task hierarchy, touch-sized controls, concise safety text, reversible navigation, and list/map continuity without requiring seeker registration.
contracts: [LoadgisticBrandAsset, ProductVoice, PublicAppShell, SharedProviderTemplate, IconAction, TaskHeader, OrderedTaskStep, VisualChoice, TouchTarget, FactBlock, ReversibleDetail, EssentialHelpText, DiscoveryViewState]
observability: [ui_audit_unlabeled_control_count, ui_audit_overflow_count, browser_flow_error_count, public_discovery_action]
rollout: Apply shared primitives before page-specific simplification; retain privacy and verification explanations; validate public, provider, Driver, support, and admin views at desktop and mobile sizes.
---

## December 25 — recognize an item across views

Given a visitor or member reviewing a map, hovering or focusing an individual
pin shows an authorized summary without fetching data or changing selection.
Discovery shows the base or preferred coverage. Dispatch and Fleet can show
current space, route endpoints and separate update ages. A preferred match
cannot imply a current journey, a device source or a space report. Draft,
unreported and off-duty states cannot imply an empty vehicle.

When the user presses Escape, the preview closes and marker focus remains.
When the user taps a cluster and a member in quick succession, keep the
selection in view. A touch opens the compact details without a second overlay.
On returning from a vehicle, preserve the filtered camera and search draft.

Given a fleet manager choosing a vehicle to share, place access beside its
identity when the row has room. Keep the recipient visible through confirmation.
The same document disclosure affordance serves Dispatch, profile and Fleet.
Keep records without supporting facts static. For a failed initial read in the
app, offer a read-only retry. After a possible write, verify the saved result.

## December 24 — follow a partner through dispatch

A logistics team can open its connected transporter from Manage partners,
inspect the authorized shared vehicles and return to its filtered dispatch map.
A connection identifies a relationship. Each vehicle still needs a grant.
Determine connection state from the current workspace. Pending or unavailable
relationships and arbitrary link parameters cannot grant access. A fleet
manager opening Share vehicles from a partner keeps that recipient through
vehicle selection and confirmation. A stale recipient blocks the action.

For a fleet manager, Who can see it? opens Vehicle sharing in Manage partners
with the selected vehicle. Back to map preserves the roster filters. On a
phone, put this link inside Capacity signals. Check sharing permissions
again when a manager opens or updates access. A different or inaccessible
vehicle cannot inherit the link.

In the Transporters preview the middle tab shows partner access to the
same vehicles as Manage Fleet. Changing account type changes both views.
Inspecting access is read-only. Editing requires sign-in. The header’s
Sign up action opens account selection without carrying over sample data.

In the signed-out Logistics Teams preview, Manage partners is the middle
tab. Its roster and counts come from the same managed examples as Dispatch.
Only an example in that roster can appear connected in the preview journey.
Discovery keeps public coverage and connection actions. Dispatch shows
shared signals. Fleet management keeps editing controls. All three reuse
the vehicle identity and return behavior. On phones, opening details leaves
the map selection intact and closing details restores it.

## December 23 — dispatch a connected vehicle

Discovery starts a relationship. Dispatch shows space already shared with a logistics team. Keep the call and tracking actions on the vehicle. On a phone, tapping the vehicle opens identity and documents. Capacity signals opens one list of locations and routes. The chosen detail replaces that list. Closing it returns to the selected vehicle.

Use managed examples for visitors. A demo call or tracking request opens sign-in with a return to Dispatch. Never pass an example phone, vehicle, route or connection into the visitor’s workspace. A member needs the existing vehicle grant and tracking permissions. Keep the route and vehicle when starting from a shared trip.

- Given an example vehicle, when a visitor selects Call or Assign shipment, then sign-in returns to the visitor’s own workspace. The preview must omit phone links and a preselected transporter.
- Given an authorized shared vehicle, when the logistics user opens Tracking and goes back, then Dispatch selects the same vehicle. A direct private profile link also labels its return destination Dispatch Vehicles.
- Given a selected vehicle on a small screen, when the user opens a signal, then only that detail opens. On close, focus returns to the signal chooser and the map keeps its selection.

Map cards and the profile return label change at the presentation layer. Exercise the browser checks in map-entry-coverage and private-capacity-network, including the selected vehicle carried to Tracking. Roll out the web and mobile views with the normal client releases. Reverting the card and navigation changes needs no data migration.
- When a route is open on desktop, show only the Tracking action for that route. Closing it restores the vehicle action. Test that a route change cannot retain the previous route identifier.
- Enter Edit on a scrolled planned route and check that the first city is visible. Cancel must return keyboard focus to the original action.
- Simulate an interrupted read. An existing member must have a way to retry without being shown guest examples or an empty fleet. Never retry a write automatically.

## December 23 — keep the work in view

- On phones, show the selected vehicle and its main actions beside the map.
  Put the signal choices in one labelled sheet. Keep routes and controls
  reachable without horizontal scrolling. Retain the selection on return.
- Show a record or an explicit empty state before optional totals, shortcuts
  and filters. Keep a status and the control that changes it together.
- Review signed-out and authenticated screens with real local fixtures at
  narrow, short and desktop sizes. Check loaded content, translated labels,
  overlaps, touch targets, keyboard dismissal, deep links and return paths.
  A loading frame does not count as evidence of a usable screen.

## December 23 — focused tasks and motion

- Reuse one detail view for the same record, whether opened from a map,
  search or list. Restore the selection, filters, scroll position and
  keyboard focus on return. Give long tasks a navigable view of their own.
- Keep the current map or record visible behind a short task. On phones,
  fit the sheet to its contents up to about three quarters of the screen.
  Allow extra height for a keyboard, landscape or large text. Keep the
  active field, first suggestion and action row reachable. Aim for at
  least 44 by 44 points for touch controls.
- Keep motion brief and local to the surface that changed. A sheet should
  never move the map, restart a search or play again after a keystroke.
  Respect reduced motion. Verify opening, close, Escape or device Back,
  switching roles, very short windows and longer translations visually.

## December 23 — one detail view per record

Given a transporter finds a logistics team by name or @username in Manage
partners, selecting its identity opens the same authorized profile as
Discovery. Back restores the lookup term and page. Only the profile owns
the connection action. Any supporting review information in a lookup
must come from its authorized response, never a local assumption. Historical
links without an origin still return to Discovery.

Given a driver opens a signal from the map or controls, show the same
signal detail, then expose only permitted edits. Preserve direct access
to the capacity or duty action. Keep its visual priority and keyboard focus
clear. Use the same task tabs, contrast, and return pattern in visitor and
member workspaces. The role simulator belongs only to the local prototype.

Verify with the member directory browser journey and the Expo partner
and driver checks. Monitor invalid return parameters, clipped controls
and lost search context. Restore presentation and the return helper as a
unit if necessary. No extra access is granted by a return path.

## December 23 — upcoming trips and results

When a planned-route search matches a future journey, show the matched leg
and its estimated space together in vehicle results on both clients. Leave
the current space indication on the map. When the authorized projection
lacks the matching leg, never substitute a different journey’s percentage.

## December 23 — map and list navigation

Given a visitor or member is exploring the map, opening a list must preserve
the map and its filters. Discovery offers one search entry at a time. Its
desktop list can collapse and reopen. Phones initially show the map.

Given the Dispatch search field is blank, show only the map's authorized
results and respect current report visibility. Present rows in small batches.
Typing searches transporters. Clear returns to vehicles. Selecting a vehicle
from the list and going back restores the selected row when it still exists.
A direct pin selection returns to the map. A fleet vehicle with no location
can be managed from the list without inventing a position.

Verify in `tests/e2e/map-list-return.spec.ts` and the signed-in fleet journeys.
Rollback restores each map, list and return control together. There is no
new persistence or API contract.

## December 22 — public and member workspaces

Visitors choose Logistics Teams or Transporters. The transporter tabs are
Manage Fleet, Manage partners and Discover logistics providers. Solo Owner Operator and Self-Managed
Driver open single-vehicle reporting. Saved owner filters still select owners.
Returning members open their working home or the partner directory. The fleet
publication label is Published. Location freshness uses observation time.

## Section loading and navigation continuity

Within a signed-in or visitor session, keep navigation and the active tab
strip visible during a view change. Show a map, records, form or reading
placeholder in the task area as the server resolves the destination. Never
animate the navigation button or allow action on stale results. On cancellation
or a superseding selection, remove obsolete feedback. Let streamed sections
own their own progress after the route resolves. Support reduced motion and
announce the pending task to assistive technology. Keep the mobile fleet tab strip and
search field stationary across Vehicles, Drivers and GPS.

Scope streamed data to the current account, workspace, permissions and example
preference. An unresolved account or workspace change can require a neutral
screen. Preserve full document navigation across profile video policy boundaries.
A filter submission must keep its context, prevent stale directory actions and
restore the matching search on Back. One capacity read serves both the map and
any empty-network actions. Independently loaded Tracking views may fail separately.

Verify with deliberately delayed responses on desktop and narrow phones. Check
the intermediate state, history, access restrictions, empty results and retries
as well as the final screen. See `tests/e2e/workspace-loading.spec.ts`.

## Public audiences and customer tracking

Given a visitor opens web, mobile web or the mobile app
When choosing a workspace
Then the first two destinations are **Logistics Teams** and **Transporters**.
The six main guest views share one introduction above the task tabs.
The heading introduces a shared freight platform. Invite visitors to explore how transporters manage fleets and share cargo space and how logistics teams assign and track shipments. Keep both roles in the compact phone version. Keep the introduction free of account actions. Place **Sign in** and **Sign up** together in the guest header, with the language picker accessible down to 320 CSS pixels. The signup form starts with the current audience selected. Visitors can change the choice before submitting their email. Common pages describe both roles. Customer tracking is absent from
visitor menus, shortcuts and search indexes. Authorized teams keep Tracking.

Given a customer opens a received link
When the link is valid in shape
Then the screen asks only for the separate code unless this link has a
current grant. A bare bookmark gives recovery instructions. An unrelated
grant, shipment reference or query parameter cannot open a shipment.
Follow FEAT-TRK-001 for ending access. Keep confirmation in context and
separate from approving delivery, ending GPS reporting or cancelling a load.
Regression checks cover NR-16, NR-88, NR-89 and NR-90.

## Map-first transporter workspace

Given a visitor opens either audience on web or mobile
When they switch between discovery and operations
Then each guest view has a single heading and a short explanation of the demo.
The transporter fleet opens on a map. Desktop keeps the roster beside the map.
On a phone the roster opens on request. The list contains only vehicles. Map
and list lead to the same selection with driver, location source, space and
routes. Manage vehicle shows the assigned driver, their access and the GPS
device or phone. Returning from the driver restores that same vehicle. The visitor can inspect
sharing and assignment details before a change requires sign-in. A switch
to Solo Owner Operator or Self-Managed Driver opens the personal reporting map.

Given a visitor chooses either driving role
When they inspect current capacity, the planned trip, location, preferred
coverage, current trip photo or sharing
Then they see the selected example only. They can try a capacity estimate.
Dismissal and role switches discard edits. Publishing, photo capture and
permission changes require sign-in. The public map never requests device
permissions or reads private fleet records. Vehicle visibility shows the
audience for one vehicle. Connections and invitations belong to Manage partners.
Check browser requests and sign-in destinations on both clients. Revert the
preview components and their fixtures together if these checks fail. The
demo adds no service, database records or persistent grants.

Given an authorized fleet operator opens Vehicles
When there are vehicles with location reports
Then Map opens by default, with explicit List access and a return path from
management. Missing positions never generate speculative markers. A driving
owner retains their personal reporting home.

Observe browser_flow_error_count and UI overflow on the smallest layouts.
Deploy the directory scope before either client. Roll back clients before
the database inverse. Preview state is local and creates no fleet records.

## November 24 Somali interface

Given a visitor or signed-in user opens Language on web or Expo\
When they select Soomaali\
Then the app uses the Somali catalog and retains the preference after reload
or reopening the app\
And typed fields, saved records, people, place names, identifiers and messages
keep their original values.

Given a user compares capacity options or opens shipment Tracking\
Then the wording distinguishes the space available, the route a vehicle has
planned, the places it prefers to work, and the private progress of one
shipment\
And wording about who can see an exact location or shared shipment preserves
the same access limits in Somali\
And the label for a reviewed document describes the review.

Use **Booska bannaan** for available space, **Jidka la qorsheeyey** for a planned
route, **Shuraako gaar ah** for Private Network, and **La socodka rarka** for
Tracking. **Gaadiidle** identifies the provider, **Darawal** identifies the
driver, and **Qabanqaabiyaha rarka** identifies the person arranging the load.
Use phrases that distinguish a shipment needing part of a vehicle from one
needing the entire vehicle.

Web persists `so` in the existing language cookie. Expo bundles the catalog
and uses its existing saved preference. The push worker uses the same locale
for its built-in notice text. Coverage uses the shared locale list and the
web and native copy audits. Browser review checks persistent selection, form
values, and phone fit. Rollout uses the web artifact and the next installed
app build. A build with an older allowlist uses its existing fallback for a
saved locale it cannot load.

## Featured remaining-viewport correction — October20

Given Featured opens on desktop or a phone with the public header and navigation\
When the actual header/navigation heights differ from an old fixed subtraction\
Then the existing shell fills only the remaining viewport\
And its content remains above fixed phone navigation, without outer page overflow\
And the vehicle board can scroll internally without losing its existing controls,
cards, programme or sponsor content.

Use the same actual-height flex sizing already used by Capacity. This corrects
a measured36px desktop/46px phone overflow; it does not change the Featured
schedule, visual composition, content or permissions. Verification pending:
`tests/e2e/public-app-shell-review.spec.ts`, focused desktop/phone geometry and
owner visual approval. No release readiness is inferred from this plan.

# Low-friction interface

## December 6 page and navigation recovery

Given an unknown or unavailable web link\
When the page cannot be found\
Then the recovery view gives the ordinary sign-in/workspace entry and Support\
And it does not identify a private record or assume the viewer's account role.

Given a page-render failure\
When the visitor requests another attempt\
Then the existing route is refreshed and its error boundary is reset\
And the view does not expose exception messages or repeat a mutation.

Given a signed-in person opens More on phone web\
Then keyboard focus enters and remains in the modal navigation\
And Escape closes only that menu and returns to its trigger\
And selecting a destination closes the menu without stealing the new page's focus.

Given browser storage is restricted\
When a vehicle task opens\
Then workspace Back remains available through its existing canonical return\
And storing navigation context cannot crash the page.

Recovery copy, navigation labels and accessible menu names follow the selected
English, Amharic, Afaan Oromo or Somali language. Long translated labels fit a
320px viewport. Locale changes retain form values and record identities.

Verification uses the focused recovery/navigation tests and local Chrome
desktop/320px replay. The controlled page-error probe is temporary development
code and is removed after the test. See `.local/screen-recheck-3` for the actual
route, language and role coverage. Native OS behavior has separate evidence.

## October26 provider Home work-first correction — locally qualified

The implemented work-first entry/order supersedes the earlier Market-first
review; current local qualification is recorded below.

Given an active provider or employed Driver has current workspace access\
When they open ordinary Home, public `/` without market query intent, or complete
ordinary sign-in with no onboarding/invitation taking precedence\
Then the existing work Home opens My capacity when driving, otherwise Manage
vehicles when authorized, otherwise Analyze the Market\
And Home tabs are My capacity when driving, Manage vehicles when authorized,
then Analyze the Market, with no duplicate standalone public Capacity menu.

Given a public entry has explicit search/filter/provider/vehicle intent\
When the authorized provider follows it\
Then the existing Market route preserves every public query value, including
duplicates, apart from private-view values and retired `loadType`\
And existing filtering and duplicate-input denial remain authoritative\
And owned highlighting decorates matching public results only; private, Draft,
Full or Off Duty supply is never inserted into public results.

Given the provider is at a Home tab root\
When Home is normally pressed\
Then that selected view, URL filters and work state remain intact\
And modified/new-tab clicks retain ordinary browser behavior\
And Home from a deeper record or other task, the brand link and legacy `/app`
entry open the default work Home rather than trapping the user on the record.

Given the provider Home is displayed on a phone\
When it contains two or three permitted tabs\
Then the controls share the available row evenly, remain centered and at least
44px high, and wrap translated labels without truncation or horizontal overflow\
And desktop keeps a conventional tab row aligned with the page content.

Given Manage vehicles is the default work view on a narrow phone\
When a vehicle row has long translated location or action text\
Then its location occupies its own full-width row and View vehicle follows in
its own touch-sized row, with no fixed text-width reservation or overlap\
And wider-screen vehicle rows retain their existing layout.

Visitors, brokers/shippers, platform roles, limited provider access and existing
invitation/onboarding precedence retain their current behavior. Focused tests:
`tests/capacity-filter-ssr.test.mjs`, `tests/web-workspace-navigation.test.mjs`,
`tests/provider-owner-presentation.test.mjs` and actual Home browser cases.
Current-source Chrome desktop1280 and phone320/390 qualify fleet-only two-tab
and driving-owner three-tab entry, ordinary sign-in, Home continuity/work return,
and en/am/om fit. The corrected Fleet row passes actual translated-action waits,
separate location/action geometry and touch-height checks. Expo qualifies the
same driving-owner default, three-tab layout and return tasks. Current R3 root/
native gates, strict translations, Android JavaScript export and the compiled web
build pass for the same1,856 source inputs;
[traceability](../TRACEABILITY.md#current-audit-evidence) owns exact counts,
receipts and the bounded freshness/profile qualification.
The final compiled driver's ordinary sign-in replay passes identity200, work
Home/three tabs and normal logout303/private401, with no recurring runtime error.
Earlier unclassified Error, Connection closed and Suspense fallback receipts
remain preserved. The bounded broker walkthrough also passes representative
result/detail/Back/reopen tasks without business writes; it is not the complete
filter matrix. Earlier physical/Market-first reviews are historical; later
physical/workspace-admin, final standalone APK/signing, exact-source CI and
hosted rollout remain unqualified. A local debug-signed Android candidate now
exists; static archive/signature/16KB and installed acceptance remain pending.

## October26 overlapping markers and shell copyright — local work pending

Given multiple available vehicles occupy the same displayed map position\
When the user activates their small overlap group\
Then the vehicles separate into individually selectable markers within the map\
And the map does not replace them with a narrow text-heavy selection popup\
And stable display offsets and short connector lines preserve the genuine
reported coordinates, privacy areas, capacity status and source badges\
And selecting a vehicle opens its usual details; dismiss, Back, map movement
and a changed/denied dataset clear obsolete spread markers without a stale
camera callback or accidental second selection\
And large clusters keep bounded zoom/expansion rather than creating an
unbounded fan of markers or moving saved locations.

Given a visitor opens About or uses the web shell at desktop width\
When the company information is shown\
Then a compact normal-flow footer identifies the current year and MarketVision
Technology, linking the company name to https://marketvisiontech.com\
And existing relevant office details retain Jigjiga, Somali Region, Ethiopia\
And the shell reserves its space rather than covering maps, actions, required
tile attribution, dialogs or fixed phone navigation\
And full-height map pages still fit their viewport without an extra outer
scrollbar, duplicate footer or cramped interactive controls\
And on compact web and in the mobile app, About is where visitors find the
copyright, company link and location\
And compact task screens use the reclaimed space for their content and navigation.

## October25 launch clarity and native structure — in progress

Given a visitor or member opens a task, empty list or saved record\
When the layout already shows the purpose and available actions\
Then the interface uses concise headings, record/status facts and obvious actions
instead of paragraphs explaining its data model or how to operate the screen\
And an empty Network uses “No connections” with Find accounts rather than
describing connection/vehicle-sharing rules\
And short success status, permission/error recovery, explicit sharing consent and
destructive-action consequences remain understandable at the relevant action\
And the same principle applies to public, provider, business team, Support,
platform staff and Admin interfaces in English, Amharic and Afaan Oromo.

Given a user compares phone web and installed Android\
When related work appears in cards or sections\
Then native surfaces have readable flat boundaries, clear heading hierarchy and
deliberate spacing on a contrasting canvas\
And inner rows do not add repeated nested card frames or competing decorations\
And touch targets, focus, long translations and saved/edit/cancel states remain
usable without shrinking text or removing capabilities.

This owner direction supersedes a purely light-border presentation preference;
it does not permit removing privacy, consent, truthful data-age or error facts.

## October20 vehicle-dialog height — locally verified and owner approved

Given a normal vehicle detail includes its availability-confirmation notice\
When the map canvas is shorter than the available phone screen\
Then the centred dialog may use the available viewport height around the same
map centre, rather than an artificial map-height cap\
And the ordinary profile fits without scrolling when the screen has room\
And all dialog edges remain inside the viewport, including after resizing\
And unusually long content still scrolls within the bounded dialog without
shrinking text, touch targets, or omitting notices and reviewed documents.

Verification must include the real public-profile flow and a controlled
confirmation-notice layout case in desktop/phone Chrome. The existing long-name
case must still scroll. Focused visual approval precedes full release checks.
All six affected cases pass in Chromium and in actual Google Chrome, including
bounded320×640,390×844,412×839 and short-desktop resizing. Source/spec/type
checks pass. Captures are under
`.local/browser-repair-20261020/vehicle-dialog-height/chrome-results/`.
The owner explicitly approved the phone/desktop repair and continuation of the
release; the full same-source gates and rollout remain pending.

The shared `map-feedback.spec.ts` workflow uses the same viewport boundary for
the dialog while retaining canvas containment for inline feedback. Its full
location-denial, outage, retry and selection-recovery flow passes on desktop and
phone. The combined modal, public/private shell, drawer and map-interaction
matrix passes18/18 in Chromium and18/18 in actual Google Chrome, with zero skips
or retries. Evidence: `artifacts/map-feedback-contract-20261020/validation/summary.json`.
This corrects the old test boundary; no interface or application code changed.

## October18 provider account identity hierarchy — planned

Provider signup starts with the chosen public Account name and unique handle,
then private manager identity and account contact details. A saved provider
profile and search card lead with Account name, put `@handle` directly beneath
it, and show only the approved public manager first name as secondary context.
All provider owners remain Transport Providers; names and icons do not imply a
company category, fleet size or verification. The record remains read-first
with explicit Edit, Save and Cancel. Customer business Team/Account and employed
driver authority are unchanged. FEAT-PRV-001 defines public-data constraints.

## October18 business discovery and document tasks — planned

Network keeps two local views, Shared with and Find businesses, rather than
adding another primary navigation item. Authorized providers can search a
bounded business directory; cards show the saved business name, handle,
explicit manager first name, city and the three document-review states. No
email, private proof path or underlying verification identifier is displayed.

Given a business member opens Account, then Business details shows document
review states read-only. Only its owner can deliberately open Documents,
choose an available category, submit a private file and read request history.
Cancel sends no submission; a committed submission whose refresh fails retries
the read rather than uploading again. Team members receive no request/file
metadata. Administrator review labels name the business and document category
in normal language while preserving existing Trust actions. FEAT-ENT-001 and
FEAT-VER-001 own the authority and proof-file contracts.

Focused client validation, owner/team and transport-provider UI checks precede
actual desktop/phone/Expo Chrome review; backend installation and release
remain separate gates. Rollback restores these task views without deleting
businesses, memberships or review history.

## October15 owner-rejected cleanup — task structure and read-first records

The owner rejected the first replacement screenshots. Wrapping the old page in
accordions did not organize work: duplicate actions/headings, empty history
sections and immediately editable records remained. The following supersedes
that presentation, without removing capabilities or changing authority.

### Scenario: a workspace has predictable task hierarchy

Given an authorized provider opens Fleet on web, phone web or Expo\
Then vehicle selection leads to that vehicle’s driver, location source and capacity
And multi-vehicle managers can also reach unassigned drivers and devices
And individual operators have secondary access to drivers and devices\
And one contextual Add action appears in the relevant view, not twice\
And rows show saved identity, assignment and state before editing\
And empty retired history does not occupy a section\
And a driving provider or employee still enters their current truck's map Home.

### Scenario: viewing is distinct from changing

Given a member opens a truck, driver, device, account or Tracking record\
Then saved facts appear before forms, with deliberate named actions\
When they choose Edit, Change assignment or another existing command\
Then only that task's fields open with Save and Cancel\
And Cancel or dismiss sends no mutation and restores the saved view\
And existing revisions, pending drafts, conflict detection, permissions, document
scope, command safeguards and publication constraints remain authoritative.

### Scenario: operations use the same hierarchy

Given an administrator or authorized staff member opens a queue or record\
Then the request/record summary and primary next action are easy to identify\
And Team membership, queue assignment and Tracking correction are deliberate
focused tasks rather than a page of open forms\
And Support and Brokerage remain distinct current services with existing
permissions, history, assignment and read acknowledgements preserved.

### Scenario: administration follows the account rather than database tables

Given an administrator finds a user in the account directory\
When they open that account\
Then one organized account overview explains identity, provider/business context,
related trucks/drivers, documents and related work where currently authorized\
And saved summaries link to contextual management without requiring the
administrator to reconstruct table relationships\
And independent staff permissions still determine each visible section/action\
And truck, driver and device inventories remain only as useful operational views\
And no identities, ownership, memberships or records are merged as a UI shortcut\
And every related list is bounded with explicit empty/unavailable states and a
purposeful route to the full authorized list when necessary.

Design basis: [Shopify customer profiles](https://help.shopify.com/en/manual/customers/manage-customers)
group a person's identity and related work; [Microsoft list/details](https://learn.microsoft.com/en-us/windows/apps/design/controls/list-details)
separates finding an entity from working with its details. Apply the account and
fleet concepts of Loadgistic; do not copy unrelated commerce or desktop features.

### Scenario: refreshing does not repeatedly replace a usable workspace

Given the same signed-in member returns to a previously loaded workspace query\
When a read refresh is in progress\
Then saved content and navigation stay visible with local progress feedback\
And a new query or identity never inherits another query's content\
And obsolete requests cannot overwrite a newer response\
And expired/revoked authority continues to deny private access.

### Scenario: owner can test connected roles without guessing

Given the changed local preview is ready\
Then an owner-only test guide names the verified demo login addresses, their
actual roles and related trucks/drivers/Tracking/chats\
And it gives a short back-and-forth test sequence and local inbox instructions\
And it distinguishes local preview, hosted site and installed Android versions\
And passwords, OTPs, sessions, private keys and customer records are excluded.

Design basis: [Carbon edit patterns](https://v10.carbondesignsystem.com/community/patterns/edit-pattern/),
[related-content tabs](https://carbondesignsystem.com/components/tabs/usage/) and
[loading guidance](https://carbondesignsystem.com/patterns/loading-pattern/).
These inform task grouping and view/edit separation; they do not substitute for
actual workflow checks or owner visual approval. No new design-system dependency.

Tests: focused read/edit/cancel/navigation/render regressions and actual local
web/Expo interactions, including 390px and desktop. Pending implementation and
owner review; earlier focused evidence proves earlier logic, not this new layout.
Full quality/build/CI gates follow explicit approval, and hosted operations remain
separately bounded. See the active checklist in `docs/PROGRESS.md`.

## October15 role dashboards — accepted cleanup, implementation in progress

Owner approved the recorded dashboard audit and GPS fleet integration
(FEAT-GPS-001). This is not visual approval of the replacement screens.

Given an administrator opens Support\
Then the default view is Transport Provider conversations with bounded refresh\
And Team creation/permissions are a separate tab/section without polling that
discards unsaved edits\
And admin phone navigation makes both Support and transport requests easy to find.

Given staff use the dashboard on phone or desktop\
Then a visible account/sign-out control is reachable\
And opening/returning from a conversation preserves validated queue/page context\
And every independently assigned responsibility remains separately authorized.

Given a provider opens Fleet\
Then compact Trucks/Drivers summaries show actual assignment, Draft/Live and
capacity as distinct facts\
And existing editing, publication, retirement, documents and device controls open
for the selected entity rather than expanding every entity at once\
And a driving owner's Home remains their current truck map\
And an employed driver retains map Home even without capacity-edit permission.

Given a member opens Account\
Then personal documents show only that member's correct historical subject\
And other employees remain under their Fleet entity and provider/company papers
appear once under the appropriate profile\
And Support is directly discoverable without opening notification history\
And sharing controls link to their existing named contacts.

Owner's newest clarification: general Guest support and its old conversations
need no dashboard entry or compatibility UI. Remove that third-service appearance;
no new guest intake is permitted. This does not require deletion of unrelated
provider Support or Brokerage records. Any actual database erasure is separately
bounded/rehearsed; no old history is needed to justify keeping confusing controls.

Focused permission/navigation/render checks and actual local screenshots precede
explicit owner visual review and full release gates. No unrelated redesign,
permission expansion, driver-page duplication or feature removal is authorized.

### October 13 transporter-search controls — active local refinement

Given a Capacity visitor opens Transporter search\
When typing, clearing or waiting for matches\
Then the input has an obvious touch-sized clear control, short-input guidance and existing horizontal loading feedback\
And results appear without a required submit click after meaningful input settles\
And the latest-query request bounds in FEAT-MKT-001 preserve map interaction and prevent outdated result actions\
And the same controls and meaning exist across web, phone web and mobile in English, Amharic and Afaan Oromo.

## October 13 presentation cleanup — local review pending

Scope: presentation and plain-language copy across public web, phone web,
native member screens and web administration. Preserve existing features,
navigation, authorization, forms, map behavior and saved data. Related contracts:
FEAT-MKT-001, FEAT-FTR-001, FEAT-PRV-001, FEAT-ADM-001, FEAT-SUP-001 and FEAT-PLY-001.

### Scenario: About explains the benefit for each audience

Given a visitor opens About on web or mobile\
When they choose brokers/shipping teams, individual transporters or transport companies\
Then concise audience-specific information explains the practical benefit\
And independent drivers’ preferred routes explain where they work, while their planned-trip space is visible to the businesses they choose\
And a clear action leads to an existing capacity or transporter entry point\
And the global language control remains available without another language selector on About\
And privacy, terms and deletion remain reachable without developer or reviewer setup links dominating the page\
And the existing normal-authentication reviewer entry remains reachable from transporter sign-in.

### Scenario: transport details use a deliberate hierarchy

Given a visitor opens Featured, a transporter profile or selected truck details\
When the content renders at phone or desktop width\
Then identity, truck artwork, configuration, current state and useful actions have distinct readable groups\
And long names and translated labels wrap without cramped parallel columns or horizontal overflow\
And existing profile, map, sponsor, contact, document and signal-detail actions remain usable\
And no change is made to automatic Featured selection, map camera restoration or privacy rules.

### Scenario: staff cleanup preserves operational control

Given an authorized administrator or assigned team member opens a web workspace\
When records, queues and management forms render\
Then related facts and actions are grouped with concise human-readable labels\
And unnecessary repeated explanations and prominent raw identifiers are reduced\
And exact record references remain available where needed for investigation or safe confirmation\
And every existing action, permission, assignment, validation and destructive-action safeguard remains intact\
And staff accounts remain excluded from mobile.

### Scenario: customer presentation never exposes working notes

Given an ordinary user views product screens or Play screenshots\
When copy, links, status labels and error feedback render\
Then they describe the user's task without test names, schema names, internal identifiers or release instructions\
And failure feedback still explains the practical next action without hiding permission or data-integrity failures\
And store screenshots are recaptured from the real verified interface rather than altered to invent app behavior.

Ordered implementation: inspect actual screens and copy; implement root-owned
About/copy and isolated delegated admin/card changes; run focused navigation,
permission and responsive checks; capture desktop/phone/native browser states;
request owner visual approval. Full release gates and hosted SQL/signing remain
separate subsequent gates. The earlier multi-filter review was rejected and does
not authorize promotion. Evidence will be recorded after focused checks pass.
Local evidence now recorded in PROGRESS/TRACEABILITY: all audience choices and
policy/reviewer links pass desktop/phone checks in five languages; staff commands
and navigation pass at1440/390/320, including translated actions; public/native
cards retain actual contact/profile/map/document behavior and recover after failed
Featured refreshes. The actual320px Brokerage overflow is repaired. Independent
review confirms unchanged form/control and authorization contracts. Full gates,
owner visual approval and new binaries remain pending. The null-number public
profile failure is corrected under FEAT-PRV-001 with explicit validation/state
regressions, not by hiding the failing record.

### Scenario: map workspaces reserve navigation space

Given a visitor opens Open capacity or an unlocked Private capacity map\
When the viewport is resized across phone, tablet, desktop, or wide desktop sizes\
Then the map and search panel remain beside the desktop navigation rail, never over it\
And the map uses the remaining height below the header and tablet navigation\
And phone navigation stays below the map without clipping its controls\
And opening and closing Filters leaves the navigation and workspace geometry intact\
And the unlocked Private capacity session bar and Log out remain above its map\
And both maps retain at least 300 CSS pixels of height at 320 by 640\
And the document has no horizontal overflow or forced vertical scrolling.

Implementation plan: derive desktop content spacing from the same rail inset and
width as navigation; let the map shell consume actual remaining flex height rather
than subtracting a fixed header estimate. Verify bounding boxes, navigation clicks,
and filter dialog dismissal in `tests/e2e/public-map-shell-layout.spec.ts`.
No data, authorization, or deployment contracts change.
Focused verification includes real local email-code entry for Private capacity,
revocation of the synthetic access grant afterward, and Open/Private map and
Filters screenshots at 320, 390, 1024, and 1920 CSS pixels. Release-wide visual
audits remain a separate gate; these checks do not authorize deployment.

### Scenario: loading stays local to the pending task

Given a route, map module, conversation, search, or save is pending\
When loading feedback appears\
Then a shared neutral, geometry-matched skeleton or compact progress indicator
occupies only that task's space\
And authenticated navigation remains available during nested route loading\
And existing map results remain visible while additional results load\
And no fake percentage, full-screen blocking overlay, or large loading headline appears\
And skeleton decoration is hidden from assistive technology with one concise status\
And fresh navigation reserves the pending surface's height, including a map-shaped
placeholder on map routes, without guessing a signed-out header while authentication resolves\
And desktop loading, empty and failure states keep the company footer at the bottom
of the workspace, while compact task screens use the full room above navigation\
And map read failure, retry and an empty response preserve the mounted map,
reachable controls and its reserved height; a successful retry replaces only the results\
And reduced-motion preference disables decorative animation\
And a pending native POST form preserves its submitted button command and prevents
duplicate submissions while announcing progress.

Implementation plan: shared lightweight skeleton/status components, nested route
fallbacks for provider/admin/support and public workflows, map-module and chat
fallbacks, and a document-level native-form pending enhancement. Retain existing
fetch-driven form state and errors. Verify phone/desktop layout, reduced motion,
delayed navigation, and actual form payloads before claiming completion.

### Scenario: public value is usable immediately

Given a capacity seeker opens Loadgistic\
When the homepage renders\
Then real public capacity is the dominant useful content on the default Market route\
And one concise workspace welcome leads directly into the Truck Market while persistent navigation opens Daily Featured Trucks on `/featured`\
And detailed explanatory storytelling is linked through About rather than repeated between homepage tools\
And the homepage itself contains an always-accessible truck search, dismissible filters, location controls, and the interactive Truck Map rather than separate listing pages\
And no ranked Truck List competes with geographic discovery\
And location permission is requested as soon as the Board becomes interactive so nearby supply can be shown without another setup step\
And pointed pins with visible vehicle artwork, a complete cobalt Empty ring, or a complete amber Partial ring let visitors scan vehicle type and status before opening details without interpreting a percentage meter\
And the map key stays visible while contextual map summaries appear only on hover or focus above the related marker\
And Open capacity, Private capacity, Track, Featured, About, and transporter account access are easy to find while a new identity continues to provider setup only after proof\
And no account prompt blocks browsing, filtering, map view, transporter details, or contact methods the transporter made public.

### Scenario: public visual system stays light

Given a visitor moves between public pages\
When layout and color are rendered\
Then the base uses warm white or off-white surfaces, deliberate spacing, and clearly defined flat card/section boundaries\
And public workspace titles use a compact application scale that leaves the primary tool visible rather than an oversized editorial scale\
And the shared brand palette uses deep navy `#0B1D3A`, cobalt `#155EEF`, and restrained amber `#F2B01E` over white or `#F3F5F7` surfaces; purple identifies GPS location sources, and green is not used for UI branding or capacity status\
And saturated Loadgistic colors are reserved for clear actions, current state, small trust accents, and navigation focus\
And large dark or heavily colored bands do not compete with the main page task.

### Scenario: supplied Loadgistic identity is used consistently

Given the approved Loadgistic brand reference supplies the icon, wordmark, and palette\
When public navigation, provider microsites, install metadata, or compact application surfaces render\
Then the cleaned approved icon and wordmark replace improvised marks\
And icon-only contexts use the approved icon while wider navigation may use the complete wordmark\
And the desktop wordmark aligns with the public navigation rail while the phone icon aligns with the compact app-content gutter\
And favicon, app icon, and maskable variants preserve safe padding and remain legible at their intended sizes\
And generated or extracted raster assets are stored in the project with no reference-sheet background, palette labels, or watermark.

### Scenario: actions are recognizable before their words are read

Given any supported visitor or member screen\
When navigation or a command renders\
Then it uses a familiar icon with a short visible label\
And destructive or unfamiliar icon-only controls retain an accessible name and title\
And the same command uses the same icon and label across pages.

### Scenario: public copy speaks to the market

Given a visitor opens the homepage, About, provider Directory, provider page, Track, account access, or provider setup\
When headings, supporting copy, labels, and calls to action render\
Then they describe a clear customer or transport-provider benefit in professional freight language\
And Capacity Sharing and Shipment Tracking are presented as the platform's two primary jobs\
And the core narrative connects Ethiopian producers and growing businesses with usable truck capacity while presenting independent providers as credible commercial operators\
And it explains that transporters may publish capacity to the public Market or share it privately with trusted contacts\
And capacity seekers can find local, regional, or long-distance transport for full trucks or smaller Partial loads before using private Tracking after a direct agreement\
And headings are benefit-led, supporting text is concrete, and actions begin with clear verbs\
And they avoid brainstorming phrases, childish slogans, implementation terms, internal data-model names, seed or test language, and awkward negative product rules\
And public fixture profiles read as credible provider businesses rather than describing themselves as demos\
And required privacy, responsibility, verification, and due-diligence statements remain direct and easy to find.

### Scenario: operational copy respects experienced users

Given a provider, Driver, support agent, or administrator opens an authenticated workspace\
When titles, instructions, status messages, empty states, and actions render\
Then the language names the task and business consequence directly\
And it does not narrate implementation choices, repeat obvious interface behavior, or explain the product as if it were an unfinished prototype\
And specialist operational terms appear only where the role needs them\
And necessary permission, privacy, payment, verification, and irreversible-action guidance remains concise and adjacent to the relevant control.

### Scenario: each page exposes one obvious task hierarchy

Given a visitor or provider opens a feed, map, editor, composer, or detail\
When the page renders\
Then the title and primary action are visually clear\
And map-first Open and Private capacity workspaces use selected navigation and accessible page names rather than repeating visible titles above Map controls\
And one stable command area keeps search, filters, and location refresh available over the Map\
And related choices follow the order needed\
And supporting prose remains only when it explains a material rule, privacy boundary, or consequence.

### Scenario: capacity editor collapses into a useful summary

Given a provider successfully saves capacity\
When the save completes\
Then the editor collapses after a visible success message\
And one summary shows how the truck appears publicly together with the same current Empty Service area or Empty-or-Partial Capacity route map and the provider's one Preferred service area or Preferred route\
And the privacy-obscured truck-area marker remains obvious above overlapping area polygons and routes\
And each summary section has a focused Edit action that opens only that section\
And regular Capacity route controls live inside that same capacity console rather than in a second planning block\
And each edit opens only the selected signal's inputs over the still-mounted map, with no Edit all action\
And Capacity, Coverage, Sharing, Loads, Preferred route, and Location have distinct controls; the status dialog does not also contain visibility or load-preference inputs\
And the selected truck, focused Edit actions, visible map key, and combined location controls occupy distinct top-left, top-right, bottom-left, and bottom-right map zones\
And location refresh remains a direct action while the radius shortcut opens the focused Location modal.

### Scenario: Tracking uses one ordered status control

Given a provider or assigned Driver opens an active Tracking session\
When status controls render\
Then Going to pickup, Loading, En route, Unloading, Complete, and Problem are visible together in that order\
And only currently valid actions can be selected\
And one optional photo field appears only after Loading, Unloading, or Problem is selected\
And provider navigation calls the workspace Tracking rather than Customer shipments.

### Scenario: discovery controls do not crowd results

Given a visitor opens the homepage Truck Market\
When discovery controls render\
Then the feed remains dominant\
And one compact search bar blends into the map while advanced choices open from a Filters button in one dismissible modal\
And transporter and truck suggestions appear directly below that search after meaningful input and remain operable by keyboard or touch\
And applying a filter closes the sheet and shows compact active values\
And the single shared Map remains prominent without creating a second ranked result surface\
And every ordered city in each regular Capacity route is always visible on each result card rather than hidden behind a disclosure.

### Scenario: the capacity filter is visually scannable and bounded

Given a visitor opens Filters on a desktop or supported phone\
When route, capacity, truck, and nearby choices render\
Then each section starts with a familiar icon and a short task label\
And Empty, Partial, Service area, and Capacity route are presented as clear categorical choices rather than dense explanatory text\
And the truck-configuration control shows the selected vehicle artwork and keeps its complete illustrated option set collapsed until requested\
And opening that chooser provides keyboard-operable checkbox choices with each matching configuration image and name\
And choices within each supported group match any selected value while other groups remain combined requirements\
And the filter does not discard a valid alternative when both Empty and Partial are selected\
And the modal remains within the available viewport, keeps Apply and Clear reachable, and avoids clipped labels or horizontal document overflow at desktop, phone, and 200% reflow widths.

### Scenario: map signal explanations feel connected to their geometry

Given a visitor has selected one truck on the Capacity Map\
When an approximate-location circle, Service area polygon, current Capacity route, or regular Capacity route is hovered or focused\
Then its summary uses a compact branded treatment rather than a generic map tooltip\
And a light high-contrast surface, restrained neutral border, signal-color accent, title, primary fact, and short operational meaning remain easy to scan without a thick dark frame\
And hover or focus is temporary while click or keyboard activation pins the explanation until dismissal\
And clicking one shape pins only its own explanation while selecting another replaces it\
And overlapping routes use subtle opposite offsets and hollow area/location interiors so every outline or line remains individually reachable\
And the compact selected-truck identity dock stays inside the fixed map canvas at desktop and phone widths without creating a side rail, below-map page extension, nested scroll region, or blocked map controls.

### Scenario: primary public workspaces fill the available phone viewport

Given the Truck Market or Daily Featured Trucks route is rendered at a supported phone width\
When its application workspace appears\
Then the route uses the viewport remaining between its app bars rather than extending the page vertically\
And the Market map or featured board receives the dominant remaining height with equal left and right gutters\
And the map, programme, Sponsored panel, and featured board do not shift left, reserve unexplained right-side space, or cause horizontal page scrolling\
And Market controls float compactly over the map without requiring document scrolling\
And the seven-day programme and detailed featured schedule remain available through compact disclosures that start closed while Sponsored transporters keep a permanent compact region above the board\
And List mode, expanded disclosures, or an unusually large featured roster scroll only inside their bounded workspace rather than moving the application shell.

### Scenario: Drivers reach supply without leaving the workspace

Given an authenticated Driver uses the dashboard\
When workspace navigation renders\
Then the authenticated workspace does not render a duplicate Truck Market or Daily Featured Trucks surface\
And Truck Market and Daily Featured Trucks open their canonical public routes without signing the Driver out\
And retired authenticated capacity-market routes redirect safely to the canonical public Truck Market.

### Scenario: provider mobile navigation behaves like an application

Given an authenticated Driver or fleet transporter opens a supported narrow viewport\
When workspace navigation renders\
Then one fixed bottom bar exposes no more than five direct destinations without a hamburger menu\
And a Driver sees Home, Tracking, Support, Account, and More\
And a fleet transporter sees Home, Fleet, Tracking, Account, and More\
And the active destination is clear by label, icon, shape, and contrast rather than color alone\
And Account groups private details, security, provider information and documents\
And More presents role-authorized profile, verification, support, public-market, featured-programme, and sign-out destinations without duplicating Account content\
And Exit dashboard remains directly available without signing the member out\
And page content reserves safe-area space so the bar never covers the final action.

### Scenario: public mobile navigation behaves like an application

Given an anonymous visitor opens any supported public workspace on a narrow viewport\
When the public shell renders\
Then the desktop website header and multi-column footer are replaced by a compact branded app bar and one fixed bottom navigation bar\
And the bar exposes Open capacity, Private capacity, Track, Featured, and About in that order as direct labeled destinations without a hamburger menu\
And a Log in action remains directly visible in the app bar while an authenticated member sees Dashboard in its place\
And no separate Login-versus-Join choice consumes a primary navigation destination\
And Assisted matching is opened from the persistent Ask Loadgistic launcher rather than consuming a primary navigation destination\
And the active destination is clear by icon, label, shape, and contrast rather than color alone\
And each destination opens its own route-level workspace while legacy public anchors return to their equivalent current route\
And all public content reserves top and safe-area bottom space so neither app bar covers a control, map attribution, result, or final action.

### Scenario: desktop public navigation exposes the complete public application

Given a visitor opens a public route on a supported wide viewport\
When the floating workspace rail renders\
Then Open capacity, Private capacity, Track, and Featured remain the prominent discovery destinations in that order\
And a quieter Account group exposes Log in or Dashboard according to session state\
And a quieter Loadgistic group exposes About, Privacy, and Terms\
And Assisted matching is opened from the persistent Ask Loadgistic launcher rather than the rail\
And the active route is identified with `aria-current="page"`\
And the rail remains usable within the viewport without hiding content or forcing the phone navigation to exceed five destinations.

### Scenario: mobile shells preserve role and feature boundaries

Given a visitor, Driver, company Driver, fleet transporter, administrator, or support agent uses Loadgistic on a phone\
When they move through their permitted routes\
Then each role keeps one consistent app-like top and bottom shell\
And every existing authorized workflow remains reachable without exposing a destination or action outside that role\
And switching between public discovery and a transporter workspace preserves the authenticated session\
And no mobile page introduces a second fixed footer, hamburger drawer, nested page scrollbar, or horizontally clipped primary control.

### Scenario: Driver Home is a focused capacity workspace

Given a Driver has active Tracking and a published capacity summary\
When Driver Home renders on a phone\
Then the page presents Capacity management as its only operating workspace\
And Capacity management remains the workspace's accessible name without a redundant visible page title or explanatory notice\
And the published-capacity map fills the primary remaining workspace\
And one compact selected-truck control stays at top-left while one aligned icon-and-label Edit rail stays at top-right\
And the complete map key stays visible at bottom-left while one combined approximate-location, radius, and refresh dock stays at bottom-right\
And these floating zones do not overlap one another, required attribution, or essential capacity geometry\
And automatic location refresh is silent while manual refresh feedback appears transiently beside the location dock\
And focused editing opens in a viewport-bounded native modal whose Save, Cancel, Close, or Escape action returns to the map summary with focus restored\
And failed saves stay in that modal with the entered values and a readable error while successful saves refresh the server-owned map without page navigation\
And no Tracking list, Tracking action panel, or Start Tracking prompt is embedded in Home\
And the fixed Tracking navigation destination remains directly available.

### Scenario: Capacity map actions remain keyboard reachable while loading

Given the Driver's Capacity action rail overflows its available height\
And its actions are disabled during initial hydration or an update\
When the user reaches the labeled action rail with the keyboard\
Then the rail itself receives visible focus and supports keyboard scrolling\
And disabled actions remain disabled until their existing readiness conditions pass\
And ordinary Capacity and fleet-managed duty/location rails use the same focus treatment\
And touch targets, map geometry, labels and editing permissions remain unchanged.

Verification: the server-rendered disabled-action state and the hydrated
role/route audits in `tests/e2e/accessibility.spec.ts`; actual Chrome phone and
desktop focus/scroll review. Qualification is recorded in current progress.

### Scenario: authenticated phone pages keep their task above the fold

Given an authenticated member opens Capacity management, Account, More, Support, Fleet, or Tracking on a supported phone\
When the page renders\
Then an accessible page or workspace name identifies the destination without requiring a repeated visible heading that consumes the primary workspace\
And secondary descriptions and notices appear only when they communicate a permission, privacy, payment, verification, or irreversible consequence\
And cards, controls, and map workspaces begin within the initial viewport without unnecessary blank space or oversized title decoration.

### Scenario: administrator navigation uses a standard task hierarchy

Given an administrator enters the authenticated application on desktop or phone\
When primary navigation and the administrator overview render\
Then Overview is the single landing destination\
And Records opens searchable Users, clients, trucks, Drivers, Tracking, Capacity and routes\
And Review Center, private Capacity, Featured and sponsors, Support, and role-authorized More destinations use distinct task names\
And no generic Home and vague Operations pair compete for the same administrative purpose.

### Scenario: public supporting pages use the same application shell

Given a visitor opens About, Track, account access, provider setup, Privacy, Terms, or an unlocked Tracking view\
When the page renders at desktop, phone, narrow reflow, or browser zoom\
Then it uses the same centered white-space workspace, compact public application bars, type scale, colors, borders, and bounded content width as the primary public routes\
And headings, badges, controls, contact values, profile handles, dates, and status text wrap without truncating essential information\
And no section shifts sideways, hides behind fixed navigation, or introduces horizontal document scrolling.

### Scenario: task headings preserve the working viewport

Given a public, provider, support, or administrative task page renders on a supported desktop or phone\
When a visible page-level heading is necessary\
Then it uses the smallest established type and spacing that preserves a clear hierarchy\
And a map-first or board-first workspace uses a compact heading variant rather than a marketing-scale title\
And repeated headings, development explanations, or secondary descriptions do not displace the primary task\
And About, Privacy, and Terms may use a modest editorial scale without exceeding the shared responsive type system.

### Scenario: every visible navigation action reaches its named destination

Given a visitor, provider, Driver, support agent, or administrator uses visible navigation or preview actions\
When an action is activated\
Then it reaches the route and task named by its label without a missing page, inert control, or unrelated fallback\
And the administrator More destination opens the actual role-authorized menu on desktop and mobile\
And the Featured administration preview opens the public Featured page rather than the Truck Market\
And Account remains distinctly named inside More instead of competing with a second ambiguous More destination.

### Scenario: one transporter account-access flow stays focused across devices

Given a signed-out visitor opens transporter account access or a verified new identity continues to provider setup\
When the identity request, email-code confirmation, provider-details step, or a related feedback state renders\
Then one consistent bounded account-access surface persists within the public application shell\
And a supported wide viewport places one concise freight-context panel beside one account-task panel without duplicating the page task\
And the account-task panel contains the only page-level heading, with the email-code form first and Google presented as an equally reachable alternative\
And the interface does not ask whether the visitor is logging in or creating an account before identity proof\
And provider setup replaces the identity controls after proof rather than duplicating them\
And Back to Truck Market remains in a consistent footer associated with the task panel\
And a supported narrow viewport or 200% browser zoom collapses to one form-first column without loading or displaying decorative artwork, clipping content, or placing an action behind fixed navigation\
And every field's material instruction is programmatically associated with that field\
And provider operating-model choices, recovery, local-development disclosures, and Back controls expose visible keyboard focus and touch targets of at least 44 CSS pixels\
And control boundaries and focus indicators remain distinguishable against their actual backgrounds without relying on color alone\
And any decorative freight image is absent from the accessibility tree and never carries required account guidance.

### Scenario: mobile controls remain easy to touch

Given a supported narrow viewport\
When navigation, choices, fields, cards, and commands render\
Then primary interactive targets are at least 44 CSS pixels in both dimensions\
And fixed navigation does not cover actions\
And labels do not overlap icons or values\
And map detail cards remain compact, responsive, and fully visible without their own scrolling region\
And no horizontal page scrolling is required.

### Scenario: supported workflows remain accessible and understandable

Given a visitor or member uses Loadgistic with a keyboard, touch input, browser zoom, reduced motion, or assistive technology\
When they complete a supported public or authenticated workflow\
Then pages expose a logical heading structure, named landmarks, associated field labels, and unique accessible names for actions\
And keyboard focus follows the visual task order, remains visible, reaches every action, and returns to its trigger when a dismissible dialog closes\
And dialogs identify their title, contain focus while open, close with Escape where appropriate, and do not leave hidden controls in the tab order\
And changing results, validation failures, success states, and other material updates are announced without relying on color alone\
And text, icons, controls, status colors, map summaries, and focus indicators meet readable contrast against their actual backgrounds\
And content reflows at 200% browser zoom and narrow phone widths without clipped text, two-dimensional scrolling, or fixed navigation covering the current control\
And non-text controls retain a visible purpose or accessible name, decorative media is hidden from assistive technology, meaningful images have concise alternative text, and animation respects reduced-motion preference\
And standard automated accessibility checks produce no serious or critical violations on the release routes\
And necessary task language remains plain, consistent, and free of ambiguous labels that expose multiple different destinations under the same name.

### Scenario: provider microsites remain part of Loadgistic

Given two different provider microsites contain different business facts and images\
When either page renders\
Then both use the same Loadgistic header, white-space template, palette, type scale, card system, map language, safety notice, and footer\
And no provider-specific purple strip, arbitrary color band, or custom layout competes with the provider's information\
And custom provider content changes facts rather than the site design.

### Scenario: detail navigation is reversible

Given a visitor or member opens a provider, capacity, truck, shipment, tracking, or creation detail\
When the page renders\
Then a consistent Back control returns to safe browser history when available\
And a direct deep link falls back to the correct parent\
And returning to public discovery restores filters, appended results, view mode, and scroll position when possible.

### Scenario: essential text remains available

Given a workflow involves location privacy, public contact visibility, verification evidence, tracking access, review disputes, or agreement consequences\
When the relevant choice renders\
Then one short explanation remains adjacent\
And decorative repetition is removed\
And public truck and transporter review surfaces tell visitors to check current documents and authority themselves\
And authenticated workspaces do not carry a global marketplace due-diligence banner.

### Scenario: verification proves changed behavior rather than control presence

Given a location, selection, filtering, or persistence interaction changes\
When browser verification runs\
Then it asserts the resulting marker, cluster, coordinate state, server-visible result, or navigation state\
And a visible button alone is not accepted as proof that the interaction works\
And changed-screen review is used during iteration while the full multi-role screenshot sweep remains a release-wide regression gate.

### Scenario: release audit follows the current product rather than retired fixtures

Given the release candidate contains the account-free Truck Market and authenticated transporter operations\
When the complete desktop and phone audit runs\
Then it traverses public visitor, self-managed Driver, company Driver, fleet transporter, support, administrator, and limited-access states using current routes and realistic records\
And it exercises navigation, view changes, pagination, search, filters, maps, dialogs, forms, state changes, empty states, and reversible detail paths rather than capturing static route entry alone\
And it reports response failures, browser errors, horizontal overflow, clipped or undersized controls, keyboard or focus failures, inaccessible names or landmarks, contrast and reflow failures, unannounced changes, duplicate or ambiguous navigation labels, misplaced marketplace warnings, internal or prototype copy, inconsistent color or state meaning, and implausible public fixture data\
And retired Business, demand, Partners, Provider Market, Area Market, future-trip, Busy, and contract-work fixtures cannot make the audit appear comprehensive\
And every confirmed defect is recorded with its affected actor, viewport, route, severity, correction, and verification evidence.

## Contract ownership

- Shared UI: public header, provider shell, page headers, actions, choices, cards, filters, and map state
- Public pages: homepage, Capacity, Providers, Track, About, account access, and provider setup
- Provider pages: `/app/**` excluding `/admin/**`
- Tests: E2E and visual audit

### Scenario: a record overview does not stack unrelated jobs

Given a person opens a shipment, provider profile, business Account, document
workspace or an administrator's account record on desktop or phone\
When the record finishes loading\
Then its identity, current state and next required action are visible before
secondary history, settings and management tasks\
And related work opens in a focused task with a visible return path\
And pagination and child-record Back preserve the selected collection and filters\
And urgent shipment approval, verification requirements and incident decisions
remain beside their required actions\
And purposeful reading, one creation form and the current collection may still
scroll without appending unrelated jobs below them.

### Scenario: focused tasks preserve drafts and uncertain writes

Given a related edit or document upload has staged inputs or a saved-write
checkpoint\
When the person closes and reopens its task after a recoverable failure\
Then the same authorized draft and selected file remain available\
And an active write prevents accidental exit\
And timeout, HTTP408, malformed success and lost acknowledgement require
authorized saved-state readback before another write is allowed\
And known validation failures remain correctable without automatic resubmission\
And an exact successful document acknowledgement is not called submitted until
that record and document type appear in the authorized history\
And permission loss removes private content and actions.

Given a transporter has published a business story or cover video\
Then the public profile shows the story preview and the video poster when
each is available\
And **Read full story** opens the original text when the preview is shortened\
And the player loads only after a visitor selects its poster\
When the video closes\
Then the player unmounts, the poster can be used again, and the map and
selected provider remain in place\
And web keyboard focus returns to the poster.

Scope: shared web RecordTaskDialog, web/Expo Tracking and public profiles,
business Account and documents, subject document history, administrator account
and Tracking records, native fleet editor and privacy tasks. Existing API, SQL,
permission, visibility and one-write contracts remain unchanged. Regressions
include `record-task-dialog.test.mjs`, `directory-profile-task-order.test.mjs`,
business document/workspace runtime tests, and actual public-profile-cleanup,
business-recovery, admin-account-overview, admin-tracking-layout and
mobile-compact-tasks browser journeys. Rollback restores presentation only;
preserve saved records and recovery checkpoints. Distinguish source inventory,
actual Chrome/Expo tasks and installed Android acceptance in the review receipt.


### Scenario: loading feedback matches the surface being loaded

Given content is loading in a map or search result surface\
When the user waits for its response\
Then a restrained cobalt horizontal activity indicator communicates ongoing work\
And an accessible text label remains available without displaying a text-only loading notice\
And the indicator does not fabricate a percentage or block existing controls\
And reduced-motion preference replaces animation with a static treatment\
And a map's initial skeleton resembles its canvas, zoom controls and map key rather than crossed diagonal bands\
And route-level map loading preserves the desktop toolbar and phone overlay layout\
And existing form, records, chat and Featured skeletons retain their content-shaped layouts.

Scope: shared loading component, map/search loading feedback and map skeletons.
Focused desktop/phone delayed-response captures precede owner review; full release
gates follow approval. Rollback restores components/styles; no data changes.

### Provider dashboard facts — 2026-09-21

Given a provider opens Home after Tracking activity
When a shipment is cancelled or completed
Then it is excluded from Active Tracking; Completed Tracking counts only completion.
And Recent Tracking orders by last update so an older shipment updated today is visible.
And On-duty Trucks counts current Empty/Partial signals on active owned trucks.

Implementation: scoped migration 100 corrects only the existing dashboard projection;
its persisted authorization, tenant scope and six-row limit remain. Rollback restores
the prior function without changing shipments. Verify rollback-only status/order/
vehicle tests, denial and catalog checks, then the local browser presentation.

### Scenario: email-only login stays focused

Given a visitor opens login on desktop or phone
When email-only account access is enabled
Then one compact card contains the email field and primary code action
And code entry uses the same card with a different-email action
And no Google action, choice divider or large marketing panel competes with login
And labels, inline errors, keyboard focus, 44px targets and public navigation remain usable.

FEAT-IAM-001 preserves the real email-code identity contract. Capture request,
code and invalid-code states locally; obtain owner visual review before release.

### Scenario: workspace switching retains the selected location-source filter

Given a visitor or provider has filtered a capacity map by one or more location
sources alongside the current vehicle, load-status, document and route filters\
When an authenticated provider switches to My workspace and returns to Marketplace\
Then the saved return URL retains those applied filters, including `locationSource`\
And an eligible business capacity return retains the same presentation query\
And unknown query keys, credentials, external destinations and oversized values
remain ineligible for saved navigation.

Scope: the existing safe return-URL allowlist; no new interface, route or access
permission. Verify `tests/workspace-area-navigation.test.mjs` and the existing
web switch handler tests, plus the actual desktop/phone Chrome round trip in
`tests/e2e/workspace-consolidation.spec.ts`. Rollback restores the previous allowlist without data
changes; it would again lose location-source-filtered return positions.

### Scenario: resources and installation remain accessible at every width

- Given a visitor, a logistics team, a transporter, a driver or a member of staff,
  show the work that person can access first. Keep secondary account tasks together.
- Put About, Privacy and Terms in their own group. Keep desktop installation and
  Google Play at the end. Omit desktop installation on phones and when installed.
  Stack the groups with equal divider spacing. The desktop panel ends just below
  its last action and scrolls only when the available height is too short.
- On narrower windows retain the primary tasks and place secondary actions under
  More. Escape returns focus to More. Switching to a wide layout dismisses the
  sheet and leaves the page usable. Preserve translated names and readable controls.
