# Public experience and readiness review — December 13, 2026

This extends the unreleased December 12 clarity/About work on
`fix/clarity-workflow-review-20261212`, from main `5cd7025e`.
Local implementation and qualification are complete. This is an unreleased
source candidate; no new signed Android artifact or production change was made.

The owner requested polished sign-in, credible graphics with ordinary cargo
vehicles for the pilot market, useful public-page structure, and checks of
performance, bugs, language and user experience. They then identified the phone
map's selected/list panel as obstructive and requested choice-based access.
All earlier changes stay in this candidate; none is silently replaced or dropped.

## Included work and evidence

- Sign-in retains the actual email/code, error/reset, private continuation and
  reviewer access paths. It uses the existing palette and translated strings;
  no decorative image crowds the phone form.
- Shared artwork uses a conventional cab-over 4×2 stake-body vehicle. The new
  scene has coherent closed panels, a secured tarp and two people using correctly
  oriented devices. No invented dashboard, activity metrics or verification is
  depicted. Full-size and rendered-crop inspections are separate requirements.
- Public-page review keeps the product maps as their own showcase, keeps Tracking
  access focused, and treats legal reading as purposeful content. Photos are not
  added simply to fill every page.
- Phone map/results work preserves actual search/filter/cursor semantics, nested
  context and camera, with focused results/details by choice. Idle lists were
  already hidden; selected and expanded panels caused the observed space loss.
- Directory query work is based on an actual installed-plan bottleneck. Migration
  347 materializes the cheap existing candidate predicates before calling the
  unchanged identity/authority helper, with all page/alias/visibility/security
  equivalence checks retained.

Migration 347's local apply, exact inverse/reapply and three-page equivalence
passed. Both scripts set timeouts before taking their advisory lock: separate
contention checks failed safely with SQLSTATE `55P03` after about 5.18 seconds,
left the installed function and permissions unchanged, and released the owned
holder. The measured identity-helper work fell from 1,248 calls to 42 for the
same 30-provider result. See
`.local/readiness-performance-20261213/347-local-qualification.json` and
`347-bounded-lock-qualification.json`.

The broad browser run exposed a test teardown problem after its original
30-second whole-journey deadline. Valid BUSINESS verification and workspace
creation had succeeded; the canonical return was still compiling. The original
desktop and 320px journeys passed with a named 90-second total budget and
unchanged endpoint assertions. Wrong-code recovery explicitly retains BUSINESS
and its continuation. Test-owned actors are journaled before UI work, and
cleanup runs even when the browser has already closed. The failed-run and
replay accounts were each verified absent. No application authentication change
was made for this finding; see
`.local/readiness-20261213/launch-entry-recovery/DIAGNOSIS.json`.

The next browser batch passed ten cases before a native phone filter journey
waited for the retired **Close transporter search** label. Its call log preserves
the old locator even though the source was subsequently corrected. The current
phone action is **Back to map**. All remaining uses were audited by actual
viewport and runtime: preserve the desktop label, the phone return action, and
the separate selected-vehicle exit. Focused replay and the remaining batch are
recorded separately; completed unchanged cases are reused instead of rerunning
the whole suite after each repair.

The third batch passed another 35 cases with one intentional project skip before
an old smoke assertion still looked for visitor location inside Search. That
case is reconciled with the same actual map/search boundary, including phone
focus isolation and the unchanged vehicle-filter and bounded-page checks.
Its failed invocation remains in `affected-browser-r3.log`; subsequent exact
replay and the remaining descriptions are counted separately.

Later bounded batches exposed two more old legend expectations: numbered generic
Planned route and the driver key's former marker suffix. The complete changed
copy audit compared 516 literals in 52 runtime files against 284 E2E/native files;
positive expectations were reviewed separately from retained historical names
and negative tests. Original phone/desktop legend and driver-location pairs
passed without raising their time limits or dropping paint, privacy, save or
camera assertions. The driver case now journals exact owned fixtures and checks
Auth absence plus six related record groups after cleanup. See
`.local/readiness-20261213/legend-maintenance-audit.json` and
`changed-label-audit/`. The remaining batch collects at most three unexpected
cases before diagnosis; retries remain zero and every unexpected case must be
resolved before qualification.

## Actual visual and interaction evidence

- Sign-in used real local Mailpit codes on web desktop/phone and Expo web.
  Wrong-code feedback, valid-code continuation, reviewer access and exact
  fixture cleanup were checked. The four-language 320px email/code layouts and
  their touch targets are recorded in `.local/sign-in-20261213/ACTUAL-OUTCOME.md`.
  Its supplemental Expo script initially expected the wrong rejection status;
  the preserved receipt and API regression establish the actual correct `401`.
