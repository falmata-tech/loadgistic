---
id: FEAT-MOB-001
title: Native transporter and visitor application
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-IAM-001, FEAT-FLT-001, FEAT-CAP-001, FEAT-MKT-001, FEAT-SHR-001, FEAT-TRK-001, FEAT-FTR-001, FEAT-SEC-001, FEAT-SUP-001, FEAT-TRQ-001]
problem: Transport providers and visitors need the existing verified web workflows on Android without exposing staff administration or privileged database access.
behavior: Guest entry offers Logistics Teams and Transporters with a visible compact introduction. Members open role-specific tasks. Customer Tracking requires a private link and code. Existing provider and verified-email visitor sessions retain the existing authorization and expiry rules.
contracts: [MobileApiV1, NativeIdentity, NativeVisitorGrant, NativeMap, MobileReleaseEvidence]
observability: [mobile_request_failed, mobile_session_expired, mobile_build_verified]
rollout: Review affected actual web, Expo and installed Android tasks under the current AGENTS.md workflow, then qualify the local APK/AAB and exact source gates. Preserve package and signing provenance; signing, testing-track upload, hosted SQL/web rollout and public publication retain their separate authority and readback requirements. Current delivery status belongs in docs/PROGRESS.md.
---

## December 27 — driver map and source

Given an authorized driver workspace with a simulated position, when
the selected fix is the published example, show a device only for a
recorded GPS or phone source. An unknown source stays an example.
A newer phone fix keeps its own attribution. Use the same current space
rule in Driver Home and the solo owner view.

Verify the capacity projection and visible marker on refresh, selection and
rotation. No location fields, storage changes or new grants are required.
Rollback restores the previous presentation and source mapping.

## December 23 — logistics service filters and published coverage

Given a visitor or a member, when they filter logistics teams by services,
requested vehicle configurations or one city or directional route, then the
phone and website send the same catalogue identifiers and match the same
authorized profiles. Back and pagination retain applied filters. Clear starts
again at the first result. An invalid or incomplete route must be corrected
before searching. A guest still sees only published examples. A basic identity
never includes private requirements, areas or lanes.

Given a phone, keep short selectors and previews sized to their content. Leave
the current page visible above a sheet, including part of the map for filters.
When the keyboard or landscape orientation shortens the screen, keep Close
and Apply within reach and scroll only the choices. Closing the city or date
picker must return to the same pending values. Check narrow phones in both
orientations, including a selected route and a trip with both date bounds.

Given an owner, when editing service details and choosing Done, then changes
remain in the profile form until Save or Publish. Cancel discards the pending
changes. Confirm writes using a fresh read of the IDs, direction, publication
state and revision. Keep drafts private and preserve them during withdrawal.
Deploy the structured directory endpoints before the clients. Roll back the
clients while keeping structured fields protected for prior app versions.
Exercise the owner and visitor directory suites and the private-profile SQL
checks alongside FEAT-CON-001.

## December 23 — vehicle browsing on phones

Given a phone has room above the results, opening the list leaves part of
the map visible. Keep the search field and Back reachable on short screens.
Selecting a cluster should leave the map usable until the user asks for
details. Keep the whole list accessible to people who cannot use the pins.

Given a person chooses a Dispatch vehicle from the list, Back restores the
list position for the same result set. A new filter starts at the top.
Vehicles without a usable location remain reachable from the fleet list.
Check the list, selection and return together on Expo and on the next
installed Android candidate. Roll back the screen and its drawer together.

## December 22 — public and member workspaces

Visitors choose Logistics Teams or Transporters. The transporter tabs are
Manage Fleet, Manage partners and Discover logistics providers. Solo Owner Operator and Self-Managed
Driver open single-vehicle reporting. Saved owner filters still select owners.
Returning members open their working home or the partner directory. The fleet
publication label is Published. Location freshness uses observation time.

## December 21 — loading within a screen

Keep the fleet tabs and search controls in place when changing between
Vehicles, Drivers and GPS or filtering a roster. Reserve the list area while
records arrive. Keep the selected logistics handle and Back action visible
while resolving its profile. Show connection actions only after the matching
record is available. Tracking, partners and personal settings can load their
own data independently. Account restoration and consent checks still gate
protected content.

## December 21 — public workspace header and service directory

This decision supersedes previous instructions to promote Featured or sponsors.
Given a signed-out visitor, when moving among Discovery, Dispatch, the
transporter workspace and the logistics directory, then one shared heading
and summary sit above two task links for the selected audience. On small
phones show the short platform summary above the task links. Keep distinct
metadata for each indexable route. Profiles, tracking, account entry and About
keep their task-specific content. Exclude programme URLs from the sitemap,
social previews and alternate language links.

Given a vehicle selected in Dispatch, when the Android user presses Back,
then close the active detail first and keep the current dispatch map and
filters. With no detail or overlay open, Back returns to the previous task.
An unfocused workspace must not intercept another screen's Back action.

Given a fresh example refresh, when browsing the logistics directory, then
brokerages, third-party logistics providers and forwarders are represented
with distinct service areas. Exercise the next cursor. Hiding example
listings must exclude them before counts, search and direct profile reads.
Re-running the refresh preserves identities and creates no duplicate records.
Roll out with FEAT-FTR-001 and FEAT-SPN-001 retirement, keeping NR-95 in force.


# Native application

## Transporter fleet entry and preview

Given a visitor opens Transporters on Android
When they select a vehicle from the map or chooser
Then the vehicle list has no second set of inventory tabs. The driver,
location source and routes belong to the selected vehicle. Back from driver
access restores the vehicle. Management actions lead to sign-in. Changing
account type resets selection. Editing, sharing and publishing require sign-in.
Given a signed-in fleet manager opens Home
When the fleet has reported locations
Then the manager can switch between map and roster, open management and
return to the selected vehicle. Signed-in workspaces never import preview
assignments or capacity. Check the map, sheet, system Back and small screens
before a release. Driver identities are projected for assignment navigation
only in the authorized vehicle detail response. A recent space estimate cannot
make an old position current. Flag dated positions at the last-reported stage,
and keep missing report times distinct from old positions.

## Install and offline recovery

“Get it on Google Play” opens the Android beta invitation form inside the
website shell. The form introduces the initial goal of up to 100 testers and
explains how selected applicants receive an invitation. The desktop install
action keeps its own destination.
The two entries have equal prominence in the desktop navigation. A visitor can
submit the Gmail address they use for Google Play without signing in. A valid
request goes to the developer inbox through application email. Invalid input,
submission limits, and email delivery failures lead back to actionable feedback.
Successful submission confirms the request. The operator approves access in Play
Console and sends the opt-in link separately.

Given a visitor selects Soomaali and uses the PWA offline\
When a navigation cannot reach the site\
Then the generic offline screen and retry action use Soomaali. Reconnection
reopens the original navigation through its ordinary sign-in boundary.
The new public asset cache version drops superseded offline text. No private
HTML or API data enters that cache. The manifest uses its standard JSON MIME
type and the worker revalidates using the static delivery headers. Verify the
published response headers as well as desktop and phone offline/reconnect.
Rollback restores the previous static assets and headers.

## Foreground Capacity freshness — November13 owner direction

Given a public or authorized private Capacity map is focused and foreground\
When a15-second refresh becomes due\
Then it reads the current authorized feed without restarting an unfinished
cursor chain, replacing filters/viewport or requiring another tap\
And background/blur cancels that cursor task and pauses further reads; return
starts one fresh task. Existing30-second page deadlines and retry behavior remain.

Given a returned current signal replaces the selected signal ID while retaining
its supplied vehicle identity\
When the map applies its latest authorized results\
Then the selected details follow the replacement's status/percentage/age and
only its current marker remains\
And a completed private feed omission or current-scope access denial clears
the removed row/selection; late old-scope data cannot restore it.

This is UI polling, not push Realtime or a new background location service.
Actual phone capture retains its separate ten-minute foreground due rule and
agreed Tracking retains its separate consent/service. Focused actual-effect
tests do not establish installed Android or end-to-end backend acceptance.

## Phone and GPS source controls — current owner contract

Given a native vehicle or Driver Home location editor opens\
When it shows saved facts and permitted actions\
Then it offers Phone and configured GPS under existing role/assignment rules;
there is no Manual source, map-point picker or latitude/longitude entry action\
And legacy Manual storage becomes an unselected current source without a current
point or a third source label. Neither opening nor radius changes select Phone/GPS.

Given the assigned driver deliberately chooses Phone\
When Save requests foreground permission and captures an obscured fix\
Then denial/blur/background preserves the old source and report; success saves
the expected source revision before sending the phone report\
And a failed report can retry without replaying a completed source change\
And a former/unassigned driver receives no capture action. Existing privacy
radii, driver-choice ownership and independent Tracking source remain intact.

Given the Phone source and shared-accuracy choices render in Expo web\
When a choice is selected, changed or disabled\
Then its accessible checked/disabled state matches the visible choice, including
the unselected Phone choice on a retained legacy record\
And changing accuracy alone cannot enable Phone sharing or change saved facts.
Explicit ARIA state supplements the native accessibility state; no API, source
revision, consent or persistence contract changes. Existing mobile request errors
remain the observable failure boundary. Rollout uses the normal application
artifact; rollback restores the previous component without data changes.

Verify native permission/movement on Android separately from the web/Expo
editor workflow. Source tests and Expo appearance do not imply Android release
acceptance or production delivery.

## One provider Home on entry — October26 work-first correction

Work-first entry/order is implemented and locally qualified in current-source
Expo; it supersedes the earlier Market-first review.

Given a confirmed Active Transport Provider or Driver has operating access\
When restoration finishes at ordinary public `/`, or ordinary sign-in returns\
Then existing Home opens My capacity if driving, otherwise Manage vehicles if
permitted, otherwise Analyze the Market\
And tabs follow that same work-first order, with Analyze the Market last\
And the native two- or three-tab row is centered and evenly fills available width,
with 44px touch targets and wrapping English/Amharic/Oromo labels.

Given a public entry has an explicit bounded search or provider/vehicle identity\
When the authorized provider opens it\
Then Market opens with that existing context and validators preserved\
And owned styling decorates matching public results only, never private, Draft,
Full or Off Duty signals.

Given account restoration is unresolved\
When initial Capacity renders\
Then neutral restoration feedback precedes the context choice without flashing
a second public map.

