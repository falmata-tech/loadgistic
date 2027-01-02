# Feature and verification index

Use this index to find a contract, then read only its relevant implementation and
tests. [PROGRESS](../docs/PROGRESS.md) owns the active checklist and current release
state; the [product brief](../docs/PRODUCT_MASTER_PROMPT.md) owns product narrative.
The [preserved detailed record](../docs/TRACEABILITY_HISTORY_20261020.md) retains all
previous evidence, dates and limitations. Its older “pending” or “passed” statements
are historical, not the status of today's source or hosted release.

## Current audit evidence

- January 1 · [Example route filtering](features/FEAT-MKT-001.md#vehicle-filters-for-sample-routes).
  [Migration 441](../supabase/migrations/441_example_route_vehicle_filter.sql),
  [configuration and visibility](../tests/sql/provider-publication-owner-scope.sql)
  and [the unscoped timing gate](../scripts/market-scale-audit.mjs).

- January 1 · [Private plans and partner access](features/FEAT-CON-001.md).
  [Group choices](../tests/dispatch-groups.test.mjs),
  [shift authorization](../tests/fleet-shifts.test.mjs),
  [browser decisions](../tests/e2e/logistics-experience.spec.ts),
  [mobile decisions](../tests/e2e/mobile-private-entry.spec.ts)
  and [pilot guide](../docs/operations/DISPATCH_PILOT.md#plan-a-shift-across-transporters).
  Migrations 439 and 440 were tested locally.

- December 13 full text/visual extension: [scope and actual evidence](../docs/operations/FULL_EXPERIENCE_AUDIT_20261213.md).
  Corrective-feedback coverage is guarded by
  [localized feedback tests](../tests/localized-feedback-coverage.test.mjs).
  Username length/paste boundaries are covered by
  [input tests](../tests/username-input.test.mjs) and
  [actual browser Cancel/readback](../tests/e2e/username-paste.spec.ts).
  Native policy failure/retry and stale-actor handling are covered by
  [native consent tests](../apps/mobile/tests/content-policy-recovery.test.mjs).
  See the review for actual web/Expo tasks, source inventory and device limits;
  the earlier release approvals do not authorize this local extension.

- November 23 cluster navigation and profile alignment (FEAT-CAP-001,
  FEAT-MOB-001, FEAT-MKT-001, FEAT-PRV-001): the local review and remaining
  gates are in [PROGRESS](../docs/PROGRESS.md#november-23-cluster-zoom-and-provider-profiles).
  Focused browser coverage is in [cluster picker](../tests/e2e/capacity-cluster-picker.spec.ts)
  and [provider profile return](../tests/e2e/public-profile-cleanup.spec.ts).
  Native camera and picker behavior use [selected truck exit](../apps/mobile/tests/selected-truck-exit.test.mjs)
  and [camera stability](../apps/mobile/tests/capacity-map-stability.test.mjs).

- November 12 housekeeping (BASE-DEP-001 / FEAT-SEC-001 / FEAT-CON-001 /
  FEAT-FTR-001): [PROGRESS](../docs/PROGRESS.md) records fresh 1,334 root and 424
  mobile tests, types/lint, 802 strict translations, workflow validation and the
  optimized web build. Hosted ledger has219 entries through 220; live public
  Chrome tasks and pipeline/branch-rule readbacks are separately bounded.
  Full local Supabase/SQL/E2E and installed-phone acceptance remain unqualified
  in this environment. No application/schema/security setting changed.

- BASE-DEP-001 / FEAT-NOT-001 scheduler consolidation: main c926092 has successful
  [16-job CI43119585046](https://github.com/falmata-tech/loadgistic/actions/runs/43119585046).
  Netlify's manual scheduler deploy6af4f16a16aab2cef815c573 is independently
  Published / Production, titled886691b. The intervening Git changes are docs
  and an E2E selector, with no application/runtime-input change; hosted ZIP bytes
  were not independently compared. Automatic Git builds fail secret scanning
  despite auto publishing being ON; see NR-75 and the release runbook. No measured
  live cost reduction is claimed. Due-minute and HMAC dispatch contracts remain
  in [netlify-schedule.test.mjs](../tests/netlify-schedule.test.mjs).

## Historical implementation evidence — dates and candidate limits retained

The entries below retain the evidence available when written, including failed
attempts and local-only receipts. Later integration, hosted-ledger and published
web readbacks above supersede their earlier rollout-pending labels. They do not
convert browser/emulator results into installed-phone proof.

- FEAT-CAP-001 adjacent map-signal inspection: [the focused browser workflow](../tests/e2e/map-shared-segment.spec.ts)
  now measures actual route movement while panning and checks that consecutive
  Planned route/Preferred route inspections leave the camera unchanged,
  followed by working background double-click zoom. Six repeated desktop/phone
  browser runs and an installed-Chrome desktop/phone run passed locally on
  November 11; desktop and phone captures are in
  `.local/map-gesture-review/`. The changed touch-coordinate guard passed an additional phone
  run. Full same-source CI is still required; no deployed behavior is claimed.

- FEAT-UIX/MOB/CAP-001 work-first Home and Planned/Preferred presentation:
  current-source Chrome covers fleet-only/driving owners, ordinary sign-in/root,
  selected-tab continuity and work return from Network/deep vehicle records.
  Desktop1280, phone web320/390 and Expo's driving-owner three-tab en/am/om fit
  pass. Translated Fleet action/location geometry, focused open/Cancel, selected
  map and visible profile facts pass with saved facts/actor flags unchanged for
  that review. Source hashes, captures, withdrawn harness claims and limits:
  `.local/broker-capacity-resume-20261026/terminal-browser-handoff.json`.
  Renderer regressions cover geometry combinations, hidden coverage and fitting
  without inventing a reported position; actual actors had reported locations.
  Admin labels have source/test evidence only.

  R6 root JS/type quality1300/1300 passes69.710s:
  `.local/launch-experience-20261026/gates/work-first-planned-r6-root-gates.json`.
  Required CI validation now executes the three new discovery parity SQL suites;
  `ci-browser-gate.test.mjs` proves registration and rollback, red before/green
  after, with33 focused tests passing. Workflow lint passes108 scripts/actionlint;
  ShellCheck is unavailable. Native R3 types9.441s, lint7.177s, tests412/412,
  strict translations784/784 and Android JavaScript export53.898s pass in
  `work-first-planned-r3-native-gates.json` beside it. R3 pinned1,856 inputs and
  digest24b0d45ea329d03bc6cf186349f3c135027ee37955478ffeaa34418ca64d035d.
  R4 additionally inventories two existing workflow files; the only shared-input
  differences are the CI regression and generated local Next type include.
  Native executable inputs remain unchanged.
  R4's exact-head CI40408008712 passed mobile but stopped at the stale fixture
  vehicle-badge assertion before browser execution. The verifier-only repair
  requires all three current categories; three regressions fail before/pass
  after, and33 focused tests pass. The actual read-only14-row API reproduction
  is `.local/launch-experience-20261026/ci-fixture-authority-repair-api.json`;
  the exact old guard fails and the current assertion passes without writes.
  `ci-fixture-authority-repair-plan.json` there preserves diagnosis and limits.
  CI40410314142 then passed the preceding11 setup verifiers before the last
  platform-admin Featured save rejected its obsolete morning configuration.
  Current local/pilot fixture preparation and that verifier share the actual
  schedule defaults/validator through `managedFixtureFeaturedSchedule`.
  The red/green regression and all1..8 ten-minute-minimum evening schedules pass
  with41 focused tests. `ci-featured-fixture-repair-plan.json` in the same release
  folder records scope and limits; no importer was run against hosted services.
  CI40412255361 passed complete fresh setup and mobile before the SQL batch
  reached a retired employee-name expectation. Earlier R4/R5 receipts are
  preserved; native/build application inputs remain unchanged.

- BASE-DEP/CAP/MKT-001 current-contract SQL regression audit:
  `.local/ci-sql-audit-20261026/batch-results.json` records all97 required suites
  against a clone prepared with exact212–217 sources:94 pass, two stale search
  assertions and one clone-only PostGIS service-role read-permission difference.
  All97 full row/function/ACL/relation rollback checks are exact. The repaired
  metadata test passes1.374s; the current-reference profile test passes74.974s
  after deduplicating repeated caller-producer scans. Its first caller-fixture
  revision timed out at the unchanged120s bound; that failed result is preserved.
  Current references retain account-only/whole-offer semantics, full JSON/count/
  order/pages/docs and actual producer-generated internal inputs. Independent
  account-name/handle/manager-first-name positives and unique employee-name
  negatives retain authorized vehicle-driver details. No application function,
  permission, dataset or performance gate changed. Clone data is older than CI;
  the PostGIS check remains required there. Only two SQL files differ from R6's
  source inventory, so its unchanged JS/type/build evidence is reused alongside
  current static/spec checks and these real SQL reruns; new exact-head CI remains
  required. Backup/source/authority and individual failures stay protected in
  the same audit directory.
  Current web build passes87.644s with unchanged inputs/metadata restored:
  `.local/provider-home-entry-20261026/work-first-planned-web-build-r2.json`.
  The compiled preview is pinned by `work-first-planned-web-r2-installed.json`
  beside it, build`qoJzaaesAJxvw5uWFzgIU`, localAPI55321/TLS3443.
  The earlier483.747s type-phase build timeout is retained, not a passed build.
  Local Android APK/AAB build passes153.803s: version1.2.0/code10, arm64/x86_64,
  production API target, existing development/debug certificate only,565 runtime
  inputs unchanged. Receipt:
  `.local/launch-experience-20261026/android-final/build-receipt.json`.
  Static permissions/signature, two-ABI/16KB structure, identical Hermes bundle
  and known-secret-marker checks pass in `archive-qualification.json` beside it.
  The build pins its original worktree input hashes. The exact-byte installed
  emulator renders populated anonymous Capacity; repeated Android System UI ANRs
  block the first Filter tap after one Wait recovery. The owned AVD is stopped.
  `.local/launch-experience-20261026/android-final/standalone-smoke-a577819e/result.json`
  preserves that partial result; filters/details/Featured/hardware Back and
  authenticated production-backend acceptance remain unqualified. No product
  crash diagnosis follows from the system dialog. Source-commit equivalence is
  in `work-first-commit-artifact-equivalence.json` under the same release folder.
  No upload key, full installed acceptance, current exact-head CI or Play
  readiness is claimed.
  Relevant source/UI tests include `provider-home-entry.test.mjs`,
  `provider-home-tabs-helper.ts`, `provider-owner-fleet.spec.ts`,
  `truck-regular-editors.test.mjs` and `public-profile-cleanup.spec.ts` in their
  existing native/root/E2E directories. Current Android artifact qualification,
  exact-source CI, signing and hosted delivery remain separate.

- FEAT-SIM/GPS-001 local runtime restart: existing ten-target motion runner has
  accepted GPS fixes and advancing phone/GPS timestamps;9GPS+1phone capacities
  are fresh. The normal marketplace supervisor reached8healthy ticks after
  five-control activation and reviewed empty-backlog checkpoint recovery.
  All22 reviewed historical jobs and scope/permissions stayed intact. No
  Capacity/sharing job was due during this finite one-hour sample; next Capacity
  is October27 08:00UTC and needs a later active worker. Hosted recurrence is
  unqualified. Runtime proof:
  `.local/provider-home-entry-20261026/local-demo-runtime-qualified.json`;
  activation/rehearsal/checkpoint history: `.local/demo-world-startup-20261026/`.
  Normal status/restart limits are in
  [the local operator guide](../docs/operations/DEMO-WORLD-LOCAL-SUPERVISOR.md).

- FEAT-MOB/CAP-001 localized freshness:50 focused actual-renderer tests pass,
  including12 am/om days/unavailable cases. Protected source/test proof:
  `.local/native-freshness-20261026/source-result.json`. Actual web am/om320/390
  qualifies Planned/location dialogs, vehicle and profile ages4/4; Expo qualifies
  Map/Location/Vehicle4/4 in `actual-web.json` and `actual-expo.json` there.
  Expo's earlier profile captures are withdrawn. Only direct Oromo320 profile
  proof against its own returned DTO is qualified in
  `actual-expo-profile-terminal.json`; other profile neighbors retain renderer/
  source evidence. All contexts closed with no Auth/business writes or runtime
  errors in these final reviews. No real hidden Preferred Area row existed, so
  its geometry-aware web-caption correction has11 renderer regressions only.

- FEAT-CAP/GEO-001 local discovery/profile parity and performance:
  migrations214/215/216 and producer-only217 are installed locally. The217
  addendum in FEAT-CAP-001 owns22 PUBLIC dispatcher/fast checks, whole-offer/
  non-geographic AND/privacy negatives, complete account-JSON parity, exact
  recovery and the unchanged5,000-record gate. Final source-bound handoff:
  `.local/capacity-offers217/final-local-qualification-handoff.json`.
  `postcheck-only-run/receipt.json` there passes36.716s; the complete canonical
  gate passes51.498s in `scale-5000-after217-cleanup-receipt.json`, preserving
  every5s/count/order/filter/lookahead/payload limit. Independent cleanup finds
  zero synthetic vehicles/drivers and exact source/authority/data/ledger pins.
  The first operator RuntimeError cause remains UNKNOWN; original failures are
  preserved, with no reapply or automatic recovery. Earlier21652.602s performance
  evidence remains valid for its source. This is one isolated local pass, not
  repeated reliability, hosted performance or hosted installation proof.

- FEAT-CAP/UIX-001 bounded compiled-preview broker and sign-in walkthrough:
  `.local/broker-capacity-resume-20261026/broker217-production-terminal-handoff.json`
  pins the current compiled build and217 postcheck. Owner passes private Empty
  Area at the exact earlier Route endpoint, private Partial Route, public Partial
  Area and existing Preferred coverage; Staff repeats the original private Area
  case. Each covers actual Apply/result/detail/Back/reopen/reload. Current private
  baseline is8 vehicles (2 Empty/6 Partial); public profile comparison requires
  the matching account and matching_trucks>=1, not equal account/vehicle counts.
  The Preferred case overlaps Planned Area and returns a Planned reason;
  independent Preferred-only OR is not claimed. The first one-cluster helper
  timeout remains in `broker217-owner-receipt.json`; the Preferred-only resume
  passes separately. Exact Owner/Staff membership revision and permissions are
  unchanged; all normal global logouts303/private401 pass, contexts close and
  business writes are zero. Private business profile search intentionally ignores
  map filters, so no profile/map filter parity assertion was made. The full
  broker matrix and current Expo filter walkthrough remain unfinished.

  The same handoff includes the prior managed driver's single compiled normal
  OTP replay: identity200, `/app/home`, three work-first tabs, Edit planned
  capacity and logout303/private401 pass. `signin-only-receipt.json` beside it
  retains exact response paths/timestamps and no recurring runtime error.
  Earlier `signin-runtime-error-extract.json`, the name-only Error, Connection
  closed and Suspense fallback remain preserved; one clean replay does not
  retroactively classify those failures. All actors are released. Earlier
  physical/Market-first and installed broker receipts qualify their recorded
  bundles only; workspace-admin, later physical/current standalone APK, CI and
  hosted qualification remain pending. Current finite local motion and marketplace
  restart evidence is recorded in the FEAT-SIM/GPS-001 entry above; use its normal
  status commands for expiry rather than treating that sample as always-on hosting.

- FEAT-ENT/MOB-001 business Tracking transport: the shared strict path allowlist
  now reaches existing authenticated sharing/action/proof handlers. The actual
  adapter and Metro proxy regressions in
  [`business-tracking-transport.test.mjs`](../apps/mobile/tests/business-tracking-transport.test.mjs)
  retain malformed-path and HTTP403 denials. Owner/Staff Chrome and Expo task
  receipts are under
  `.local/play-code10-upload-20261025/broker-supply/local-tracking-ui/`;
  installed development-client list/detail/Sharing/Team/Back/refresh/sign-out
  evidence is pinned in
  `.local/launch-experience-20261026/native-fix-review/team-native-review.json`.
  Staff received no live location or privileged actions. No approval/proof
  mutation was exercised on the CREATED Demo. This is local role evidence,
  not qualification of the final standalone APK or hosted reviewer accounts.

- FEAT-CAP/GEO/MOB-001 availability matching: migrations211/213 are applied
  only to the backed-up local preview. The pure cross-shape regression in
  [`audit-geographic-matching.test.mjs`](../tests/audit-geographic-matching.test.mjs)
  and [`capacity-offer-union.sql`](../tests/sql/capacity-offer-union.sql) preserve
  whole-offer/visibility/permission denials while requiring Area queries to find
  matching Route offers. Rehearsal, rollback and local installation receipts are
  under `.local/capacity-area-213/`. Installed Android Staff searches the exact
  offered city, opens the matching vehicle and retains the filter after reopening;
  `.local/launch-experience-20261026/native-installed-review/` records the actual
  task and its limits. This earlier installed role evidence remains tied to
  that bundle; current source gates are linked above. The complete broker
  public/private Area/Route filter matrix remains unfinished. No hosted rollout,
  final APK or exact-source CI qualification follows from these local receipts.

- FEAT-UIX-001 company footer: the local candidate renders one compact
  MarketVision Technology link and office row in the shared web layout. Actual
  Chrome review covers Capacity, Featured, Track, About and provider navigation;
  phone attribution and fixed-navigation clearance are asserted in
  [`public-app-shell-review.spec.ts`](../tests/e2e/public-app-shell-review.spec.ts)
  and [`unified-shell-auth.spec.ts`](../tests/e2e/unified-shell-auth.spec.ts).
  Source hashes, captures and measured geometry are in
  `.local/play-code10-upload-20261025/footer-review/final-review.json`.
  Native About is unchanged; release status remains in current progress.

- FEAT-LUX/UIX/MOB-001 compact Capacity entry: the redundant welcome paragraph
  is removed, with the shared heading, map choices and44px native tabs retained.
  [`platform-narrative.test.mjs`](../tests/platform-narrative.test.mjs) and
  [`marketplace-map-background.test.mjs`](../apps/mobile/tests/marketplace-map-background.test.mjs)
  cover the changed presentation; actual phone web/Expo en/am/om filter/search
  and private sign-in reviews, settled public markers and final source hashes
  are in `.local/play-code10-upload-20261025/welcome-map-review/final-review.json`.
  The source-matched footer Chrome regression passes1/1; the installed APK and
  hosted release are separate pending qualification.

## Earlier evidence — retain its source and date

The records below explain previous repairs. Their gates do not qualify the
current candidate; current rollout and unfinished work remain in PROGRESS.

- BASE-DEP-001: provider accessibility scans now await exact canonical route
  completion. The fleet-owner Home fixture streams a redirect to its vehicle
  view; prefix matching allowed Axe to run in the document being replaced.
  `tests/e2e/accessibility.spec.ts` retains both Axe scans and redirect coverage.
  Red desktop/phone replays and a successful settled-route diagnostic are in
  `.local/accessibility-nav-diagnostic-20261025/`; final repaired checks and
  release state remain in [current progress](../docs/PROGRESS.md). The repaired
  case passes desktop/phone and all14 provider route scans pass on phone.
  Portrait replacement checks retain strict old404/new200 requirements while
  reporting only allowlisted kind/status numbers; reporter32/32 and the
  complete1199-pass/one-skip quality gate pass. The earlier local portrait
  loading failures do not diagnose the CI replacement-readback failure.

- FEAT-UIX-001 / BASE-DEP-001: the October25 Driver action-rail repair keeps
  its labeled scroll region keyboard reachable before hydration and during
  disabled updates. The real server-rendered regression and role/route audits
  are in [`accessibility.spec.ts`](../tests/e2e/accessibility.spec.ts); bounded
  analysis diagnostics are covered by
  [`ci-browser-gate.test.mjs`](../tests/ci-browser-gate.test.mjs). Focused Chrome
  review, complete gates and publication status are tracked in
  [current progress](../docs/PROGRESS.md); CI40229087647's original failure is
  preserved and is not relabeled as an Axe violation or a passing run.

- FEAT-SEC-001 / NR-66: proposed181 pins the private authority helper's lookup
  scope, preserves discovery through an owner-only security-invoker view and
  reuses existing scoped query caches. Nine focused SQL suites and14 injected
  negative catalog cases pass, with rollback verified. The new
  [authority regression](../tests/sql/provider-authority-search-path.sql) covers
  seven synthetic current/expired/revoked/changed/foreign facts, exact helper/
  view multiset parity, hostile caller paths and role/column denial. The5000
  result/cursor checks pass but two local map timings exceed5s; full CI and
  exact additional hosted SQL approval remain required. No181 live fix is claimed.
- October20 delivery-tooling changes (BASE-DEP-001):
  [`check-workflow.mjs`](../scripts/check-workflow.mjs) and
  [`workflow-quality.test.mjs`](../tests/workflow-quality.test.mjs) add a pinned,
  parse-only early gate. 40 focused tooling/runner cases pass; lint with ShellCheck
  and104 script parses takes7.317s locally. Four repo skills validate and are
  independently discovered; selection/token savings are not proven.
- Exact Tracking fixture cleanup:
  [`tracking-proof-cleanup.mjs`](../tests/e2e/tracking-proof-cleanup.mjs) and
  [negative tests](../tests/tracking-proof-cleanup.test.mjs) pass five cases.
  Six desktop/phone Tracking browser cases pass real progress, completion and
  authorized proof-byte workflows with exact cleanup. Two workspace captures
  separately pass after destination-completion waits, with unchanged case budgets.
- FEAT-UIX-001 Featured shell sizing: original desktop/phone overflow assertions
  exposed a real height bug. The narrow existing-flex-shell fix passes both
  captures in21.623s; the owner explicitly approved the corrected fit. The changed
  stylesheet requires a matching web package; it is not a test-only change.
- Semantic source review is complete for114 E2E,93 mobile-group,172 root-unit
  and97 SQL files. Consolidated focused verification passes: seven local SQL
  checks (including30 older cleanup jobs) preserve checked public/Auth table rows;
  sequences are not fingerprinted. Existing managed-fixture preconditions remain.
  The repaired unit batch passes106 cases. The locationSource return-bookmark
  regression is red before the one-key allowlist fix and12 navigation cases
  pass after it, retaining credential/unknown-key denial. Actual desktop/phone
  Chrome round trips also pass2/2 in35.6s. Historical migration
  tests label their limits; upload fixtures assert canonical vehicle RPC fields. Per-file receipts
  and bounded reports: `.local/test-audit-20261020/`. These local results do not
  certify CI, native capability or hosted publication. Complete local quality
  now passes1028 tests (zero failure/skip), source/spec/workflow checks and types.

- GitHub workflow review (BASE-DEP-001):
  [current conventions and catch-up plan](../docs/operations/GITHUB_WORKFLOW.md)
  distinguish the observed unprotected main branch and101-commit mobile branch
  from proposed provider controls. The fourth repo skill is independently
  discovered. No merge, provider-settings write, third-party skill installation
  or new hosted deployment is claimed.

## Contracts and test ownership

The links below are representative actual files named by each spec, not a claim
of exhaustive runtime coverage. Each spec owns its complete acceptance scenarios,
permissions and named test matrix. Retired-feature specs/tests deliberately prove
absence, denial or retained history; they do not advertise an active service.
Use the historical record only for a dated result or decision provenance.

| Contract | Area | Implementation / representative tests |
| --- | --- | --- |
| [FEAT-ADM-001](features/FEAT-ADM-001.md) | Focused platform operations and review center | [src/lib/platform-admin.js](../src/lib/platform-admin.js); [tests/e2e/admin-account-overview.spec.ts](../tests/e2e/admin-account-overview.spec.ts); [tests/e2e/operations-connected-actions.spec.ts](../tests/e2e/operations-connected-actions.spec.ts); [tests/e2e/staff-admin-account.spec.ts](../tests/e2e/staff-admin-account.spec.ts); [tests/e2e/admin-presentation.spec.ts](../tests/e2e/admin-presentation.spec.ts) |
| [FEAT-APP-001](features/FEAT-APP-001.md) | Immediate transport-provider signup | [tests/business-workspace-ui.test.mjs](../tests/business-workspace-ui.test.mjs) |
| [FEAT-BIL-001](features/FEAT-BIL-001.md) | Provider access without plans or platform payments | [tests/provider-access-without-plans.test.mjs](../tests/provider-access-without-plans.test.mjs); [tests/sql/provider-billing-retired.sql](../tests/sql/provider-billing-retired.sql) |
| [FEAT-CAL-001](features/FEAT-CAL-001.md) | Week-first date selection | [tests/date-calendar.test.mjs](../tests/date-calendar.test.mjs) |
| [FEAT-CAP-001](features/FEAT-CAP-001.md) | Example/private vehicle capacity and provider publication | [tests/e2e/capacity-filter-drawer.spec.ts](../tests/e2e/capacity-filter-drawer.spec.ts); [tests/e2e/capacity-people-search.spec.ts](../tests/e2e/capacity-people-search.spec.ts); [tests/e2e/mobile-capacity-multiple-options.spec.ts](../tests/e2e/mobile-capacity-multiple-options.spec.ts); [tests/e2e/capacity-signal-dialogs.spec.ts](../tests/e2e/capacity-signal-dialogs.spec.ts); [tests/e2e/fleet-task-workspace.spec.ts](../tests/e2e/fleet-task-workspace.spec.ts); [tests/e2e/truck-regular-editors.spec.ts](../tests/e2e/truck-regular-editors.spec.ts); [tests/truck-regular-editors.test.mjs](../tests/truck-regular-editors.test.mjs); [apps/mobile/tests/multiple-truck-filters.test.mjs](../apps/mobile/tests/multiple-truck-filters.test.mjs); [apps/mobile/tests/truck-regular-editors.test.mjs](../apps/mobile/tests/truck-regular-editors.test.mjs); [tests/capacity-filter-values.test.mjs](../tests/capacity-filter-values.test.mjs); [tests/e2e/public-map-shell-layout.spec.ts](../tests/e2e/public-map-shell-layout.spec.ts); [tests/capacity-map-camera.test.mjs](../tests/capacity-map-camera.test.mjs); [tests/capacity-filter-http.test.mjs](../tests/capacity-filter-http.test.mjs) |
| [FEAT-CSP-001](features/FEAT-CSP-001.md) | Source/hosted ledger 218–220: private cargo-space photos, requests and freshness filters; installed camera acceptance separate | [tests/cargo-space-photo.test.mjs](../tests/cargo-space-photo.test.mjs); [tests/cargo-space-photo-routes.test.mjs](../tests/cargo-space-photo-routes.test.mjs); [tests/cargo-photo-worker.test.mjs](../tests/cargo-photo-worker.test.mjs); [tests/private-cargo-photo-filter.test.mjs](../tests/private-cargo-photo-filter.test.mjs); [tests/e2e/cargo-photo-business-reads.spec.ts](../tests/e2e/cargo-photo-business-reads.spec.ts); [apps/mobile/tests/cargo-space-photo-camera.test.mjs](../apps/mobile/tests/cargo-space-photo-camera.test.mjs); [tests/sql/cargo-space-photos.sql](../tests/sql/cargo-space-photos.sql); [tests/sql/cargo-space-photo-filter.sql](../tests/sql/cargo-space-photo-filter.sql) |
| [FEAT-CON-001](features/FEAT-CON-001.md) | Source/hosted account Network, private Capacity and Featured 208; current runtime evidence in PROGRESS | [tests/account-directory.test.mjs](../tests/account-directory.test.mjs); [tests/account-shared-capacity.test.mjs](../tests/account-shared-capacity.test.mjs); [tests/sql/account-connections.sql](../tests/sql/account-connections.sql); [tests/sql/account-shared-capacity.sql](../tests/sql/account-shared-capacity.sql); [tests/sql/featured-provider-rounds.sql](../tests/sql/featured-provider-rounds.sql); [tests/e2e/private-capacity-network.spec.ts](../tests/e2e/private-capacity-network.spec.ts); [tests/e2e/platform-narrative.spec.ts](../tests/e2e/platform-narrative.spec.ts) proves the About footer in all three languages on web and Expo. Current hosted ledger and public web evidence are in PROGRESS; full private-role and installed native journeys remain separate. |
| [FEAT-DAT-001](features/FEAT-DAT-001.md) | Supply-first local development dataset | [src/lib/capacity-market.js](../src/lib/capacity-market.js); [tests/capacity-market.test.mjs](../tests/capacity-market.test.mjs); [tests/demo-corridor-fixture.test.mjs](../tests/demo-corridor-fixture.test.mjs); [tests/supabase-fixtures.test.mjs](../tests/supabase-fixtures.test.mjs) |
| [FEAT-ENT-001](features/FEAT-ENT-001.md) | Shipper/broker workspaces for shared capacity and shipment coordination | [tests/business-directory.test.mjs](../tests/business-directory.test.mjs); [tests/business-directory-client.test.mjs](../tests/business-directory-client.test.mjs); [tests/business-directory-localization.test.mjs](../tests/business-directory-localization.test.mjs); [tests/business-workspace-ui.test.mjs](../tests/business-workspace-ui.test.mjs); [tests/sql/business-directory-verification.sql](../tests/sql/business-directory-verification.sql); [tests/sql/business-capacity-sharing.sql](../tests/sql/business-capacity-sharing.sql); [apps/mobile/tests/business-workspaces.test.mjs](../apps/mobile/tests/business-workspaces.test.mjs); [tests/e2e/play-review-business.spec.ts](../tests/e2e/play-review-business.spec.ts); [tests/sql/business-network-verification-required.sql](../tests/sql/business-network-verification-required.sql); [tests/e2e/business-verification-policy.spec.ts](../tests/e2e/business-verification-policy.spec.ts) |
| [FEAT-FLT-001](features/FEAT-FLT-001.md) | Fleet driver access and owner controls | [tests/e2e/fleet-task-workspace.spec.ts](../tests/e2e/fleet-task-workspace.spec.ts); [tests/e2e/capacity-signal-dialogs.spec.ts](../tests/e2e/capacity-signal-dialogs.spec.ts); [apps/mobile/tests/truck-regular-editors.test.mjs](../apps/mobile/tests/truck-regular-editors.test.mjs); [tests/sql/personal-fleet-capacity-sharing.sql](../tests/sql/personal-fleet-capacity-sharing.sql); [tests/sql/provider-authority-rollback-denial.sql](../tests/sql/provider-authority-rollback-denial.sql) |
| [FEAT-FTR-001](features/FEAT-FTR-001.md) | Publishing retirement | [Retired schema and grants](../tests/sql/retired-programme.sql), [staff permissions](../tests/sql/staff-active-permission-preservation.sql) |
| [FEAT-GEO-001](features/FEAT-GEO-001.md) | Privacy-aware public capacity geography | See named ownership in the spec. |
| [FEAT-GPS-001](features/FEAT-GPS-001.md) | Provider fleet devices and attributed truck locations | [tests/sql/telematics.sql](../tests/sql/telematics.sql); [tests/sql/telematics-account-privacy.sql](../tests/sql/telematics-account-privacy.sql); [tests/telematics.test.mjs](../tests/telematics.test.mjs); [GT06 API model](../infra/telematics/GT06_API_MODEL.md) |
| [FEAT-GST-001](features/FEAT-GST-001.md) | Retained guest support history | [tests/platform-brokerage-retirement.test.mjs](../tests/platform-brokerage-retirement.test.mjs); [tests/sql/platform-brokerage-retirement.sql](../tests/sql/platform-brokerage-retirement.sql) |
| [FEAT-IAM-001](features/FEAT-IAM-001.md) | Identity, sessions, and role access; mobile code handoff requires Auth acceptance | [src/app/login/page.tsx](../src/app/login/page.tsx); [tests/provider-public-account-identity.test.mjs](../tests/provider-public-account-identity.test.mjs); [tests/sql/provider-public-account-identity.sql](../tests/sql/provider-public-account-identity.sql); [tests/mobile-otp-delivery.test.mjs](../tests/mobile-otp-delivery.test.mjs) |
| [FEAT-LNG-001](features/FEAT-LNG-001.md) | Plain-language interface localization | [tests/localization.test.mjs](../tests/localization.test.mjs); [tests/e2e/localization.spec.ts](../tests/e2e/localization.spec.ts) |
| [FEAT-IAM-001](features/FEAT-IAM-001.md) | Private practice workspace, durable dismissal and isolated sample records | [tests/sql/private-practice-preference.sql](../tests/sql/private-practice-preference.sql); [tests/e2e/practice-workspace.spec.ts](../tests/e2e/practice-workspace.spec.ts) |
| [FEAT-ENT-001](features/FEAT-ENT-001.md) | Logistics workspace registration and licence evidence compatibility | [tests/sql/logistics-provider-registration.sql](../tests/sql/logistics-provider-registration.sql); [tests/e2e/partner-invites.spec.ts](../tests/e2e/partner-invites.spec.ts) |
| [FEAT-APP-001](features/FEAT-APP-001.md) | Content placeholders and pending-to-retry transitions | [tests/loading-surfaces.test.mjs](../tests/loading-surfaces.test.mjs); [tests/e2e/directory-loading.spec.ts](../tests/e2e/directory-loading.spec.ts) |
| [FEAT-LST-001](features/FEAT-LST-001.md) | Bounded map loading and operational list navigation | [tests/sql/directory-candidate-prefilter.sql](../tests/sql/directory-candidate-prefilter.sql); [tests/sql/support-history.sql](../tests/sql/support-history.sql); [tests/support-history.test.mjs](../tests/support-history.test.mjs) |
| [FEAT-LUX-001](features/FEAT-LUX-001.md) | Clear launch journeys and contextual language | [tests/browser-request.test.mjs](../tests/browser-request.test.mjs); [tests/provider-shipment-response.test.mjs](../tests/provider-shipment-response.test.mjs) |
| [FEAT-MAT-001](features/FEAT-MAT-001.md) | Coordinate-authoritative marketplace matching | [tests/audit-geographic-matching.test.mjs](../tests/audit-geographic-matching.test.mjs); [tests/capacity-filter-places.test.mjs](../tests/capacity-filter-places.test.mjs) |
| [FEAT-MKT-001](features/FEAT-MKT-001.md) | Frictionless public capacity marketplace | [tests/transporter-search.test.mjs](../tests/transporter-search.test.mjs); [tests/transporter-search-web.test.mjs](../tests/transporter-search-web.test.mjs); [apps/mobile/tests/transporter-search.test.mjs](../apps/mobile/tests/transporter-search.test.mjs); [tests/e2e/capacity-profile-filter-empty.spec.ts](../tests/e2e/capacity-profile-filter-empty.spec.ts) |
| [FEAT-MOB-001](features/FEAT-MOB-001.md) | Native transporter and visitor application | [tests/e2e/mobile-private-entry.spec.ts](../tests/e2e/mobile-private-entry.spec.ts); [tests/e2e/preferred-corridor-parity.spec.ts](../tests/e2e/preferred-corridor-parity.spec.ts); [apps/mobile/tests/personal-identity-editors.test.mjs](../apps/mobile/tests/personal-identity-editors.test.mjs); [apps/mobile/tests/native-text.test.mjs](../apps/mobile/tests/native-text.test.mjs); [apps/mobile/tests/button-accessibility.test.mjs](../apps/mobile/tests/button-accessibility.test.mjs); [tests/e2e/mobile-review-navigation.spec.ts](../tests/e2e/mobile-review-navigation.spec.ts); [apps/mobile/tests/account-session.test.mjs](../apps/mobile/tests/account-session.test.mjs) |
| [FEAT-NET-001](features/FEAT-NET-001.md) | Retired demand-side member network | See named ownership in the spec. |
| [FEAT-NOT-001](features/FEAT-NOT-001.md) | Chat and driver handover alerts with visible-message read receipts | [tests/sql/business-native-push.sql](../tests/sql/business-native-push.sql); [tests/chat-read-alerts.test.mjs](../tests/chat-read-alerts.test.mjs); [native registration lifecycle](../apps/mobile/tests/native-push-registration.test.mjs); [native response authorization](../apps/mobile/tests/native-push-response.test.mjs) |
| [FEAT-PLC-001](features/FEAT-PLC-001.md) | Local Ethiopia place catalog | [src/lib/place-search.js](../src/lib/place-search.js); [tests/supabase-repository.test.mjs](../tests/supabase-repository.test.mjs); [tests/e2e/smoke.spec.ts](../tests/e2e/smoke.spec.ts) |
| [FEAT-PLY-001](features/FEAT-PLY-001.md) | Play policy workflows and review readiness | [apps/mobile/scripts/verify-android-permissions.mjs](../apps/mobile/scripts/verify-android-permissions.mjs); [tests/sql/provider-fleet-erasure.sql](../tests/sql/provider-fleet-erasure.sql); [tests/sql/provider-authority-erasure.sql](../tests/sql/provider-authority-erasure.sql) |
| [FEAT-PRV-001](features/FEAT-PRV-001.md) | Truck-linked public transporter microsites | [tests/public-provider-paging.test.mjs](../tests/public-provider-paging.test.mjs); [tests/sql/public-provider-paging.sql](../tests/sql/public-provider-paging.sql) |
| [FEAT-PST-001](features/FEAT-PST-001.md) | Retired shared-demand discovery | See named ownership in the spec. |
| [FEAT-REV-001](features/FEAT-REV-001.md) | Verified guest reviews for transport providers | [tests/sql/review-moderation-restrictions.sql](../tests/sql/review-moderation-restrictions.sql); [tests/e2e/tracking-completion-review.spec.ts](../tests/e2e/tracking-completion-review.spec.ts) |
| [FEAT-SEC-001](features/FEAT-SEC-001.md) | Production security checks and limited agent authority | [tests/security-operations.test.mjs](../tests/security-operations.test.mjs); [tests/sql/security-boundaries.sql](../tests/sql/security-boundaries.sql); [tests/sql/provider-authority-search-path.sql](../tests/sql/provider-authority-search-path.sql) |
| [FEAT-SEO-001](features/FEAT-SEO-001.md) | Public search discovery without private workspace indexing | [tests/public-seo.test.mjs](../tests/public-seo.test.mjs); [tests/workspace-area-navigation.test.mjs](../tests/workspace-area-navigation.test.mjs) |
| [FEAT-SHP-001](features/FEAT-SHP-001.md) | Provider-created Tracking sessions | See named ownership in the spec. |
| [FEAT-SHR-001](features/FEAT-SHR-001.md) | Source/hosted 207: account-scoped private Capacity; email-only access retired | [supabase/migrations/207_account_only_private_capacity.sql](../supabase/migrations/207_account_only_private_capacity.sql); [tests/sql/account-only-private-capacity.sql](../tests/sql/account-only-private-capacity.sql); [tests/sql/account-shared-capacity.sql](../tests/sql/account-shared-capacity.sql); [tests/e2e/private-capacity-network.spec.ts](../tests/e2e/private-capacity-network.spec.ts). Hosted ledger presence independently confirmed; current private-role runtime acceptance remains separate. |
| [FEAT-SIM-001](features/FEAT-SIM-001.md) | Local exact Demo Tracking completed private proofs and owner approval; separate active GPS example proves owner-only approximate point and status-only viewer denial. An exact provider profile SHOW→RESTORE cycle passed locally with public Chrome readback and controls off; an exact broker staff Capacity OFF→ON cycle passed locally with no Tracking, owner, notification or private-share drift. Obscured owner-center movement across a 10 km cell and status-only viewer denial passed in web/Expo Web. Web Tracking's session-bound Refresh and owner/viewer privacy passed in Chrome; Expo's updated Refresh interaction, browser proof during the staff permission change, recurring shipment lifecycle, concurrent-viewer load and hosted activation remain open. | [tests/sql/demo-location-arbitration.sql](../tests/sql/demo-location-arbitration.sql); [tests/sql/phone-location-installations.sql](../tests/sql/phone-location-installations.sql); [tests/demo-world-planner.test.mjs](../tests/demo-world-planner.test.mjs); [tests/sql/demo-world-atomic-handover.sql](../tests/sql/demo-world-atomic-handover.sql); [tests/sql/demo-world-handover-worker.sql](../tests/sql/demo-world-handover-worker.sql); [tests/sql/demo-world-tracking-lifecycle-reservation.sql](../tests/sql/demo-world-tracking-lifecycle-reservation.sql); [tests/sql/demo-tracking-exact-incomplete-resume.sql](../tests/sql/demo-tracking-exact-incomplete-resume.sql); [tests/sql/demo-world-tracking-live-reservation.sql](../tests/sql/demo-world-tracking-live-reservation.sql); [tests/sql/demo-world-provider-profile.sql](../tests/sql/demo-world-provider-profile.sql); [tests/sql/demo-world-broker-staff-permission.sql](../tests/sql/demo-world-broker-staff-permission.sql); [tests/demo-world-team-advance.test.mjs](../tests/demo-world-team-advance.test.mjs); [tests/demo-tracking-identity.test.mjs](../tests/demo-tracking-identity.test.mjs); [tests/demo-tracking-proof.test.mjs](../tests/demo-tracking-proof.test.mjs); [tests/tracking-auto-refresh.test.mjs](../tests/tracking-auto-refresh.test.mjs); [tests/tracking-auto-refresh-ui.test.mjs](../tests/tracking-auto-refresh-ui.test.mjs); [tests/demo-world-profile-advance.test.mjs](../tests/demo-world-profile-advance.test.mjs); [tests/demo-world-advance.test.mjs](../tests/demo-world-advance.test.mjs); [tests/demo-world-worker.test.mjs](../tests/demo-world-worker.test.mjs) |
| [FEAT-SIM-002](features/FEAT-SIM-002.md) | Exact synthetic broker private Capacity grant/revoke; local 0→1→0 web/API proof, eight standing shares and desktop/phone/Expo Web broker filter tasks pass; installed Android and hosted activation pending | [tests/sql/demo-world-business-sharing.sql](../tests/sql/demo-world-business-sharing.sql); [tests/demo-world-business-share-advance.test.mjs](../tests/demo-world-business-share-advance.test.mjs); protected browser evidence in `.local/demo-business-preview-20261022/` |
| [FEAT-SIM-003](features/FEAT-SIM-003.md) | Two exact synthetic heavy/trailer signals were saved through normal manual-location and Capacity commands in the local preview: O10 Empty and O09 Partial. Guarded clone replay, public filter/API parity, and desktop, phone-web and Expo-Web marker/detail tasks pass. These finite examples are not recurring movement, hosted data or installed Android evidence. | Protected one-time SQL, clone, backup and browser evidence in `.local/fresh-heavy-20261022/` and `.local/partial-heavy-20261022/` |
| [FEAT-SIM-004](features/FEAT-SIM-004.md) | Exact synthetic F0105 Manual/Empty preparation and migration 198 are local-only. A guarded catch-up Off Duty/Restore cycle changed the real public filter 1→0→1; Featured stayed at eight. Desktop/phone Chrome opened restored map detail and Featured. Two jobs/receipts are complete; both controls are OFF and source/route/assignment/grants match baseline. Natural wall-clock dispatch, private browser isolation and hosted installation remain pending. | [tests/sql/demo-world-duty-cycle.sql](../tests/sql/demo-world-duty-cycle.sql); [tests/demo-world-duty-advance.test.mjs](../tests/demo-world-duty-advance.test.mjs); [tests/demo-world-advance.test.mjs](../tests/demo-world-advance.test.mjs); [tests/demo-world-worker.test.mjs](../tests/demo-world-worker.test.mjs); protected local preparation/clone/backup and activation evidence in `.local/demo-duty-198/` |
| [FEAT-SPN-001](features/FEAT-SPN-001.md) | Sponsor placement retirement | [Retired schema and grants](../tests/sql/retired-programme.sql), [staff permissions](../tests/sql/staff-active-permission-preservation.sql) |
| [FEAT-SUP-001](features/FEAT-SUP-001.md) | Transport-provider support inbox | [tests/support-history.test.mjs](../tests/support-history.test.mjs); [tests/sql/support-history.sql](../tests/sql/support-history.sql) |
| [FEAT-TRK-001](features/FEAT-TRK-001.md) | Authorized-party tracking, email verification, retention and negotiated GPS reporting | [progress logic](../tests/tracking-progress.test.mjs); [Tracking progress](../tests/e2e/tracking-progress.spec.ts); [agreement acceptance](../tests/sql/tracking-continuity-terms.sql); [reporting deadlines and review](../tests/sql/tracking-continuity-cases.sql); [private Updates](../tests/sql/tracking-continuity-updates.sql); [participant workflow](../tests/e2e/tracking-continuity.spec.ts); [native task cadence/recovery](../apps/mobile/tests/background-task-reporting.test.mjs) |
| [FEAT-TRQ-001](features/FEAT-TRQ-001.md) | Retired platform transport-arrangement conversations | [tests/platform-brokerage-retirement.test.mjs](../tests/platform-brokerage-retirement.test.mjs); [tests/sql/platform-brokerage-retirement.sql](../tests/sql/platform-brokerage-retirement.sql) |
| [FEAT-UIX-001](features/FEAT-UIX-001.md) | Low-friction public discovery and provider operations | [tests/e2e/public-app-shell-review.spec.ts](../tests/e2e/public-app-shell-review.spec.ts); [tests/e2e/public-map-shell-layout.spec.ts](../tests/e2e/public-map-shell-layout.spec.ts) |
| [FEAT-VER-001](features/FEAT-VER-001.md) | Required three-document business network activation; optional transporter review and separate vehicle authority | [tests/business-directory-localization.test.mjs](../tests/business-directory-localization.test.mjs); [tests/business-workspace-ui.test.mjs](../tests/business-workspace-ui.test.mjs); [tests/sql/business-directory-verification.sql](../tests/sql/business-directory-verification.sql); [tests/sql/provider-authority-command-denials.sql](../tests/sql/provider-authority-command-denials.sql); [tests/provider-authority-recovery.test.mjs](../tests/provider-authority-recovery.test.mjs); [tests/sql/business-network-verification-required.sql](../tests/sql/business-network-verification-required.sql); [tests/e2e/business-verification-policy.spec.ts](../tests/e2e/business-verification-policy.spec.ts) |

## Maintaining this index

Update the relevant row when ownership changes. Keep detailed behavior in its
spec; record the latest verification outcome and unresolved work in PROGRESS.
Add dated evidence to a clearly historical record, with source/run IDs and limits,
rather than prepending another competing current summary here. Do not convert
local checks or visual approval into a claim that an application was deployed.

Cross-cutting requirements: [frontend](base/BASE-FE-001.md),
[backend](base/BASE-BE-001.md), [delivery](base/BASE-DEP-001.md).
Security and rollout authority remain in [AGENTS](../AGENTS.md) and
[PRODUCTION_AUTHORITY](../docs/PRODUCTION_AUTHORITY.md).