- The compact Directory selection, explicit Results/Details tasks, filtered
  returns and map camera were exercised on web and Expo at 320/390px and wide
  layouts. Four-language fit and the map-only location permission/retry states
  are recorded in `.local/clarity-review-20261213/map-choice-handoff.json`.
- A peer caught keyboard access to covered Dispatch map controls. Phone-only
  isolation now keeps those controls out of the interaction/accessibility
  tree; closing Search restores focus and the same mounted map. Actual web and
  Expo phone/wide checks passed, with 49 focused tests. See
  `.local/clarity-review-20261213/search-a11y-after.actual.json`.
- The final Expo Directory Results probe found the same web-only gap: native
  accessibility props plus opacity did not hide covered zoom controls from
  keyboard navigation. The existing canvas wrapper receives explicit web
  accessibility/inert isolation, keeping its native props, pointer behavior
  and mounted camera. The actual before/after and four focused return journeys
  passed; the final explicit-handler Chrome replay also passed. See
  `.local/clarity-review-20261213/DIRECTORY_FINAL_A11Y_MAINTENANCE.actual.json`.
- A subsequent selected-vehicle return test exposed a real overlap introduced
  by moving visitor location onto the map: its button covered the compact
  vehicle exit. The saved image suggested it; a bounded action trace confirmed
  the location SVG intercepted the click. Host CPU contention was observed
  separately and was not the cause of this interception. The correction keeps
  viewer-location exploration controls out of vehicle inspection, retaining
  their state for the return. The original exit test must verify the actual
  hit target, as viewport and bounding-box assertions alone missed the overlap.
  The timed-out fixture and the traced fixture were each independently cleaned
  with exact ownership checks. Corrected phone/desktop camera cases and
  granted/denied selection-return cases passed 4/4 in 38.8 seconds, including
  the real hit-owner assertion and two camera-return cycles. New fixture
  journals confirm cleanup. See
  `.local/clarity-review-20261213/selected-visitor-task-final-e2e.log`.
- Install, Android beta entry and Tracking were checked after each language
  had actually settled, in English, Amharic, Afaan Oromo and Somali at 320px.
  The browser-install prompt/dismiss/installed events were simulated, not an
  OS installation. The beta form rejected a non-Gmail address without sending
  a request. Receipts: `.local/readiness-20261213/public-after/`.
- Root and a peer inspected the full v2 artwork and actual signup/About crops.
  Genuine verified signup reached `/apply`: the tall desktop crop shows the
  vehicle, while the phone keeps the form alone. A public profile's existing
  image-error fallback was exercised by aborting only its poster request; the
  v2 fallback keeps both people and the vehicle visible. Featured was inspected
  at 1440/390px with working profile actions. Its current gradient board does
  not use the legacy photo selector, so the unused attempted conversion was
  removed. The setup-crop run's cleanup permission failure is retained; an
  independent exact-actor cleanup verified all actor/profile/intent/consent
  records absent. Receipts: `.local/readiness-20261213/graphics-crops-results/`
  and `apply-crops-results/`. These are illustrative graphics, not real customer
  footage or certified vehicle engineering.
- Actual setup review found a redundant guest Sign in action after verified
  identity. Only the already-guarded `/apply` page opts out of that guest action;
  public guest and active-account headers keep their defaults. Twenty-four
  focused renderer/guard cases passed, and a genuine email-code/username journey
  reached the corrected setup at 1440/390px. No workspace was submitted. Exact
  actor/profile/consent/intent/provider/business/fleet/audit absence readback
  passed. See `.local/readiness-20261213/apply-header-after-results/`.

## Finding that was ruled out

A mocked adapter scan with 375 ordinary records suggested approved examples
could fall beyond a 25-page limit. The installed SQL already restricts candidates
to trusted examples before paging. This mock did not model the actual contract;
no schema or adapter repair is made for it. Preserve the distinction between a
hypothesis, a source inference and a reproduced defect.

## Evidence and limits

Working evidence is under `.local/readiness-20261213/`,
`.local/readiness-performance-20261213/`, `.local/sign-in-20261213/` and
`.local/clarity-review-20261213/`. Local PostgreSQL/HTTP timings do not establish
a hosted concurrency limit. Browser/Expo presentation checks do not prove a new
installed Android binary, phone background behavior or fluent-speaker approval.
No production account, setting, schema, simulator lifecycle, release or store
listing is changed in this task. The last confirmed hosted schema is 345;
local migrations and this candidate are tracked separately. This local task
does not claim a new production readback.


## Completed local qualification

