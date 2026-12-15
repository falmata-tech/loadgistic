# Driver, fleet, Capacity and Tracking copy review — December 13

This is the operation-surface part of the unreleased text and visual review.
It extends the previously qualified local candidate; it does not authorize a
push, signed build, hosted change or release.

## Scope and evidence boundaries

The local source inventory records 117 route/component files, 2,718 literal
occurrences and 1,216 unique multiword candidates. This is a discovery inventory:
it includes class names, protocol strings, shared surfaces and retired renderers.
It is not a count of distinct visible labels or completed visual checks.

Reachable driver Home, owner fleet/vehicle details, current and planned capacity,
preferred route/area, location-source/privacy, current-trip photos, provider
Tracking, document submission and lifecycle controls were reviewed against the
current feature contracts. Public Directory/profile display, shared navigation,
catalog integration, business/staff workspaces and common email/errors have
separate owners in the same review.

The old anonymous provider vehicle board, manual-location editor,
NetworkCoverage, ShipmentForm, ShipmentTrackingControls and TrackingPartyForm
have no current production caller found in source. `/app/shipments`, its create
route and `/app/capacity` redirect to current workspaces. Their historical copy
was classified rather than rewritten or presented as a current feature.

## Corrections

- Future-route summaries say **Estimated space available**, calculated from the
  transporter's estimated space taken. Unknown, 0% and 100% remain distinct.
  The UI no longer presents these estimates as confirmed bookings or loaded
  freight. Numeric fields, wire keys, route limits and permissions are unchanged.
- The planned-route task gives the current route a compact endpoint summary and
  its existing Edit/Continue action. Its full stops remain in Current capacity
  and on the map. The planned route keeps its full ordered stops, schedule,
  estimate and actions.
- Web planned readers use the same time summary as native. A historical
  departure-only or arrival-only record no longer incorrectly says no dates
  were provided. New dated plans still require both times, or neither.
- The planned-route start uses the same **Shipments accepted** choices as the
  current-capacity editor, retaining FTL/PTL/BOTH values. At 320 pixels,
  wrapping radio choices replace a clipped HTML select. The start task uses
  compact endpoints and its existing schedule; Cancel returns to the full route.
- Private-sharing help identifies private capacity and location updates. It no
  longer claims that the vehicle's basic public listing is invisible.
- Capacity location-source editors call the deliberate obscuring distance
  **Location privacy radius**, keeping it distinct from device accuracy.
- Restricted-driver actions say **Go On Duty** and **Go Off Duty**, keeping work
  duty distinct from Empty/Partial/Full space. Recovery guidance uses the same
  duty terminology.
- Generic document tasks say **Submit document**, **Document type** and
  **Document file**, with a subject-neutral name placeholder. A nested document
  form does not repeat its dialog heading or add a second padded card inside
  the bounded dialog. Standalone forms retain their frame. Submission still means awaiting
  review; approval, optional transporter identification and additional-vehicle
  authority remain separate.
- Native vehicle creation says **Plate number**; the web profile editor says
  **Username** rather than Handle. Existing account names and saved identifiers
  remain untouched.
- Lifecycle confirmations are complete translatable sentences. Legacy sharing
  recovery names current controls rather than a retired Private Network picker;
  the empty sharing state points to Manage partners.
- Browser shipment-camera validation uses the same fresh-photo wording as
  native, without implying that the supported web camera needs an app install.

## Focused verification

The four selected root suites passed 71 cases after reconciling stale label
assertions. The first invocation reported three stale-label failures; it was
not counted as a pass. The four selected native suites passed 104 cases.
After shared accepted-shipment choices were reused, the affected root planning
suites passed 15 cases and native planning recovery passed 9 cases again.

These checks cover estimate interpretation, optional-time presentation, current
versus preferred coverage, exact driver/vehicle scope, unknown-write recovery,
permission denial, draft retention, document meaning and return behavior.
They do not replace browser or installed-device evidence.

The before review captured populated independent and fleet-driver Home and
focused dialogs at 1,440 and 320 CSS pixels. The fleet-driver planned reader
showed the duplicated full current itinerary that prompted the compact context
change. The initial temporary capture harness also stopped at two incorrect
phone navigation assumptions; those child views were not qualified by that
run. Saved screenshots of a Loading state are retained as loading evidence,
not as completed-record evidence.

The after review exercised populated fleet-driver planned-route readers and
cancel-only start tasks at 1,440 pixels in English and 320 pixels in English,
Amharic, Afaan Oromo and Somali. It verified future-estimate values against the
actual authorized trip-plan response and confirmed current context does not
repeat its full itinerary. Selected-partner privacy help and the location
privacy editor were checked separately. Initial preserved after frames are
recorded in `actual-r2-before-radio-fix.json`; revised start frames record the
actual wrapping-radio repair. The two failed temporary runs are retained:
one used a label locator that included select options; another found the actual
clipped selected shipment caption that prompted the repair.