Given a provider is already on any Home tab with filters or an unsaved work draft\
When Home is pressed\
Then the selected tab and visited work panes remain intact\
And Home from another destination opens the default work view\
And explicit market identity changes reset only the Market pane.

Given a visitor, broker/shipper, platform role or provider without operating access\
When public Capacity chooses its entry context\
Then existing public discovery, private Capacity, invitations and onboarding
retain their authorization and precedence.

Verification: actual-handler regressions in
`apps/mobile/tests/provider-home-entry.test.mjs`, shared tab/navigation tests and
balanced-tab rendering checks pass. Current-source Expo qualifies the verified
driving owner through normal OTP, My capacity default, three-tab en/am/om320/390
geometry, selected-tab continuity, Network-to-work return, Planned/Preferred
read/open/Close and normal Account sign-out to public Capacity. Web separately
qualifies fleet-only/driving-owner entry and the final compiled normal sign-in
replay. All actors are signed out; the earlier read/open/Close review left saved
facts unchanged. Current R3 native types/lint,412 tests, strict784 translations
and Android JavaScript export pass with the same1,856 inputs as the current web
build. [Traceability](../TRACEABILITY.md#current-audit-evidence) owns exact source
pins, counts and retained harness/loading limits.
The public freshness helper correction passes50 focused tests; actual Expo
Map/Location/Vehicle am/om320/390 passes4/4. Direct profile qualification is only
Oromo320 against its own DTO without a retained map modal; earlier profile
captures are withdrawn and neighboring cases retain renderer/source evidence.
The final bounded broker walkthrough is Chrome web evidence, not a new Expo
filter-matrix qualification. Earlier physical Market-first and installed broker
Owner/Staff evidence qualifies its recorded bundle only. Workspace-admin, later
physical/native-only capability checks, static/installed qualification of the
built local debug-signed candidate, final standalone APK/signing, exact-source CI
and hosted rollout remain separate.
No service, permission or dependency change is introduced by this presentation.

## Private Capacity sign-in return path — October26 correction

Given a signed-out visitor is viewing public Capacity\
When they choose Shared with you\
Then the ordinary sign-in screen explains that an account is required\
And Android Back and the visible Back control return to public Capacity rather
than closing the application\
And entering sign-in preserves the previous public map and filter history,
without requesting private Capacity before authentication.
Switching between Sign in and Sign up remains within that auth entry; Back
returns to the originating Capacity task without cycling through auth modes.

Given a broker or shipper is already signed in with Capacity permission\
When they switch between public Capacity and Shared with you\
Then the selected view changes inside Capacity without an unnecessary sign-in
screen or repeated map-view history entries.

Verification: `apps/mobile/tests/transporter-search.test.mjs` executes the
actual Capacity handlers; installed Android must prove both Back controls and
the retained task. The original standalone failure is preserved separately
from the corrected build and its runtime evidence.

Map cluster status labels stay compact in English, Amharic and Afaan Oromo.
The short Partial label must fit inside its circle alongside the count; longer
availability descriptions belong to vehicle details. Shared catalogs keep web
and native wording aligned. `apps/mobile/tests/language.test.mjs` guards the
compact labels; actual phone web/Expo/Android review establishes visible fit.

## Business invitation entry — October 25 repair in progress

The installed 1.2.0/code10 candidate rejects the canonical business invitation
destination as an unavailable link. Its staff invitation remains pending; web
setup does not qualify Android Join. This repair must pass installed owner,
workspace-admin and staff tasks before a replacement Play candidate is signed.

Given a business teammate opens the canonical `/workspaces` invitation destination
on Loadgistic's HTTPS host or its native scheme\
When Android resolves the link\
Then it opens the ordinary authenticated invitation/workspace screen\
And a signed-out teammate signs in or creates their identity and returns to that
screen without being asked to create an unrelated provider or business\
And using the dedicated review sign-in preserves the same intended destination\
And Join uses only the signed-in identity's current pending invitation, never
membership, role, email or credentials supplied by the link\
And foreign hosts, unexpected parameters, fragments and credential-bearing
destinations remain unavailable.

Given the owner changes a teammate's workspace role or Capacity/Tracking access\
When the installed teammate refreshes or resumes the relevant task\
Then the current permissions determine visible actions and server outcomes\
And only the shipment owner and explicitly authorized team members see its
location; other permitted members retain route/status without location data\
And Back, Cancel, sign-out and relaunch preserve the same task boundaries as web.

Given a shipper/broker opens private Capacity with no vehicles shared yet\
When no vehicle filters are active\
Then Android shows the same concise private-empty state as web and an actionable
Find connections destination in Network\
And an active filter with no results retains the normal filter-empty message;
the empty state never invents a signal or exposes another workspace's vehicles.

Qualification must record actual installed results separately from fixtures,
unit tests and Expo browser review. Test actors and invitation email remain
isolated synthetic review data under FEAT-ENT-001/FEAT-PLY-001.

## Android/web parity qualification — October 25 candidate

The October25 owner also requires stronger native section boundaries matching
the web's hierarchy: shared cards and focused sections use solid readable
borders, deliberate spacing and clear headings on a contrasting canvas.
Parent sections group related tasks without adding duplicate nested card frames.
Provider profiles follow FEAT-MKT-001's account/vehicle/driver hierarchy and
FEAT-VER-001's flat verified/unverified document states. This is pending actual
phone/desktop Expo and installed-role review, not a claim of released parity.

Pending provider shipment-detail clarity follows FEAT-TRK-001: one current
status/next action, the existing authorized map, focused update controls outside
the map, and distinct
facts/history. Recovery field locks and eligible replacement vehicles must match
the server and web; no new location or editing authority is granted.

Given a visitor, Transport Provider, assigned driver, or shipper/broker team member\
When the same authorized task is available on web and Android\
Then Android preserves its business outcome, permission boundary, essential labels,
icon meanings and explicit save/cancel/return actions in a layout suited to a phone\
And platform staff/Admin tools remain web-only\
And a vehicle's public profile map action selects that vehicle's already-public
Capacity signal, rather than merely filtering to its whole provider\
And no private vehicle identifier or unpublished signal is added to public data\
And private Capacity sharing uses connected shipper/broker accounts under
FEAT-SHR-001; no email-only Capacity entry or obsolete exclusive-email guidance appears\
And signup keeps the chosen account type through verification, with Transport
Provider as the default only when no explicit business choice was supplied\
And loading and switch accessibility labels follow the selected app language.

Given a named action changes from ready to loading and back after success or failure\
When Android accessibility inspects the control in each state\
Then its name retains the translated action, including while its text is replaced
by a spinner, and returns to that action after loading\
And loading disables the action without leaving an idle button named only “busy”.

Driver Home uses the same concise Capacity and Location action labels as the web;
permission-limited drivers retain Duty status. Vehicle location is not called
Truck location because the assigned vehicle may also be a car or motorcycle.
Verification: `apps/mobile/tests/truck-regular-editors.test.mjs` exercises the
rendered action names and assigned-vehicle editor destination.

Given a signed-out visitor opens Shared with you\
When mobile opens authentication\
Then it explains that sign-in is required to see vehicles shared with the account\
And Sign up retains the private-Capacity entry and shipper/broker account choice\
And successful shipper/broker sign-in returns to private Capacity; provider accounts
retain their authorized Home rather than receiving private-Capacity access.


Given a release APK or AAB is described as supporting ARM64 and x86-64\
When its actual archive is inspected\
Then both ABIs contain the required native runtime libraries\
And an unfiltered output-metadata entry alone cannot establish ABI support\
And installed Android startup and role tasks must pass before Closed Alpha upload.

Qualification is pending installed Android review and current-source gates.
The source inventory is not a claim that all screens or native capabilities passed.

## Public Capacity vehicle-detail parity — local implementation pending review

Given a visitor selects an eligible public vehicle\
When its Vehicle details opens in Expo Web or the Android client\
Then the published Driver callback and the Driver and Vehicle document-review
groups support the same contact and evidence-inspection tasks as the web details\
And the Profile action provides access to the Transport Provider's account documents\
And application labels, review states and count/date explanations use the
selected English, Amharic or Afaan Oromo language while public names stay intact\
And Call uses only the validated published phone through the normal phone link\
And the collapsed phone layout remains readable with targets at least44px,
with bounded scrolling for expanded documents and a reachable close action.

FEAT-CAP-001 and FEAT-VER-001 control fields and privacy. The existing public API
and its current eligibility/permission checks are reused. Expo browser evidence
does not qualify installed Android dialer behavior or an Android release.

## Cross-platform confirmations — October 14 local repair

Given an authorized provider chooses Remove driver, Cancel invitation, Remove
capacity access, Remove Tracking recipient or Cancel Tracking\
When the app runs on a phone or in its Expo browser preview\
Then the existing confirmation text and explicit confirm/cancel choices appear\
And cancelling, dismissing or backing out sends no mutation\
And confirming invokes the existing command once, with its current session,
authorization, unfinished-Tracking restrictions and history retention unchanged\
And failures remain visible in the originating screen; no permission or server
validation is weakened to compensate for a missing browser Alert adapter.

Verification: focused confirmation state/command tests and actual Expo browser
controls with persisted readback, cancellation and command-denial checks. Local
visual review and installed Android validation remain separate release gates.

October 12 verification: final source 04e27fe, CI 38297279274 all eight jobs,
165 mobile tests and actual standalone normal login, grants, two-area navigation,
map Home, service cold restoration and sign-out pass. Exact owner-approved
existing-key signing preserves application entries and remote associations.
Internal 1.0.6/code 7 is available; the matching closed test is in Google review.
Declarations and actual native store/video evidence are saved and independently
verified. Physical GPS/push/16KB acceptance, Google approval/real opt-ins and iOS
remain separate. See MOBILE_IMPLEMENTATION and TRACEABILITY for exact evidence.

## Tracking service restoration — October 12 completion follow-up

MOB-QA-003: after a data-preserving APK update, the known synthetic shipment
continues receiving foreground callbacks with valid Android grants, but the
requested location foreground service is absent. A saved task registration is
not evidence that its native service restarted.

Given agreed tracking, retained consent and valid Android permissions\
When the app's JavaScript process first resumes its eligible tracking\
Then request the native task/service again even if the task is already registered\
And later synchronization in that process preserves the active task and batching.

Given startup overlaps sign-out, authority ends or permission is revoked\
Then service stop follows any in-flight start and discards obsolete readiness\
And a failed start/stop or lost registration remains retryable without extending
tokens, permissions, tracking authority or the privacy radius.

Verification: dependency-free service-port lifecycle tests and actual matching
Android update/cold-restoration/service/closure acceptance. Native copy, location
cadence, consent, privacy and backend authority remain unchanged.

## Reviewer navigation recovery — October 12 completion follow-up

MOB-QA-002: the retained Marketplace stack can keep the review sign-in route
after it redirects across tabs to the workspace. Returning to Marketplace then
redirects the authenticated reviewer back to the workspace. Normal email-code
login and authorization remain unchanged.

Given a restricted reviewer signs in through normal review credentials\
When authentication completes\
Then replace the review form with Capacity in the Marketplace stack\
And My workspace opens the reviewer's authorized driver or fleet Home.

Given that reviewer visits another Marketplace page\
When they switch to My workspace and back\
Then each area retains its working destination, without a sign-in redirect loop\
And normal sign-out removes member access.

Verification: real isolated email/password authentication and two-area switching
in `tests/e2e/mobile-review-navigation.spec.ts`, followed by matching installed
Android acceptance. No token, permissions, expiry, hosted configuration or UI
layout changes. Replace the unused-code artifact only after source/build gates;
the prior signing review identifies the older exact bytes and remains unconsumed.

## Native session recovery — October 11 completion follow-up

MOB-QA-001 exposed a timeout when returning from Android permission setup.
Repair the existing session lifecycle without changing screens, credentials,
server authorization, visitor expiry, device consent or shipment sharing.

Given a transporter has a current session with at least one minute remaining\
When the app resumes from a permission dialog or Android Home\
Then the workspace keeps that actor without an unnecessary token rotation\
And an explicit account reload still refreshes current account state.

Given the current actor's access token remains unexpired\
When a requested refresh fails with a transient connection, timeout, rate-limit
or service-unavailable error\
Then retain only that actor's current session and saved refresh, record the
recoverable error, and keep every protected request subject to server authorization\
And a later successful refresh clears the error and saves its rotated token.

Given access expires during the refresh, authorization is denied, secure storage
fails, or the response is invalid\
Then no expired, denied or unvalidated session is used as a fallback\
And sign-out/account changes discard late success and failure from the older actor\
And retry after sign-out cannot restore the removed actor.

The December 6 recheck distinguishes unavailable Auth from an expired session.
Provider throttling returns a wait response. Network, timeout and upstream Auth
failures return a retryable error and preserve the saved token. If Auth already
rotated the token but account validation temporarily failed, the server keeps
the rotated session available for retry and withholds its credentials until it
confirms the current identity. A denied or revoked identity still clears access.
After a failed restore with no usable actor, the account screen offers a retry
without opening a workspace on cached or expired credentials.

Verification: `apps/mobile/tests/account-session.test.mjs`,
`tests/e2e/mobile-session-recovery.spec.ts`, native types/lint,
normal restricted synthetic permission/resume/background-service/sign-out checks,
and final standalone APK/AAB evidence. The current code-6 release stays unchanged
until the new source and unused version code pass the existing release gates.
No hosted Auth/configuration or database mutation is needed.

## Google Play internal-test preparation — October 9

The owner has a developer account and requested help getting Loadgistic into
Play Console. Prepare a store-compatible AAB first; the request does not authorize
changing signing keys, exporting private keys to source/chat, inventing policy
answers, adding a reviewer authentication bypass, or erasing retained records.
Console account/app state and signing enrollment must be verified before upload.

Given the reviewed native runtime and current production web/backend release
When the `play-internal` EAS profile builds Android
Then it creates a standalone Android App Bundle for `com.loadgistic.app` with
https://loadgistic.com as its API and the existing frozen EAS signing credentials
And development/preview APK profiles and their current settings remain unchanged
And its package/version, signature, target SDK, native page alignment, archive
exclusions and actual runtime are verified before an artifact is called ready.

Given a bundle is prepared without verified Play Console access
Then preparation is not reported as a Console upload or store publication
And the owner receives the exact file and a short internal-testing upload path
And any consumed Play version code or signing conflict stops that upload rather
than resetting credentials, uninstalling test apps or changing another project.

Given the owner requests remote submission through Expo
When the exact bundle and Play account/app/signing are verified and a dedicated
app-scoped publishing credential is assigned in EAS
Then submission selects that exact build ID for the internal track in draft status
And no public rollout, unrelated app access, broad credential grant or automatic
submission-on-build/push is enabled
And missing credentials or uncertain provider outcomes stop dependent writes.

Given closed/public review is considered
Then account/data deletion requests, native background-location disclosure,
accurate privacy/data-safety declarations, reviewer access and device acceptance
must have verified evidence; internal-test distribution does not close those gaps.
Any new deletion or reviewer-authentication behavior requires its own reviewed
contract. Store marketing must describe implemented features without guarantees.

Verification: existing mobile typecheck/lint/tests and actual EAS upload/archive,
App Bundle manifest/signature/runtime/native-library evidence. Record build ID,
source commit, concrete console state and remaining policy/device gates in
`docs/operations/GOOGLE_PLAY_SETUP.md` and MOBILE_IMPLEMENTATION.md. There is no
new application UI or backend/schema change in this packaging slice.

October 7 account correction: signup offers Fleet transporter and Independent
driver only. Former owner-operator/self-managed identities normalize to the same
independent model without losing IDs/history. Independent My truck manages one
active truck; Home retains its dominant map and floating signal controls without
a truck selector. Ownership/permission is declared on registration. Change truck
requires explicit confirmation and preserves historical records; unfinished
Tracking blocks it. No independent add-driver/fleet/restoration control. See
FEAT-FLT-001, including server/SQL authority and old-client/race denials.

## Capacity status and accepted loads — October 7 owner correction

Current account-only Capacity sharing follows FEAT-SHR-001. Private grants use
connected shipper/broker accounts; recipient identities remain private in visitor
projections. Historical email-only Capacity access and Exclusive email policy are
retired; email-based shipment Tracking remains separate. A mode badge describes
saved authority, never a draft or a transport booking.

### Selecting fleet signals

Given a fleet vehicle has shared route and location information
When a manager selects the vehicle
Then the overview frames its available routes, preferred coverage and reported radius.
Zooming out preserves the circle at its reported scale. Selecting one signal
focuses it until dismissal. A planned trip uses long blue dashes. Preferred
routes use thicker, more frequent slate strokes. Selection works beside a
stroke and from its corresponding vehicle control.

When Driver Home shows several preferred routes or areas, the shortcut lists
them by their stops. Choosing one focuses that geometry. Back returns to the
list. Selecting a line directly or opening the only preference skips the list.
Only the assigned, editable preference may open its editor. Inherited coverage
stays read-only. Refreshing must never substitute a different preference.

### October 11 launch-blocking runtime and world-zoom verification

Given a visitor opens Featured, Tracking or Capacity on web or mobile\
When data is loading, unavailable, refreshed, or the camera changes repeatedly\
Then a recoverable request failure stays inside the screen and cannot crash navigation\
And cluster updates from an older camera or data revision cannot overwrite the current view\
And zooming to continental/world scale does not amplify display-only route separation into another country\
And the displacement bound applies to actual lane points, without compressing ordinary shared-leg spacing at closer zooms when that spacing fits within the bound\
And route separation stays within one kilometre of the reported geometry without changing saved coordinates, matching or permissions\
And Empty/Partial cluster identities, counts, colors and expansion source remain distinct\
And global panning remains available; no country lock or manual loading mode is introduced.

Given Featured or Tracking receives a malformed successful response, or an error
condition contains an empty string\
When the mobile screen renders\
Then runtime validation converts unusable data into a recoverable screen error\
And native containers never receive raw empty strings or zero from conditional controls\
And an error overlay cannot block the app's normal navigation\
And known fixed error messages use the selected interface language.

Verification must reproduce actual public navigation, repeated zoom/pan and saved
visitor Tracking access. Compilation or a response status alone is insufficient.
The October 11 owner reports block release until the required workflows work.

Given a visitor follows a private Loadgistic `/track/[token]` link\
When the installed app receives that link\
Then it asks for the separate code. Bare `/track` explains how to get a link\
And no session is granted by the link\
And foreign, malformed, credential-bearing and unexpected-query links remain rejected.

Given a private-capacity email or public profile uses the website's canonical link\
When the installed app receives `/shared-capacity` or `/@handle`\
Then it opens the existing private-capacity entry or public transporter screen\
And private capacity still requires normal email verification; the link grants no access\
And extra parameters, invalid handles and foreign origins remain denied.

Given available Empty and Partial trucks overlap on the public or authorized
private map
Then every native cluster contains exactly one status, names Empty or Partial,
and uses the same cobalt or amber as that capacity signal. Opposite-status
clusters and nearby truck markers remain separately touchable. Source-local
cluster IDs cannot collide; expansion uses the source that produced that cluster.
Selection still removes all other trucks/clusters and closing restores the map.

Given an Empty truck accepts full-truck loads only, partial loads only, or either
Then its unselected marker and on-demand details expose that saved preference;
unknown flags never default to a full-load claim. Native public/private parsing
retains only the authorized accepted-load flags, not private contacts.

Given an authorized provider sets Empty capacity on Home or fleet capacity
Then the three accepted-load choices are visible beside current space, not
hidden among optional stop preferences. Partial exposes the remaining space for partial loads
without a full-load option. Saving uses the same command and permissions as web.

Given a visitor uses Space needed and Truck's current load
Then a full-load query matches only Empty records accepting full loads; a partial-load query
matches Empty or Partial records accepting partial loads. Physical occupancy
is labeled separately, never presented as the driver's accepted-load preference.
The existing contradictory-filter repair and scoped public/private search remain.
All fixed labels are translated in English, Amharic and Afaan Oromo; user data is not.

Focused evidence must cover mixed/coincident cluster counts and expansion, saved
preferences across both clients, partial exclusion, private/actor denials and map
touchability. Owner visual review precedes full release gates/publication.

Given the assigned driver tests from the U.S. or another valid worldwide position
Then native capture, first location, projection/map and existing Tracking location
commands accept the obscured fix using the shared world bounds. Zero coordinates
are preserved; dateline longitude wraps safely. No nearby catalog town produces
a neutral approximate-area label instead of a misleading Ethiopia label. Invalid,
missing or non-finite values, invalid radii, revoked assignment and unauthorized
owner device location remain denied. Physical travel/background claims remain out
of scope; use controlled local GPS plus actual save/readback evidence.

## Local browser preview — owner request, October 6

October 8 map/sharing correction: native overview markers omit accepted-load
text; selected truck details and shipment-space matching retain it. Network asks
for a private person/company label when adding an email and provides inline name
editing for existing grants. Exclusive capacity requires the label in the same
atomic save. Names are never visitor search/filter inputs or identity proof.
Controlling scenarios and evidence: FEAT-CAP-001 / FEAT-SHR-001.

Given the owner opens the dedicated localhost Expo preview
Then render the same React Native screens, navigation, forms and detail modal;
use MapLibre GL JS for real browser map geometry/selection and MapLibre Native on
Android. A browser pass is not Android permission, signing or installation evidence.
Native credentials remain in SecureStore. The local browser preview uses only
tab-scoped session storage, refuses hosted preview session persistence and proxies
its allowlisted API/assets to the existing local Loadgistic backend. Do not add
hosted CORS permissions or forward requests to production for this preview.
Check public map selection/modal/return, navigation and actual local OTP login,
including refresh/sign-out and retained server authorization. Keep preview running.

## Runtime decoder compatibility and language completion

Given the pinned Expo Router dependency calls the older CommonJS query-string parser
Then use the patched 0.5.0 URI decoder through a tested default-export adapter.
Installation must fail on an unrecognized consumer source/version instead of
silently patching a new version. Preserve normal query arrays, Unicode, sorting
and native routing while malformed percent-encoding completes in bounded time.
Retain the native link validator as defense in depth. The runtime decoder finding
can close only after installed-parser tests and native/browser bundling pass;
build-tool advisories remain independently visible and assessed.

Given a transporter or visitor selects a supported language
Then fixed native workflow labels/help use the chosen language, including account,
fleet, tracking, private sharing and document review. Never translate record names,
user descriptions or contact details. Require catalogue coverage and placeholder
parity, plus a phone-size visual check; coverage alone is not a fluency guarantee.

## Release prerequisite: ambiguous upload saves (NR-15 / WEB-MOB-001)

Given a private file has been stored and a command may have committed its reference
When the save response is lost or subsequent notification/cache work fails
Then retain the object, report the failure and never automatically retry the write.
Only an explicit PostgreSQL transaction rejection permits immediate cleanup of the
new object. Existing committed references must remain readable. Unknown outcomes
may retain private orphan objects; reference-aware reconciliation is separate work,
and no age-only deletion or public access is introduced. Apply this contract to
shared verification/payment/profile-image and native/web Tracking proof saves.
Verification: injected commit/response-loss and explicit-rejection tests, plus
adapter wiring and existing successful upload/access checks. No schema change.

## Web phone navigation parity — owner correction, October 6

Use `PublicMobileNav`, `PublicHeader` and `AppShell` as the design baseline:
public Capacity / Track / Featured / About bottom navigation; the web's role-aware
Home / Fleet or assigned truck / Tracking / Network / Account workspace destinations.
Reuse Lucide line icons, cobalt active states, white surfaces, border colors and
existing labels. Account embeds personal, business, document and plan controls; the compact
global menu exposes supplementary actions and a separate language panel. Do not design a separate mobile product or duplicate top-of-map
navigation links. Native safe areas, keyboard avoidance and touch targets adapt
the established web design. Customer content remains untranslated.

Given a guest, signed-in provider, company driver or access-limited member
When they navigate through the app or open its menu
Then primary destinations stay visible, the active section is identified, and
workspace choices reflect the current verified session. Public browsing and email
visitor Tracking remain separate from provider Tracking. Admin/staff management
never appears. Menu visibility is not an authorization boundary; APIs still check.

Owner approved the icon/navigation direction on October 6, with a correction:
do not reproduce the web's overloaded More menu. Account groups personal details,
security, public business profile, and documents. Fleet groups
trucks/drivers with capacity and regular service; company drivers enter their
assigned truck instead. Support remains one tap away in the workspace header.
Both areas are directly selectable above the page; the global menu contains
supplementary actions rather than repeating navigation or every settings page. Existing routes and server permissions remain intact. Dashboard work actions
precede secondary statistics. The owner also authorized the analogous web correction (FEAT-IAM-001/FLT-001/VER-001).

Given each provider role opens the new Account or Fleet section
Then existing permitted controls remain reachable in their related section,
company drivers do not gain fleet-owner controls, and restricted accounts retain
account/security and Support without operating links.

Owner clarification: grouping links alone is insufficient. Account must contain
the actual personal, photo/security, business-profile, regular-service, document
in expandable sections. Fleet truck/driver entries contain their
own relevant capacity and document controls. Mount a section when first requested,
then preserve its unsaved draft when collapsed; never cancel an in-flight save by
unmounting it. Avoid nested page scroll containers. Existing standalone routes remain
valid for compatibility, but the ordinary workflow does not require visiting each.
Only subjects returned by existing authorized APIs can appear; contextual document
views narrow by both kind and ID, never grant access. No API/schema change.

Verification: role/limited-access section policy; document kind-and-ID matching;
Android expand/edit/collapse/reopen draft preservation and same-page save/readback;
existing file/operation authorization tests. Do not count merely visible sections
as working controls. Owner reviews the consolidated screens before release gates.

Given a keyboard or modal opens
Then navigation cannot cover its fields/actions; closing the menu, Android Back,
and returning to Capacity remain usable. Selecting a tab does not sign out or
clear private grants. Existing deep-link URLs remain valid.

Implement in order: (1) record web parity and role contracts, (2) add SDK-compatible
Lucide/SVG icons scoped to the mobile package, (3) shared shell/menu and dashboard
links, (4) focused role/navigation checks plus Android screenshots and interaction,
(5) owner visual review before full release gates. Native rollback restores the prior shell and compatible standalone screens. The
owner-added web consolidation is separately covered by FEAT-IAM-001/FLT-001/VER-001;
its UI and guarded form-return changes can be reverted independently. No hosted
configuration or database schema change is part of this slice.

## Capacity editor map completion

Given an authorized provider edits current capacity or regular service
When catalog cities are selected or a saved signal is loaded
Then a read-only MapLibre preview shows the complete route or closed service area.
City coordinates come from the catalog; commands still submit only place references.
The preview never turns an invalid or missing intermediate point into a shortcut,
and it does not imply road navigation. Incomplete choices retain their form values.

Given the assigned driver shares a fresh approximate location
Then the editor can show its privacy circle without a precise-position marker.
The preview does not grant owners permission to publish another driver's device
location. No schema or public driver-location projection is changed by this step.

Verification: pure route/area geometry, strict native command/projection tests,
local saved/new place roundtrip, and Android visible route/area preview. Preview
failure leaves editing and server validation usable. Rollback removes only preview
rendering and its optional catalog coordinates, preserving existing stored signals.

Given a guest opens the application
When Capacity or Featured is selected
Then actual server-authorized public data is displayed without account creation
And only matching available truck-and-driver signals appear on the map
And public results never contain private contacts, identifiers or files.

Given a visitor verifies an email for Tracking or privately shared capacity
When the application accesses or changes its session
Then the server enforces the existing scope, revocation and 30-minute idle rules
And private data is removed on logout or expiry, including return from background
And a web cookie is never treated as a native bearer token without an explicit verified adapter.

Given a transporter, company Driver, owner-operator or self-managed Driver signs in
When workspace data or actions are requested
Then current actor, organization and assignment authorization is enforced on the server
And no admin, support-staff or brokerage-staff management screen is included
And native credentials are stored using platform secure storage, never shipped service keys.

Given the mobile map renders
When signals overlap, filters change or the user pans and zooms
Then the existing automatic discovery, geometry, selection and reset behaviour is preserved
And MapLibre renders OSM tiles with attribution and compliant caching, without offline tile downloads
And foreground location is requested only for a user action; background tracking is not introduced implicitly.

Given a test APK is offered
When its release checklist is evaluated
Then each required screen and action has connected API, permission and device evidence
And incomplete workflows block a feature-complete claim and release to external testers
And signing material, local configuration and production credentials are excluded from the source bundle.

Tests: focused mobile domain/API/device tests will be added with each vertical slice. This spec is not complete until the workflow matrix in docs/MOBILE_IMPLEMENTATION.md has evidence for every required row.


## Native account session contract (implementation slice)

Given a transporter requests an email code from mobile
When the request is handled
Then the existing durable account/IP rate limits apply, account existence is not
revealed, and a signed mobile-only email handoff expires after 15 minutes.

Given a mobile client submits an email code and handoff
When verification succeeds
Then the authenticated email must match the signed handoff and the caller-bound
identity projection must match the verified Supabase user. Active TRANSPORTER
and DRIVER accounts may enter the app; staff/admin roles are denied. Inactive
accounts receive only a verified onboarding/invitation state when the existing
services establish eligibility, never an operating workspace.

Given an authenticated mobile API request
When a dashboard or account projection is requested
Then the bearer token is verified with Supabase Auth, current identity and access
are reloaded, and caller-supplied actor/organization identifiers are ignored.
Cookies alone cannot authenticate mobile routes. Subscription restrictions remain.

Given the app restarts, refreshes, signs out or loses account access
When session state changes
Then only the refresh credential is held in platform secure storage, access tokens
stay in memory, refresh rotation is saved, and logout removes private UI/session
state. Failed or revoked credentials cannot leave an old dashboard usable.

No hosted Auth configuration, schema grant or browser mutation guard changes
are part of this adapter. Tests must cover forged/missing bearer, staff/inactive
identities, mismatched projections, expiration and failed refresh/logout.


Implemented slice tests: tests/mobile-identity.test.mjs and
scripts/verify-mobile-account-local.mjs. Native secure-storage lifecycle, fleet
invitation device acceptance and full feature matrix remain pending.


## Capacity management adapter (current implementation slice)

Given a signed-in provider opens Capacity
When their trucks and saved signals load
Then only the caller-authorized workspace is projected, without private file paths.
Owners may edit their fleet signals but cannot submit their own device as a driver's
location. An assigned driver may bootstrap an approximate location before the
owner publishes a first signal, including when capacity editing is restricted.

Given a provider saves availability, coverage, accepted loads or sharing
When the mobile command is validated
Then the same existing PostgreSQL commands enforce assignment, workspace access,
route/area requirements, private-by-default sharing and supported location radii.
Unknown actor fields, invalid coordinates and invalid place references fail closed.
A failed save preserves the draft and a successful save reloads persisted state.

Given a driver chooses to update truck location
When foreground location permission succeeds
Then exact device coordinates are obscured on the phone before transmission, using
the same pure privacy function as the web app. Denial, an unsupported location or a
20-second timeout leaves the previous location unchanged. No background task starts.

Negative evidence maps to NR-02/03 (existing command authorization), NR-09 (current
actor/assignment), NR-10 (no exact device fixes/private paths in responses or logs),
and NR-13 (owner device review before a release). No database or hosted config change.

### Driver Home and foreground capacity movement — October 6 completion

GIVEN a driver has operating access, WHEN Home opens, THEN show their assigned
truck's capacity and location controls directly, including first-use location and
capacity setup. Company drivers retain the owner's existing editing permissions;
an unassigned driver sees assignment guidance rather than an unavailable action.

On a populated Driver Home, the saved capacity and its update time stay above
the map. Current capacity opens the assigned vehicle's saved details. Drivers
without publishing authority see Duty status. Vehicle identity stays with the
editor. Location, cargo photo and eligible preferred coverage remain reachable
on a narrow phone without scrolling past the primary action.

GIVEN an assigned driver is on duty and has already granted foreground location
permission, WHEN Home or Truck capacity remains open and a location update is due,
THEN re-read assignment/duty authority and save only the obscured device fix,
at most once per ten-minute cadence. Preserve capacity status, coverage and sharing.
Update the visible approximate area and saved time from server readback. The
authorized workspace projects only saved approximate coordinates for a Home map
showing the privacy circle and current route/area; absent or invalid coordinates
do not create a pin. No precise device coordinate is added to this response.
Automatic refresh never prompts repeatedly for permission. Manual Share/Refresh
can request permission and bootstrap location before the first capacity signal.

GIVEN Android already grants foreground location (including approximate access),
WHEN the driver manually refreshes, THEN reuse that grant without another precision
upgrade prompt. GIVEN a first permission request is needed, WHEN its system dialog
returns to the still-focused active screen, THEN start the GPS cancellation window
after consent. Leaving/locking during the subsequent GPS capture still discards
the result. Permission denial never captures or submits a location. Keep the
chosen privacy radius and reject fixes too inaccurate for it.

WHEN the screen blurs, the app backgrounds/locks, an editor opens, assignment is
removed, duty is off or permission is denied, THEN stop automatic submission and
discard a late captured fix. Failed capture/save preserves the previous location
and offers manual retry. No background location service or new permission is added.

Verification: native foreground-capacity policy/pipeline tests, existing mobile
capacity authorization tests and local driver Home browser workflow with simulated
movement, offset-coordinate readback and paused/Off Duty denial. Owner visual
review and physical Android movement/permission verification are separate gates.

Physical Android review also requires non-overlapping logo/workspace-switch bounds
and readable search text/hints regardless of the phone's system color theme. Match
the accepted web layout using explicit sizing/colors rather than relying on browser
flex shorthand or Android's default input colors. Verify actual native bounds and
focused phone/browser appearance; compilation alone is insufficient.

### Map-dominant driver Home — October 6 owner correction

GIVEN a driver with operating access opens Home, THEN the map fills the available
workspace beneath a compact assigned-truck/status row. Do not place profile setup,
recent shipment lists or a scrolling stack of dashboard cards before the map.
Show only saved approximate location and current capacity coverage; before first
location, render an unmarked map with clear setup guidance rather than inventing a
truck position. Existing Tracking, Fleet, Network and Account navigation remains.

WHEN an assigned driver, owner-operator or self-managed driver opens Home,
THEN one raised white toolbar floats at the top center of the map. Current
capacity or Duty status is the blue primary action. The toolbar shows eligible
planned route, location and preferred coverage actions, with a divider before
trip photo and sharing. Each action opens its own details directly. The guest
driver and solo previews use the same toolbar and keep their example data,
drafts and sign-in boundaries.

At 320px all six actions fit in one row with at least 44 × 44 points each.
Distinct icons retain full translated accessibility names. Show captions or
full labels when they fit. On narrow screens or with enlarged text, pressing
and holding an icon, hovering or moving keyboard focus reveals its name.
Route timing review, requested photos and location errors remain identifiable.
The rest of the map accepts gestures. Camera fitting and marker placement
reserve space for the toolbar without moving any reported coordinate.

Capacity sets available space now, the route or area for that space and who
can see it. Load preferences and pickup/drop-off options stay inside Capacity.
Preferred coverage describes routes or areas the provider usually serves.
Location controls the assigned driver's approximate position and privacy
radius. First setup still requires the applicable location and coverage
fields. Hide unavailable actions and retain inspection of read-only signals.
An editor opens above the retained map with the existing route/area, load, privacy
and duty controls, respecting fleet-owner permissions. It can scroll for longer
forms; close/back cannot dismiss an in-flight save. Successful saves and explicit
phone location captures refresh persisted state. Opening/closing without changes preserves
map camera position. Unassigned drivers receive assignment/setup guidance.

Verification: focused browser phone/landscape geometry, editor save/readback,
explicit first phone location and retry, denied permission, restricted driver permissions,
and native emulator appearance/actions. Owner visual approval remains required
before full release gates. Simulated emulator fixes are not physical movement.


Capacity slice evidence: tests/mobile-capacity.test.mjs,
apps/mobile/tests/location-privacy.test.mjs and
scripts/verify-mobile-account-local.mjs. Native first-use owner-operator workflow
and persisted capacity/account screenshots are recorded in MOBILE_IMPLEMENTATION.
Full native role/device matrix, owner visual approval and release remain open.


## Native provider Tracking slice

Given a permitted transporter opens native Tracking
When they create a shipment with an assigned truck, catalog route, cargo and
customer email
Then the existing create command stores the shipment and recipient outbox together.
The native response contains only its durable id/code, never reusable access codes.
An ambiguous network failure directs the user to their list before trying again.

Given an authorized provider opens a shipment
When they select a permitted journey step
Then no change occurs until Save; recorded/current/next/remaining states reuse the
web presentation contract. The database still enforces transitions, current fleet
permission and assignment. Problems require a note; terminal records cannot change.
Only the assigned driver supplies obscured foreground location for travel updates.

Given the provider manages recipient emails
When adding or revoking access
Then current shipment authority is rechecked, the owner cannot be revoked, the
outbox retains failed deliveries, and the UI reloads persisted recipient state.
No recipient credential, proof storage path, digest or email failure detail enters
native JSON. Private proof upload/view and complete recovery device coverage remain separate pending rows
until implemented and tested; their absence prevents a complete Tracking claim.

Tests must cover actual cross-provider denial, permission revocation, invalid and
terminal transitions, owner travel-location denial, recipient owner protection,
email delivery to local Mailpit, and persisted native progression. NR-03/09/10/13
apply. No schema or hosted settings change; native rollout remains separate.

Given an owner corrects, reassigns or cancels a native shipment
When the command is submitted with the displayed revision and a reason
Then the existing lifecycle command rechecks ownership and current revision;
loading locks the route, cancellation requires explicit confirmation and ends
guest access while retaining history. Company drivers cannot inherit owner-only
recovery powers from Tracking permission. Stale drafts must be reloaded, not retried
automatically. Native recovery remains unverified until local command/device checks.

## Native verified-email visitor adapter

Given a guest verifies their email for Tracking or private capacity
When native access is issued
Then the existing one-time-code services and shared web/native rate-limit budgets
apply. Mobile-only signed subjects separate provider, browser, Tracking and capacity
sessions. Email scope comes from a signed handoff, never a supplied digest. No OTP
or reusable legacy shipment access code is returned, even in development.

Given a visitor returns from background or opens a private screen
When the thirty-minute idle deadline has passed or a grant was revoked
Then private data clears and the server rejects access. Renewal follows user
activity, not background polling. Tracking retains the existing eight-hour absolute
limit; capacity retains its existing thirty-minute renewable session semantics.
The visitor credential is held separately from provider login in secure storage;
logout clears that scope only. All data queries recheck live recipient grants.

Given a verified visitor requests shipment details or writes a review
When the server checks the current grant
Then only shared shipments are visible and only the customer owner may publish
a single eligible review. Browser cookies and other native scopes cannot authorize
these endpoints. Private capacity uses the existing scoped catalog projection.
Tests include expired/malformed/cross-scope tokens, replayed OTPs, live recipient
revocation, unknown-email responses and idle/background clearing. No migration or
production configuration change. Local adapter/controller/integration tests pass; complete native device evidence remains pending.

Given a provider opens native network sharing
When adding/removing an email or changing Loadgistic access for a truck
Then the existing truck-specific permission command applies; a restricted company
driver and another owner cannot manage that truck. Changes reload persisted grants.
Recipients see only currently available assigned trucks, and removing access takes
effect for an already verified native visitor. No email-verification requirement
is imposed on the provider adding an address.

Given a new provider has an unpublished transporter profile
When they configure native truck capacity or sharing
Then the app explains that publication is required for discovery and links the
owner to the existing profile editor. Publishing requires a catalog base city and
region. Public contact visibility remains explicit and login contacts stay private.
Company drivers cannot edit the owner profile. Native profile image uploads remain
pending until the private-file boundary is implemented; no placeholder upload action.

Given a phone clock differs from the API clock
When a valid native visitor session is verified, renewed or restored
Then server issue/expiry timestamps define its remaining lifetime, anchored to the
local request-start time conservatively so network delay cannot extend access.
Client clock skew must not reject a valid code. The server still enforces expiry,
live grants and the Tracking absolute limit; no token-validation leeway is added.

## Native fleet completion

Given an owner manages a truck or company driver on mobile
When editing truck details, selecting a supported attached trailer, retiring or
restoring a truck, updating contact details or removing fleet access
Then strict actor-bound commands reuse existing services; company drivers and
unrelated providers cannot acquire owner authority. Retiring/restoring requires a
reason and explicit confirmation, retains history and respects active Tracking
locks. Removing a driver requires confirmation and terminates assignments/access.
Owner screens reload persisted data, page active vehicles, retired vehicles and
drivers on the server, and open individual records separately. Active vehicle
search and filters apply across the entire roster. The assignment picker pages
its vehicle choices and the fleet map loads when opened. Owners can still manage
existing invitations. Submitted email remains separate from editable driver contacts.

## Native private documents and shipment proofs

Given a provider submits a document or a shipment proof from mobile
When the server receives multipart data
Then the actor is authenticated before reading a bounded body, only one file and
one strict JSON command are accepted, and existing file-size, content inspection,
quarantine, subject/assignment and workflow permissions apply. Document review is
attached to its actual company, driver or truck; ownership and permission-to-use
remain distinct options. Permission-to-use requires the relevant truck and expiry.
A rejected update cleans up its uncommitted private upload.

Given a provider or verified Tracking recipient opens a private file
When current subject/shipment access is checked
Then only that authorized file is returned with no storage path or public URL.
Cross-owner, cross-shipment, revoked and cross-session access must fail. Native
images close when the screen loses focus or the app backgrounds; exported PDFs
use an explicit device share action and temporary app cache files are removed.
Document selections are cleared after success and never treated as submitted until
readback confirms the record. Failed/ambiguous submissions direct users to refresh
before retrying. No schema, bucket or hosted settings changes are needed.

Given an assigned driver keeps a native location-and-status shipment open
When its status is Going to pickup or On the way
Then approximate location refreshes at the existing ten-minute cadence while the
screen is foregrounded. Blur/background invalidates late GPS results, requests do
not overlap, and terminal/reassigned/revoked shipments cannot continue publishing.
This describes the screen's additional foreground refresh, not the agreed
shipment's whole location lifecycle. FEAT-PLY-001 governs the consented native
background service independently of this screen. Its instructions must not
promise that leaving or locking stops active shipment sharing. Precise coordinates
remain on-device; authorized parties receive only the selected uncertainty area.
Guests see the reported uncertainty area and its age, never an exact truck pin.

Given an owner chooses or removes their native transporter portrait
When saving through the profile image action
Then the existing reviewed image storage command applies; company drivers and
unrelated users cannot update it. The mobile response exposes the same published
image URL as the public profile, never a private storage reference.

Given a provider opens Account or an old billing deep link
When the current app renders
Then no plan, trial, subscription or payment form is shown
And the old link returns to Account; stale billing writes are rejected before upload
And workspace access depends on current identity/ownership/driver permissions,
not billing status (FEAT-BIL-001). Historical records remain protected and retained.

Given a transporter owner manages their preferred route on mobile
When adding, replacing or removing its route or service area
Then the existing single-service limit and atomic replacement apply; real catalog
cities are required and company drivers cannot change the owner's service even
with truck capacity permission. Another owner cannot target that service. The app
reloads saved data and asks before removal. Current truck availability stays separate.


## Native transporter member support

Given an active transporter or driver, regardless of historical billing state
When they open Support from their account
Then their current chat and paginated closed history come from the existing member
support service; no staff inbox or another member's conversation is exposed.

Given a member starts a chat or sends a message
When a strict native command is received
Then server identity, supported topic, bounded text, rate limits and current
conversation ownership/status are checked by the adapter and existing database
commands. One active chat remains the rule; intake and replies reach web staff.
Optional reply attachments use the existing reservation-based attachment service
and each private read rechecks actor/conversation access. No public file URL is returned.

Given the member views an active chat
When a staff reply or assignment changes
Then foreground polling refreshes the conversation without erasing the draft.
Polling stops while backgrounded, blurred, closed or reading older messages.
Failures show a retry state rather than implying an agent is online. Older messages
are cursor-paginated; returning to latest resumes updates. No push delivery is claimed.

Given a member ends the chat with confirmation
When closure succeeds
Then the transcript remains in history, further replies are rejected and the
member can start a new chat. Unknown fields, forged identity, cross-member reads,
attachment reads and mutations must fail; logout cannot leave private chat visible.

Given a member selects a supported language
When they open Support, choose a topic, read history or end a conversation
Then app-owned topics, status, pagination and action labels use that language.
Agent names and message text remain unchanged; dates use the chosen locale.
Unknown server errors retain their original explanation with a translated retry
instruction. This does not assert that every other mobile workflow is localized.

Implementation order: strict projections/commands and bearer routes; connected
member list/thread/attachments; local permission and staff-roundtrip integration;
Android visible-control review. Full release/owner review gates remain outstanding.
No schema, staff-management UI or hosted configuration change is required.


Native upload regression: SDK 57 installs expo/fetch globally. Native multipart
parts must be actual Expo File/Blob values, not legacy React Native URI descriptors.
Verify selected bytes reach the server and read back on Android for the shared
upload control; an HTTP integration test from Node is not native transport evidence.


## Native account security

If checking a stored deletion receipt returns an expired receipt or no
matching request, the app clears that saved receipt and reopens email
verification. A temporary failure leaves the receipt available to check again.
Changing the driving setting keeps a read-only refresh available if the saved
setting cannot be confirmed in the refreshed session.

Given an active provider, regardless of historical billing state
When they request an email change or history-preserving account closure
Then a short-lived native-only handoff binds the actor, action and target; a fresh
code goes only to the current verified login email. Request/confirmation rates are
bounded. Browser cookies and login handoffs cannot authorize this operation.

Given a current-email code is verified for that exact handoff
When changing login email
Then the existing Supabase secure email-change confirmation is requested without
altering hosted settings; the existing mobile session remains in place and the temporary reauthentication
session is closed; the app explains the inbox confirmation links and checks authoritative completion when the
user returns. An unconfirmed request must not be described as a completed change.

Given closure is requested
When active-work blockers exist or change before confirmation
Then the current blocker list is shown and the database refuses deactivation.
Otherwise a fresh verified code and explicit DEACTIVATE confirmation deactivate
access while preserving shipment, audit and file history; stale sessions cannot
resume work and the app clears its sign-in. Staff accounts remain web-only.

Tests must cover cross-actor/action/target/expired handoffs, replayed codes, invalid
inputs, blockers, email confirmation roundtrip and post-closure access denial with
isolated local accounts. Native UI review and shared session storage failure/race
checks remain required before release. No account deletion or provider settings
change is part of this flow.

Local verification must explicitly enable email confirmations and double-confirm
email changes. The first inbox link leaves EMAIL_PENDING; only the second completes
the change. This affects the isolated development stack only, never hosted Auth.

## Native provider credential lifecycle

Given refresh or login is in flight when the member signs out
When a response arrives later
Then it cannot restore private UI or saved access; any newly issued discarded
session is revoked. Concurrent refreshes share one request; an earlier request
cannot override a later account.

Given secure-storage removal fails during sign-out
When the app clears access
Then it tries a non-credential tombstone, blocks automatic restore in that process,
and offers an explicit retry if neither local removal nor server revocation was
confirmed. A storage failure must never be presented as confirmed device cleanup.
Given storage fails while saving a new session
Then that session is not exposed to screens and its server credential is revoked.

## Native public profiles and Featured

Given a guest opens Featured
When the existing published programme loads
Then native cards show selected Transport Provider accounts, public portraits,
eligible vehicle examples, sponsor disclosure and Ethiopia-time intervals.
Account rounds and manual schedules preserve FEAT-FTR-001. Reading the page never
generates or publishes a roster. A refresh failure is visible.

Given Featured is opened on phone web or Android at a narrow phone width\
Then the compact programme header, TikTok broadcast state, schedule control and
numbered two-column provider portrait grid carry the same hierarchy\
And tapping a provider opens a focused detail view with its profile and available
vehicles actions\
And Close or Android Back dismisses that detail without leaving Featured\
And English, Amharic and Afaan Oromo labels wrap within the screen without
horizontal overflow or hiding the detail actions.

Given a guest opens a published transporter profile
Then About, published contacts, reviewed-document details and shipment reviews
appear with its fleet. One vehicle is immediately visible;
larger fleets expand explicitly and retain the backend's twelve-item pagination.
Vehicle map actions may contain the Capacity signal UUID already exposed by the
public map, validated with the public handle in a bounded relative URL. Only public
projections are accepted: no private vehicle/record IDs, source document paths,
internal notes or unpublished contacts are added. Badges describe specific review
status, never a blanket guarantee. Invalid/unpublished handles return not found.

Given user-entered contacts or URLs are displayed
When opened from native UI
Then only validated http(s), phone, email or explicit public asset paths are used;
arbitrary app intents, embedded credentials and private storage paths are rejected.

Focused evidence required: hostile extra-field projection tests, unpublished/invalid
handle denial, bounded paging, real local public reads and Android navigation,
expand/paging, empty/error and external-action checks. NR-10 and NR-13 apply.

Native logout must not return success when establishing the session failed because
of transport/provider unavailability. Only an explicitly invalid/already-revoked
credential is idempotent success; other errors keep the native retry visible.

## Native driver portrait

Given a signed-in Driver (company, owner-operator or self-managed) opens their photo
When they upload an image with explicit public-display consent
Then only their own Driver portrait changes through the existing reservation,
normalization and activation services; owner accounts cannot upload for a driver.
Missing consent, PDFs, oversized/invalid images and extra actor fields are rejected.
A confirmed removal withdraws public access while preserving unrelated evidence.
The native preview reads only the existing public portrait URL, never storage paths.

## Native Arrange transport conversation

Given a guest supplies route, name and phone
When they start Arrange transport
Then a private live brokerage conversation uses the existing seven-day request
authority, assignment, messaging and follow-up services. No provider login or email
is required and no staff management UI is added. A native signed capability has a
distinct purpose from browser cookies, provider login and other visitor grants.

Given submission/reply times out after a possible commit
When the visitor retries the same operation
Then the persisted request/message key deduplicates it; the draft remains on failure.
Cryptographic randomness uses SDK-compatible Expo Crypto, never Math.random.
The capability and pending intake are saved in SecureStore before the first write.

Given the visitor ends messaging
Then messages remain readable until the existing expiry and staff retain the request
for telephone follow-up. Only staff resolve it. Starting again is an explicit new
request, not a silent retry or deletion of history. Assigned staff replies update
while the screen is focused; there is no false online/push-notification claim.

Tests cover capability forgery/purpose/expiry, other-request access, duplicate
request/message retries, private staff-field exclusion, end/read/send denial,
SecureStore failure, late responses and foreground-only refresh. Browser CSRF,
DB permissions and hosted Realtime publications remain unchanged.

Given a conversation refresh started before a send/end action
When its stale response arrives after that action
Then it cannot remove the confirmed message or reopen an ended conversation.
Refreshes do not compete with an in-flight write; the next focused poll can resume
after the write completes.

## Native discovery parity

Given public or verified-email discovery is selected
When a visitor searches names, handles, public descriptions or office cities
Then profile cards and map trucks use the same existing search/filter authority;
companies are cards only and only available assigned driver/truck pairs are markers.
Native private search binds the verified capacity grant, never a caller-supplied
digest or staff audience. No private session or private results persist in public
search state. No managed search service or new database matching logic is added.

Given truck filters are opened
Then configuration images, current load, availability, truck city/distance, shipment
route, stops, freshness and entity-specific reviewed documents use existing filters.
Filters live in a lightly shaded modal, profile results in a collapsible panel.
Cancel preserves applied values; Clear all resets search, filters, selection and map.
Full-truck space cannot silently combine with a partial-only availability selection.
Invalid filters produce a visible error, never silently broader results.

Given a truck is selected
Then approximate location is violet, current capacity geometry uses its status colour
and the Preferred route is muted orange with its separate meaning. Existing display-only
parallel-path separation also handles partially shared legs and closed boundaries;
it cannot change coordinates sent to matching or persistence. Cluster counts and
truck configuration images replace placeholder-only markers. Cluster taps zoom
automatically. At maximum zoom, a cluster that remains grouped opens a scrollable
truck chooser without spreading markers or drawing connector lines.
All scoped cursor pages load automatically without an arbitrary discovery cap.
Native marker views must stay clipped to the map while panning/zooming; an offscreen
cluster cannot paint over the search input, sharing tabs or navigation.
An invalid point invalidates its display path; dropping it must not create a new
straight route or closed boundary between the remaining points.
On a compact screen, a selected provider or vehicle can expand its details from
the visible card header, including when a sticky dispatch or profile action limits
the body viewport. Collapse restores the same selected record and map context.

Evidence: filter/search permission tests, malformed projection/coordinate tests,
reset and cancellation races, partial/reversed/closed geometry separation and
focused real local search reads; Android pan/zoom, cluster/overlap, filters, results,
private access expiration and Clear all walkthrough before visual approval.

## Release dependency evidence: unused SVG CSS parser

References: BASE-SEC-001, BASE-DEP-001; NR-93.

Given npm audit reports css-what advisories GHSA-4x64-245j-54h4,
GHSA-2xp8-p559-r942 or GHSA-9j36-46c5-8qff\
And the locked dependency has exactly one audited/installed path,
`node_modules/css-what`, at 6.2.2\
When reviewing the actual Android export source map\
Then permit this exact excluded optional dependency only when no css-what module
appears anywhere in that runtime\
And report its advisory IDs separately from build tooling while retaining the
unmodified raw audit counts\
And reject another advisory, version, installed/audited path or any bundled copy.

react-native-svg 15.15.4 places its CSS-aware components in the separate
`react-native-svg/css` entry. Loadgistic imports SvgXml and SVG primitives through
the main entry; static icon XML does not invoke the optional CSS selector path.
This is measured Android bundle exclusion, not a claim that css-what is patched
or that Expo web, arbitrary SVG markup or later imports are safe. See NR-93.
Verification: dependency-review negative tests, fresh audit plus actual Metro
Android export, native types/lint/tests and strict translations. Dependency locks
and app runtime inputs stay unchanged; no Android package/publication follows.

## External native links

Given an external link opens the installed application, either cold or warm
When the native intent boundary processes it
Then only bounded, well-formed Loadgistic routes and their declared public identifiers
reach Router; malformed encoding, foreign origins, credentials, duplicate parameters
and unexpected parameters go to a recoverable link-unavailable screen.
No incoming link supplies an access token or bypasses existing account/visitor checks.
Canonical relative paths prevent a second decoding pass before Router's query parser.
Development-client launch URLs are recognized only in development, for loopback
Metro ports; they open home and cannot inject routes or credentials.

This contains one native entry path affected by GHSA-vcc3-ghjq-m6fr; it does not
remove the vulnerable transitive dependency or establish safety for Expo web.
Keep dependency findings visible until compatible upstream remediation is verified.
Evidence must include parser tests using installed query-string, cold/warm Android
links, malformed input recovery and preserved authorized navigation. Rollback must
retain an equivalent validation boundary while the affected decoder remains installed.

### Verified Android website links — December 3

Given someone opens a supported canonical loadgistic.com HTTPS link\
When the Play-installed app handles it\
Then provider identities, private capacity, Tracking, onboarding and informational
destinations map to their equivalent native tasks with validated identifiers\
And sign-in uses a named local continuation without accepting a supplied access
token, external return URL or broader role\
And links to web-only staff, legal or unsupported document pages remain web links.

The Android manifest claims a finite set of exact paths and provider/Tracking
prefixes on the canonical HTTPS host. It must not claim every /app, /admin or API
path. The static `/.well-known/assetlinks.json` uses Google's public app-signing
certificate for `com.loadgistic.app`, read from the existing Loadgistic Console
under the approved MarketVision account. It contains no upload/debug certificate,
service credential or signing key. GET/HEAD of this exact static statement are
independent of Auth health; mutation-origin checks remain unchanged.

Given a customer opens a canonical web link for Home, business Tracking or a
shipment, provider Tracking or a shipment, business Account, member Support,
Verification, or a fleet vehicle\
When the app restores an existing session or completes email sign-in\
Then the existing native task receives only the validated identifiers and
supports an explicit workspace switch when the account belongs to that workspace\
And a refreshed membership without Tracking permission denies the linked shipment
before loading it\
And fleet details are selected only from the authorized Fleet response, with
the supported Capacity, Details, Documents or Location tab requested by the link\
And a direct business shipment link can return to its bounded Tracking list page.

Android claims the exact customer paths and fixed-length record path patterns.
The native parser also validates the full UUID and query. Web-only platform
admin, staff, unsupported editors and private attachment URLs stay in the browser.
The primary evidence is the manifest contract test, parser and role tests,
actual email sign-in handler and confirmed workspace-switch tests, and fleet and
business Tracking presentation tests. No database migration is required.

Verification distinguishes parser/configuration tests, the compiled native
intent inventory, actual cold/warm emulator routing, deployed HTTPS association
readback and operating-system domain verification. Explicitly targeting the app
with adb does not establish automatic verified routing from an ordinary web
link. No iOS association is manufactured without its actual Apple team identity.

References are Android's [App Links architecture](https://developer.android.com/training/app-links/about)
and [verification troubleshooting](https://developer.android.com/training/app-links/troubleshoot).
Final installed-build and published-domain evidence remain pending for this
increment.

## Native information and language preference

Given a visitor opens About
Then native content explains public/private capacity, direct transporter contact,
shipment collaboration and the limits of document review using the existing product
copy. Capacity and transporter entry remain accessible without creating an account.
Privacy opens the existing in-app Privacy screen, including its native account/data
controls, consistently from About and More. Terms opens the published website in
the phone browser; mobile must not silently rewrite legal wording (WEB-MOB-006).

Given English, Amharic or Afaan Oromo is selected
Then app-owned messages use the shared catalogs and a device-local saved preference.
Names, handles, routes, descriptions, messages and other user content are never
passed through translation by generic text components. Missing app-owned translations
fall back to English without breaking the screen. Storage/catalog errors preserve
the last usable language and expose retry; a late initial read cannot override a
newer choice. Coverage is recorded separately: a selector alone is not full localization.

## Focused truck map — October 6 defect correction

Given a public or authorized private capacity map with multiple trucks
When the visitor selects one truck
Then only that truck marker and its permitted signal geometry remain visible;
background clusters and truck touch targets disappear immediately, including while
an earlier native rendered-feature query is pending. Selecting does not remount the
map or request the discovery feed again. Completing an in-flight initial load must
not fit the camera back to all trucks. Closing selection restores the loaded marker set.
Verify pure focus policy plus Android selection/close with a populated local feed.

## Explicit public/work area switching — approved October 6

Owner chose two areas: Marketplace and My workspace. Signed-in transport providers
see the current area in a consistent header switch, with both choices clearly
named. Each area keeps its short existing bottom navigation and separate navigation
history. Switching areas preserves the current child screen and unsaved in-memory
state; it is not logout, back-to-home or a session refresh. Returning to the market
preserves search/filter/selection state. Guests retain public browsing plus login;
admin/staff never receive a native operating workspace. Account identity changes
reset private workspace navigation/drafts. Existing external URLs remain valid.

Implementation uses the installed Expo Router JavaScript Tabs with two nested
Stack route groups; the area switch selects the parent group without selecting a
new child route. No new dependency or experimental headless navigation API.
Verify route classification, legacy links, four-language switch labels, Android
switch/return draft retention and Back; review new shell before release gates.

Refocus regression: GIVEN an edited Account details form, WHEN the provider visits
Marketplace and returns, THEN a fresh account response must not overwrite unsaved
name/phone values. An unchanged form can refresh; successful save clears its dirty
state. Different account identity remounts the workspace so drafts cannot cross
accounts. Validate actual device field values before and after the area switch.

Native map rendering must depend on signal data, selection, loading and camera
state, not on each unsubmitted search keystroke. Memoize the map with stable parent
inputs; private-access and query changes must still reset its data boundary.

## On-demand map inspection — October 6 owner revision

Follow FEAT-CAP-001's on-demand inspection contract on native as well: selection
shows permitted geometry and small information buttons, not a permanent truck
sheet. Truck/location/capacity/regular-service information share one compact
scroll-bounded map-edge card with the matching outline color and semantic title.
Closing that card keeps selection; a separate back control restores all trucks.
No hover panel, map remount, camera refit or discovery fetch when inspecting.
Selection/query/private-access changes clear stale information. Signal buttons use
actual rendered offset paths and avoid the selected truck and one another.

Owner clarification: information targets are small white speech bubbles with a
pointer toward their object and “…” inside, indicating more detail on activation.

Owner visual correction: move information controls away from the signal strokes;
the speech tails look conversational. Current preview uses small labeled controls
at the map's side with color accents and “…”; no speech tails or leader lines.
This replaces the anchored-bubble presentation above, preserving the exact same
on-demand shared-card contract. Keep controls clear of map zoom and the card,
including small screens. Visual approval remains outstanding.

## Selection exit and centered information modal — October 6 owner follow-up

GIVEN an already panned/zoomed or filtered capacity map, WHEN a visitor selects a
truck and then activates the X attached to its circle, THEN deselect the truck and
restore the pre-selection camera without clearing search, filters or result drafts.
Changing the selected truck must not overwrite that original camera; changing the
query/private identity must not restore a camera from a previous data scope.
A direct selected-truck link has no prior camera and may return to the initial map.

WHEN any truck/signal information target is activated, THEN show one modal centered
over the map with a light backdrop, signal-colored border and scrollable details.
Background map controls cannot receive touches/keyboard input while it is open.
X, backdrop or Escape/Android Back closes only the modal and preserves selection
and camera. Web focus is contained in the modal and returns to its trigger.
The attached selection-exit X remains a separate, accessible 44px target.
This supersedes the earlier bottom-edge detail card. Verify desktop/phone web and
native separately; owner review of side controls does not approve this new modal.

Modal content follows the owner's readability correction: ordinary details fit
without scrolling; only long records scroll within the available map height.
Show ordered route places with direction connectors, distinguish regular two-way
service from a current capacity route, show area boundary places as a set rather
than an itinerary, and separate update age from route names. Keep user-provided
place/profile labels unchanged and localize application explanations.

## Truck information composition — October 6 owner correction

GIVEN the selected truck information modal, WHEN it opens, THEN use an intentional
visual hierarchy: configuration illustration beside truck identity/status, clearly
identified transporter and driver with adjacent existing actions, grouped freshness
information, and compact entity-specific document summaries on web. Use available
native projection fields only; do not invent contact/review data or widen APIs.
Keep all existing profile/call/document actions and hidden-location safeguards.
Ordinary collapsed content should use horizontal space before requiring scrolling;
long names, translations and expanded evidence must wrap/scroll without clipping.
Preserve the centered modal, dismiss/return behavior and unchanged map camera.
Focused desktop/phone review plus native static checks precede owner visual review.

## Navigation simplification — October 7, implementation in progress

Given an active transporter or driver browses Marketplace or My workspace
Then both area names remain visible as directly selectable header controls.
Selecting the other area takes one tap without a choice modal, keeps each native
stack's position and drafts, and does not sign out or change authorization.

Given the mobile menu is opened
Then it contains supplementary actions only: Arrange transport, Language and
legal links (plus account setup when needed). Primary destinations are not
repeated. Language opens its existing separate selection panel. Support remains
reachable in the provider workspace header; guests receive no staff/workspace
controls. Each area retains at most five labeled primary destinations.

Given the web provider returns between Marketplace and My workspace
Then safe tab-local return URLs preserve the last eligible destination and applied
query in each area. Only an allowlisted local route can become a return target;
recipient codes, credentials and private data cannot be stored. Public camera
position is restored on return; private feed results are always authorized afresh.
Native unsaved forms remain mounted; web switching is page navigation and does
not imply arbitrary web forms remain mounted. Deep links and staff menus stay
compatible. No new dependency or backend permission change.

Research: [Android layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns?hl=en)
recommends three to five peer primary destinations and contextual secondary
controls; [Expo navigation](https://docs.expo.dev/router/basics/navigation/)
distinguishes navigating an existing stack from replacing it. The installed
SDK57 reference was checked; preserve the existing two-group Router design.

Evidence required: focused role tests, web URL safety/camera restoration and
actual desktop/phone/Expo preview switch-return. Owner visual review, full gates
and rollout are separate pending states.

Account grouping refinement: personal details contain the driver's photo and own
documents; transporter profile contains usual service and company documents.
Self-managed/owner-operator identity and driver license remain on their existing
authorized PROVIDER_PROFILE subject and appear in the personal document section;
company-driver evidence remains DRIVER. Grouping never migrates or duplicates it.
Security remains a separate expandable section. Company drivers
receive no business profile controls. Truck evidence stays on the truck; filtering
a document section must match authorized subject kinds, never reassign evidence.
Lazy sections remain mounted once opened so nested drafts survive collapse/switch.

October 7 owner review clarification: the driver's Home in My workspace is the
map, not Account settings. Self-managed drivers, owner-operators and company
drivers retain map-dominant Home with ready signal controls. Account remains its
own primary destination for personal/business settings. Verify actual Home and
area-switch return, rather than presenting Account screenshots as Home evidence.


## Browser raster cancellation defect — October 7

Given the browser map no longer needs an in-flight raster image during zoom,
resize, switching areas or teardown
When the corresponding request is aborted, even if the retained tile's aborted
flag is false
Then cancellation is handled as an unloaded tile, not a failed image or uncaught
console error/Expo overlay. Current needed tiles and map interactions continue.

Given a genuine tile/network/decode failure without cancellation
Then it remains a failure and existing map error feedback is retained. Do not
suppress console/global errors or disable tile cancellation as a workaround.

Any temporary browser dependency adapter must validate the exact installed
package/version/source hash and target only Loadgistic's mobile folder. It is
idempotent on reinstall, rejects unexpected code drift and is removed after an
upstream-compatible fix is reviewed. It does not affect MapLibre Native, Auth,
private data, settings or another Expo project. Prove negative/error behavior and
actual browser console/zoom/return, not just absence of pageerror events.

Recurrence acceptance: test real fetch response-body cancellation after headers
as well as a loader rejection. A synthetic fetch returning an in-memory Response
does not establish the browser body-stream cancellation contract. Require actual
new cancellation counts after the intended interaction, and collect unhandled
rejection plus console events without preventing or filtering them. Cached tiles
or earlier cancellations must not accidentally satisfy the reproducer.

During this unresolved local defect, a temporary localhost8084 development probe
may report only map-code and browser-function booleans, viewport size, error class
and event type. It must observe without preventing/suppressing exceptions, omit
coordinates, identities, tokens, request URLs and error bodies, and remove its
listeners on teardown. Remove the probe after the specific failure is verified.
If needed to identify the injected fetch observer, the probe may temporarily add
a read-through URL getter to public OSM tile Requests only. Return the original
URL and exact fetch promise; inspect only script caller filenames/extension IDs,
never request/response content. Restore the original fetch on the last teardown.
For this investigation only, a bounded read-through getter may observe access to
the native Promise.then method and report public caller script frames. Return
the exact original method, attach no promise handlers and restore its descriptor
on teardown; preserve any subsequently installed method instead of overwriting it.

Browser raster transport: given a browser has a fetch observer that creates an
unhandled side-promise for cancelled requests, map tiles may use MapLibre's scoped
custom-protocol port and XMLHttpRequest. Only public OSM tile URLs are allowed;
no proxy, new service, global fetch replacement, credential or native-map change.
Cancellation settles once as AbortError, including pre-send and mid-body abort;
listeners detach on completion. HTTP, network, timeout and decode errors retain
normal map feedback. Keep browser caching and return expiry headers, attribution,
map style and interaction. Test an intentionally broken recorder before/after,
desktop HiDPI driver Home and marketplace, and real success/failure feedback.
Rollback restores the original HTTPS raster style and removes only this port.


## Chat alert/read-receipt extension — October 7 (planned locally)

FEAT-NOT-001 controls existing-chat unread alerts, explicit visible-message Seen
cursors and actual assigned-agent joining. Fetching, prefetch/history or a hidden
screen is not a new read receipt; old Support timestamps remain historical only.
Keep Support/Brokerage scopes, guest capabilities, private files and staff-web-only
access unchanged. Sound/system delivery is opt-in; closed-app push is not implied
by polling. Local implementation/permission/device evidence and owner visual
approval are required before publication.

### Release acceptance: clean shared-source dependency resolution

Given a clean checkout with separate root and mobile lockfiles
When mobile CI validates imported pure contracts under `src/lib`
Then it installs the root's locked dependencies for those shared source files
And installs mobile dependencies from the mobile lockfile
And TypeScript and Node tests resolve the real validators without implicit-any fallbacks
And Metro continues to resolve native runtime validation from mobile's pinned Zod
And no server credential or web runtime is added to the Android artifact.

Verification: the mobile CI job's clean installs, type/lint/unit gates and actual
Android export/runtime dependency review. Root-only dependency availability on a
developer machine is not clean-install evidence.

## December 9 — Android background provider priority follow-up

References: BASE-SEC-001, BASE-DEP-001. This is source preparation for the existing
consented Tracking service, not a new background permission or release approval.

Given an authorized Android Tracking lease with the existing background consent\
When its native location service starts with GPS available and Wi-Fi/cell location unavailable\
Then request Expo High accuracy so the fused provider may use GPS\
And retain the 120-second sampling minimum, zero deferred buffering, distance zero,
600-second accepted-upload cooldown, obscured privacy radius and original fix timestamp\
And consent loss, lease revocation, sign-out and late-result fences keep their existing behavior.

Given the same task starts on iOS\
Then retain Balanced accuracy and its existing sampling and deferred-update options.

Verification: `apps/mobile/tests/background-task-reporting.test.mjs` exercises real
native startup options and existing report/consent/stop contracts; lifecycle and
privacy tests cover the unchanged adjacent boundaries. Native priority is a request,
not a GPS delivery guarantee. Installed future-build GPS-only background readback
and physical rural/battery/OEM checks remain required before claiming device behavior.
Rollback is the prior Android Balanced request through a separately approved app
release; no migration, hosted setting or production-data rollback is introduced.

## January 1 · Dispatch signals on the map

A user opening Dispatch can compare the same approved information on
markers, in the vehicle list, on the selected vehicle and in Assign shipment.
For an individual marker in a pickup group, show a parcel with the reported
visit count, including zero. In a depot group, show the depot stage. Show a
question mark for a missing answer. The map key explains each symbol.
Keep the location source and the accessible description. Leave percentage
badges on freight markers. Never give a cluster one vehicle's answer.
Selecting a vehicle or group must not reset its reported information.

Use the server deadline for the last eligible reading. Test a PostgreSQL
timestamp with six fractional digits and a foreground return after expiry.
An expired update must not imply the driver has room for another pickup.