| Check | Actual result |
| --- | --- |
| Selected browser matrix | 166 project/title instances covered: 163 passed, 3 intentional project skips; zero automatic retries. Completed unchanged cases plus exact repair replays, not one green full invocation. |
| Final Directory isolation/return | Actual Chrome at 320px before/after, exact final handler replay, four focused browser journeys and eighteen pure checks passed. |
| Root tests | 2,270 passed, zero skipped in `root-quality-final-r2.log`. |
| Root static/type gates | Spec, source and workflow checks passed. Strict typing passed after a test-only HTMLElement annotation correction; the web build checked types again. |
| Mobile | 789/789 passed, zero skips; final strict typing and lint passed. |
| Native translations | 1,090/1,090 explicit messages covered; dynamic wording still requires human review. |
| Web compilation | Production-mode compilation and 189 static pages passed; non-blocking CSS prefixer/cache warnings retained. |
| Local examples | 143 active managed vehicles have their generation's latest reports, at most one stored future route, and a second normal startup wrote nothing. |
| Standalone HTTP probe | 9 requests including health; 4 Directory and 4 Capacity reads all 200 with valid schemas, no 429; maximum concurrency 3, no retries. |

The first complete root test invocation failed seven existing native polling
cases because its harness did not provide the newly used screen-size hook.
Adding the normal phone-dimensions port retained all request/privacy assertions;
the exact 40-case file passed. The next whole unit run passed 2,270/2,270, then
strict typing found one implicit-any parameter in an E2E callback. Its final
change is only an erased TypeScript annotation. The strict type replay passed;
unchanged unit cases were not run a third time. Do not describe either original
`npm run quality` invocation as exit 0. All of its component gates are qualified,
and final static checks are recorded separately.

Mobile lint required the existing Back action to be expressed directly as a
Pressable event handler, rather than passing its ref-using callback through a
render helper. The UI and pressed styles are equivalent. Final lint/types,
the actual Chrome map/filter/nested-return probe and the full 789-case mobile
suite passed after that change. No lint rule was disabled.

The final example generation is
`dev-2026-12-13-9bb151a8e019c40909684c66`, anchored at
`2026-12-13T19:38:32.062Z`. Independent readback confirms 143 generation receipts,
143 active vehicles, 143 matching latest reports and no more than one stored
future route. Real device observations, proof history, account grants and
intentional Off Duty states retain their existing safeguards. This did not
restart a capacity or marketplace simulator.

The generated standalone server was used for the final anonymous probe after
an unused `next start` attempt printed its standalone-mode warning; no probe
requests were made to the unused process. Descriptive medians were 891.4ms for
Directory and 337.4ms for Capacity across four mixed samples each. These tiny
local samples do not establish a hosted percentile, throughput, cost or
hundreds-of-users guarantee. The earlier structural query equivalence and
helper-call reduction remain the performance repair evidence.

Before compilation, 13 registered worktrees were inspected. The twelve
historical worktrees were clean; all current uncommitted work is in this
candidate. No new local-ref commit was dated December 12 or later. No remote
fetch, historical reset/merge, artifact deletion or production reconciliation
was inferred from that local inventory. Older release decisions remain dated
history; fetch and bind the exact source/artifact when a new release is requested.

Owned browsers, Expo on 8084 and temporary compiled server on 3101 were closed. The existing
local preview remains at `http://127.0.0.1:3100` with its local database.
Other projects and their emulators were left to their owners. Generated Next
TypeScript metadata is restored to the pre-task snapshot.

The final receipt and per-file hashes are in
`.local/readiness-20261213/FINAL_REVIEW.json`; browser union evidence is in
`browser-matrix-completion.json`. Raw failed attempts, focused replays and their
fixture cleanup evidence are retained. No GitHub CI, push/merge, hosted schema
or example write, store listing change, signed Android build or deployment
occurred in this cohort. The last confirmed released baseline remains separate
from this local candidate. Installed Android and fluent-speaker pilot acceptance
are not claimed by browser/Expo source qualification.


Final local control readback confirms schema 347 and all seven nonlocation
controls off. GPS/phone policy was not changed (the separate local hosted-motion
control is also off); no emulator was started by this task. After refresh, the
normal 3100 preview passed a six-frame desktop/320px check with actual decoded
map tiles and settled animation, selected provider/vehicle and current-route
details. The first quick capture was too early for Directory tiles; it is
superseded by `final-seeded-preview-settled/`, whose painted frames were inspected.
Temporary browsers closed after that check. Final `npm run check` passed:
974 source files, 42 CSS Modules and 147 operational scripts; whitespace and
original Next metadata checks were clean.