The Expo web preview was then used for fleet-driver planned-route reading,
start draft selection and Cancel, and private-sharing dialogs in all four
languages at 320 pixels, plus the English location privacy editor. These are
web-rendered native components, not installed Android results. The native owner
probe initially stopped at a failed mandatory content-policy read. The public/auth
review owner repaired and verified that recovery path, then qualified the same
owner through Add vehicle, visible Plate number and Cancel. No consent was bypassed,
no vehicle was created and no route was started. The browser network record
contains no product POST writes outside ordinary local authentication.

The actual narrow document dialog showed duplicate card padding. Its embedded
presentation was corrected without changing fields, submission or standalone
layout. The first fixed four-locale replay passed field checks but its screenshots
still exposed long selected document captions clipped by native selects.
Embedded document types therefore use full wrapping choices, with a static
wrapped value when only one type is eligible. Canonical FormData and conditional
expiry/vehicle fields retain their existing semantics.
A first replay's width expectation was overly strict (244 pixels observed
versus a >245-pixel harness threshold); that is retained as a test assumption,
not a product regression. The 33-case provider-owner suite passed after the
embedded presentation and eligible-type regression. A disposable owned provider
and vehicle then verified three eligible types, a changed radio selection,
one canonical FormData verificationType, Cancel and unchanged verification
records in all four languages. Exact fixture cleanup and absence readback passed.
The first radio screenshots exposed an inherited global input width rule;
a dedicated scoped 18-pixel radio reset fixed it. The final four-locale
320-pixel replay passed and every final frame was visually opened: complete
document-type labels wrap beside compact radios, and the fixed Cancel action
remains reachable. Longer forms retain bounded task scrolling. Their actual
FormData contains exactly one selected eligible verificationType. No document
submission or upload was performed, and all owned fixture records were removed
with absence readback. Peer review also removed a redundant single-subject
selector in embedded forms: its full identity and type now wrap as static
context, while multi-subject and standalone forms retain their selectors. A
final actual Oromo 320-pixel replay confirmed the full vehicle number, three
eligible choices, one canonical type field and Cancel without writes; its own
fixture was removed and absence verified. The final provider-owner suite
passed 33 cases, including unchanged hidden subject scope. The final wrapping-radio planning suites passed
16 root and 10 native cases.

The fleet-driver device observation retains its older genuine GPS timestamp.
The parent review confirmed it is selected device evidence deliberately
preserved by example refreshing, rather than a failed fresh capacity report.
This review does not manufacture a recent hardware observation.

## Localization and remaining acceptance

The exact operation old/new message packet includes context and proposed
Amharic, Afaan Oromo and Somali wording. A separate 80-message packet covers
hidden common errors (source inventory rows 80–159), including precise numeric,
permission, privacy and retry distinctions. Catalogs are integrated centrally. Another 42-message direct-API packet and
a 26-message API success/recovery packet preserve complete permission, lifecycle,
invitation, capacity-sharing and retry consequences.

Machine/editorial translation and a fitting layout do not establish fluent
speaker acceptance. This review starts no emulator and makes no new claims
about Android camera permission, background reporting, push delivery or physical
tracker behavior. Those capabilities require the appropriate installed artifact
and device evidence if changed in a later release.

Local evidence:

- `.local/text-visual-audit-20261213/operations-source-inventory.json`
- `.local/text-visual-audit-20261213/operations-copy-proposals.json`
- `.local/text-visual-audit-20261213/operations-web-focused.log`
- `.local/text-visual-audit-20261213/operations-native-focused.log`
- `.local/text-visual-audit-20261213/operations-planning-final.log`
- `.local/text-visual-audit-20261213/operations-native-planning-final.log`
- `.local/text-visual-audit-20261213/operations-before/`
- `.local/full-experience-20261213/errors-operations.json`

Additional local after evidence:

- `.local/text-visual-audit-20261213/operations-after/actual.json`
- `.local/text-visual-audit-20261213/operations-after/final-document-native.actual.json`
- `.local/text-visual-audit-20261213/operations-after/`
- `.local/text-visual-audit-20261213/operations-document-final-test-r3.log`
- `.local/text-visual-audit-20261213/operations-final-radio-sized-run.log`
- `.local/text-visual-audit-20261213/operations-after/document-owned-fixture.json`
- `.local/native-consent-recovery-20261213/owner-add-vehicle-320.png`
- `.local/text-visual-audit-20261213/operations-planning-radio-final.log`
- `.local/text-visual-audit-20261213/operations-native-planning-radio-final.log`
- `.local/full-experience-20261213/api-operations.json`
- `.local/full-experience-20261213/api-success-operations.json`

Final single-subject replay: `.local/text-visual-audit-20261213/operations-final-static-subject-run.log`
and `.local/text-visual-audit-20261213/operations-document-static-subject-test.log`.
