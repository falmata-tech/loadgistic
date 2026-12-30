# Working lessons

This is the short entry point to the project's confirmed mistakes and their
prevention. The [regression register](SECURITY_REGRESSION_REGISTER.md) retains
the detailed records, tests and open risks. A risk entry is not evidence that
an incident occurred. New product decisions can supersede old rules; always
read the current accepted spec before applying a lesson.

## Mistakes to check before repeating work

On December 27, restarting a managed preview by hand raced the automatic
macOS restart. Both processes ran the local example refresh. One hit a lock
timeout and the extra listener competed for the same port. Before touching
a slow local preview, check for active work and match the listening process
and its parent to the project and the local service manager. On this Mac
the managed jobs are `com.loadgistic.local.preview.web` and
`com.loadgistic.local.preview.mobile`. Use a single owner for each preview.
When a managed preview restarts, wait for its own listener, check the local
fixture readback and time cold compilation separately from a repeat visit.
Repeat the complete signed-in action with its original timeout. An anonymous
redirect can't establish authenticated performance.

December 12 local SQL transport: the example refresh reached its final summary
but remained `idle in transaction / ClientRead` before COMMIT, with no database
blocker. Its stdin ended at `commit;` without a newline. Terminate only the
verified owned session, confirm the generation audit is absent and the
transaction rolled back, then retry the same guarded operation. The local
writer now ends its input with a newline and explicit psql quit, bounds the
child to 180 seconds, and limits idle transactions to 30 seconds. The corrected
refresh and independent postapply guards completed. Never treat an empty log
or completed summary as proof that a transaction committed.

December 7 fixture cleanup: a retryable Auth SDK error concealed PostgreSQL
`23503` on `driver_permissions.updated_by`. Read the actual remaining identities,
foreign keys and provider error before retrying. Delete an exactly owned
dependent driver before its fleet owner through normal Auth cleanup; preserve
the committed file/database phase. Journal an Auth-only resume and verify each
absence, the complete owned scope and protected records afterward. Compile
recovery preflight reads against the installed normalized membership schema;
the removed `profiles.organization_id` field is not a valid ownership check.

December 7 installed background review: sampling more frequently did not recover
an early fix because every HTTP200, including `recorded:false/THROTTLED`, consumed
another full cooldown. Network/server latency also made request-start time an
unsafe anchor for the next accepted upload. Anchor successful cooldowns after
the acknowledgement and leave only an authoritative throttle eligible for the
next normal OS sample; unknown failures retain bounded backoff. Read the installed
SQL definitions before assuming an old global or stationary-fix rule still exists.
Test the actual task callback with nonzero latency, not only its pure due helper.
Never change sensor timestamps, shorten the server interval or count a 200 as a
stored location to qualify a run. Installed acceptance still needs two genuine
post-Home events and normal revocation/stop on the repaired source.

December 7 installed push review found a self-triggering registration loop.
The pinned Android SDK emits onNewToken even when fetching its existing token;
calling getExpoPushTokenAsync without the supplied native token from that
listener fetched again. REGISTER and unnecessary GUEST removal repeated until
the existing limits rejected requests. Consume and deduplicate the provided
token, serialize real rotations, and fence late actor/timeout results. Retain
pending revocation and one-time legacy cleanup. Model the installed SDK event
behavior in actual-hook tests; a no-op token-listener mock misses the failure.
Verify normal opt-in and quiet idle traffic on Android before claiming delivery.
Do not raise limits, attribute a generic catch to Google services without
evidence, or keep a background acceptance run on known-broken source.

December 7 native footer review: a visible fixed Save and a smaller browser
viewport did not prove keyboard clearance. Android's Modal kept its full height
despite the existing adjustResize configuration, covering Save with the IME.
Measure keyboard avoidance from the full modal root on Android and iOS, covering
its SafeAreaView, header, fields and footer. A nested avoiding view uses parent-
relative layout coordinates and misses the sheet's screen offset; turning its
behavior on is insufficient. Use one wrapper, then check settled input, footer
and keyboard bounds on the installed app.
An attempted tap at the old Save position can enter a keyboard character; verify
which control received it and the saved report before calling it a validation
failure. Keep the same draft, handler and single action; do not add another Save
or infer native behavior from the web adapter, which ignores this property.

December 7 installed shipment review found two gaps that source-only route and
status checks missed. The provider's open record did not read the owner's later
approval, and compact map padding exceeded the map's height. Exercise both sides
of a saved interaction without manually refreshing the receiving screen. Reuse
the existing bounded foreground read lifecycle, pause it during edits/camera or
related writes, and stop on completion, blur or background. Read refreshes must
not submit Tracking or location updates. Fit map bounds after the first measured
layout and keep padding inside that viewport, including a short phone map;
routine unchanged data must preserve the user's camera. The provider refresh
and Tracking camera tests retain these failures separately from actual Android
confirmation, which remains required for native geometry and lifecycle changes.

December 7 production compiler gap: Turbopack rendered a global-only selector
inside a CSS Module that Webpack's pure mode correctly rejected. Keep relational
global rules in the global stylesheet, preserving their selector and behavior.
The early source check now runs the installed Next CSS Module compiler across
all modules; invalid/global-only fixtures prove it rejects this regression.
Run the full local production build before the release matrix as well: types
and development journeys do not establish production compilation or generation.

December 7 fresh-stack preflight: the operational Tracking verifier still sent
Loading/Unloading without capture challenges after migration330. The isolated
setup caught this before the full PR matrix. Include every setup-invoked
verifier in a changed-contract audit. Obtain separate normal challenges, retain
no-capture/no-file/replay denials and private projections, and distinguish
synthetic protocol images from actual device-camera evidence. A five-case
regression executes the verifier helper without importing its operational work.

December 7 native action review: About's signup link navigated correctly but
rendered white text over a transparent background at41px tall. The pinned Expo
Router `Link asChild` lost its child Pressable's style callback. Pass resolved
styles through that Slot, preserve pressed feedback separately, and check the
actual painted action and touch target. The About renderer regression and
four-language browser journey now cover the destination, blue/white paint,
48px target, last fact and action inside the viewport, and real signup. Wait
for animated content to enter and settle before accepting a screenshot.

December 7 release-test reconciliation: business activation changed while some
positive invitation, private-photo and new Tracking-selection fixtures still
created unnamed, unverified owners. Review the fixture's intended action before
approving evidence: new network/SEARCH/SELECT positives need the current owner
and all three normal document reviews; existing Tracking/read/link and required-
document negatives stay unverified. Remove only owned evidence during cleanup.
Wait for streamed task triggers before clicking; a one-shot visibility check
must not silently skip opening a still-closed form. Keep these harness failures
separate from product failures and preserve the original permission assertions.
Trace guest, shipment-owner and provider renderers independently before moving
selectors: a provider's focused Details task does not imply the guest has that
task. Closed retained dialogs still exist in the DOM; scope the active task and
assert visibility/focus rather than deleting checks or counting hidden copies.
The December7 Current location replay found a real error behind the active
dialog. Keep recovery guidance with its Retry action; finding the same text in
a dimmed parent does not make that guidance usable.

December 6 repeated-review lesson: fixes to a generic workflow did not always
reach its separate business-account renderer or Auth/private-file adapter.
Before closing a repair, follow callers and sibling implementations across web,
Expo and API. Prove the saved/rejected outcome and recovery, not just a heading
or screenshot. Keep product defects separate from stale harnesses and stopped
services. Follow [workflow verification](operations/WORKFLOW_VERIFICATION.md)
for outcome evidence, independent review and pilot-blocking severity. The
engineering skill now follows the current one-future-route decision.

Map marker review (November 23): a selected vehicle and its hover card can
pass while ordinary vehicle markers deform. Open a fresh public map at desktop
and phone widths for changes that touch map code or styles, including wording
changes. Check individual vehicles and clusters before choosing a vehicle, then
zoom once and check again. Keep both captures with the interaction evidence.
The browser regression measures round vehicle artwork, location badge size and
percentage placement on the ordinary map. Keep marker styles with the map
shell and give SVGs in Leaflet markup explicit dimensions.

Cluster hover review (November 23): the card stayed inside the map while its
text collapsed to one letter per line. The marker's HTML title also showed a
second tooltip. The cluster hover browser test now checks a single readable
line at desktop and 360px widths, no HTML title, the accessible marker name,
and normal marker separation on click.

Review the complete scoped diff before testing a terminology change. Retain
existing styles, selectors and wire contracts when their behavior is outside
the request. Verify the changed text in each affected surface and exercise saved
results, existing interactions and permission denials alongside the main case.
When changing where map CSS loads, also run the production build and exercise
the cold map with its built assets. Run the unit gate without integration
credentials, then supply the exact local database target to browser and SQL
tests so mock failures cannot accidentally reach a live adapter.

For a PostgreSQL recovery rehearsal, a database dump can omit settings stored
at cluster scope. The Loadgistic dump restored the Data API guard function but
omitted the authenticator's pre-request setting. A separate read-only check
confirmed the one exact hosted setting and zero conflicts. Restore that captured
setting during bootstrap of the network-disabled replica using its existing
bootstrap role, then verify with the normal restored role and the unchanged
catalog gate. Preserve the first failed receipt. Keep hosted role settings and
privileges unchanged.

November15 fixture preparation: inspect data generators as well as search
predicates before blaming matching. The old demo generator assigned only city
routes to small configurations and forced larger ones to Empty/100%. Preserve
record-bound sharing/privacy independently, vary authored planning facts and
prove actual API positive/negative matches. Never refresh location timestamps
or reset simulator history to make a planning correction look current.

Rollback-only namespace tests must use a named guarded disposable database.
When constructing a historical fixture copy, drain deferred foreign-key events
before restoring trigger settings, restore every original constraint/trigger
state before migration assertions, and roll back the complete test. A fixture
construction bypass is never part of the migration or a production procedure.
The corrected pilot SQL passes in seconds and leaves the primary database's
85 position records and one Capacity receipt intact. Preserve failing receipts;
do not relax immutable-history triggers in the migration to satisfy setup.

Demo ownership and stopping (NR-83/84): an approved actor remaining a member
does not prove that every current owner is synthetic. Recheck the exact current
ownership boundary before each simulator command, including slower profile and
reserved workflow lanes. A stop flag read without a transaction lock can race a
write; retain one control/job lock order, preserve read-only historical replay,
and qualify stopping with two real database sessions. Static guards and unrun
SQL regressions do not establish actual takeover or stop behavior.

Worker credential isolation (NR-82): a distinct HMAC purpose prevents signature
replay, but a reused secret still grants its holder the other lane's authority.
Reject known configured key equality at each receiving boundary as well as its
signer. Include relay bearer tokens and unsafe later configuration entries; keep
distinct existing credentials working. Check only equality and sanitized outcomes,
never print secrets. Source/configuration findings do not establish a hosted
incident or prove that an unactivated service has been qualified.

Capacity freshness (NR-81): a faster timer does not reauthorize cached selected
records. Test whole-feed denials and normal200 omission after a single grant is
revoked. Preserve an outside-viewport popup only after the existing exact-truck
authorized read; never infer a grant from a cached row. Use supplied stable vehicle
identity to follow a new Capacity ID, remove old markers and reject stale scope
responses. Timer refresh must wait for actual cursor work, stop in background and
recover after a bounded deadline; a callback that merely increments state is not
the network request's lifetime. Keep actual Chrome/database/native qualification
separate from hook/transport tests.

Invalid-filter denial (NR-37): an SSR alert is not a durable result if the map's
viewport or automatic refresh clears it. Main CI43892022196 failed the alert
assertion, the exact local case reproduced it, and Chrome showed refresh hiding
the error after 15 seconds. Preserve the first failure and test the invalid
state through reapply and refresh before correcting it. Do not lengthen the
assertion or call this fixture/infrastructure noise without observed evidence;
keep the valid-filter refresh/recovery checks too. Repair qualification remains
pending, separately from the approved c3 release and installed OFF settings.

November14 continuation: a test that injects a replacement row bypasses the real
link filter. Exercise a real publication with its original deep link, reload it,
and then remove its eligibility. Keep the open panel and camera stable through
the same vehicle's new publication, but refresh its facts and remove it after an
authorized omission. The Chrome/Expo run exposed both the old-ID filter and
panel reset. New imported helpers also belong in renderer fixtures. For portable
tooling tests, canonicalize temporary fixture paths on macOS and prove native-only
commands refuse unsupported hosts before spawning. Use the installed Python3.11+
and loopback socket permission for their actual integration tests; do not skip or
weaken those checks. Failed initial local gate evidence remains preserved.
Synthetic teardown must remove only its own audit references before deleting
the referenced provider organization. Preserve the original workflow failure if
cleanup also fails, record exact remaining IDs privately, and verify the fixture
baseline after scoped recovery rather than counting assertions alone as a pass.

Source choices are not location reports (NR-21): a retained Manual selection
without a saved report must not make the map invent a point or report label.
Check the saved selection/revision separately from the published projection.
Native accessibility state also does not prove browser semantics (NR-37): keep
the real Expo checked-state assertion and supply supported explicit ARIA state
alongside native state. Prove Cancel and denied capture preserve saved facts,
then retry with real local API/database readback. An inaccessible separate Chrome
process is a hands-on-review limit, not a passing review receipt.

November15 validation: preserve the five-second mail-parser process guard. A
full local run timed out at5.047s while computer-control work was also active;
the unchanged isolated check passed in1.750s, and the controlled full replay
passed1,536 tests without skips in188.403s (parser1.620s). Contention remains a
hypothesis, not a proven cause. Finish heavy Chrome/Hermes work before the full
gate, retain failed receipts and do not increase a security budget to label a
failed suite green. Reuse unchanged native test/type/lint evidence and run only
the missing strict audit/export before the candidate's first CI push.

Accessibility audit readiness: a URL prefix, an old shell and absent skeletons
do not prove that an App Router redirect has completed. October25 main CI
40237550136 reported `CONTEXT_DESTROYED` for fleet Home; both local Chrome sizes
reproduced it. The navigation trace returned from login at3.728s but redirected
at5.373s. Await the exact role-specific final pathname and its DOM before Axe;
retain the redirect under test and both rule sets. Do not retry until lucky or
label this execution failure an accessibility violation. See BASE-DEP-001 and
`tests/e2e/accessibility.spec.ts`.
Keep each replay's output directory distinct so a passing Playwright run cannot
erase its earlier failure screenshots. When multiple HTTP assertions share one
line, split them and use bounded numeric diagnostics; never weaken retired-image
404 or replacement-image200/privacy requirements to remove a CI failure.
December7 long-journey maintenance: repairing the first retired selector does
not qualify the rest of a case. Read its complete remaining task sequence against
the current role-specific UI before replaying it. In the pilot batch, an early
Duty task mismatch had concealed later obsolete location and document-history
controls. Open the focused task or supporting disclosure through its current
visible action; retain the same saved-record, permission, private-file and
recovery assertions. A valid correction can repeat a status label in history:
identify the intended event by its saved note/record context rather than assuming
one label or accepting an arbitrary first match. Count only complete actual
journeys, retaining all failed-prefix and cleanup evidence separately.

For translated copy, `Text` returns a text node. An exact text locator can miss
a visible sentence when its semantic container also contains an action. The
revoked Tracking screenshot showed the correct ended message and reentry button,
while the old locator returned false. Scope the unique status container, retain
the intended message and real action checks, and capture the affected guest tab
before cleanup. Never add product wrappers or weaken denial checks just to
satisfy an incidental DOM assumption. Keep cropped analysis evidence separate
from untouched listing screenshots when a full-frame image is ambiguous.

Navigation can write data: opening an Available driver's Home starts its
foreground Phone reporter when geolocation is granted. The December7 legacy
navigation smoke test therefore changed one protected local example's projected
location even without an explicit Save. Use a disposable owned driver/vehicle for
these journeys; curated examples with genuine device observations are not safe
read-only fixtures. Keep an exact before-image and canonical signature recipe,
including the same fields/hash algorithm/timezone. A mismatch requires cause and
before-image verification before a compare-and-swap recovery; never re-date a
real observation or restore a broad database to clean up one test side effect.

December7 local browser qualification: repeated connection loss/loading states
were traced to Next's explicit `Server is approaching the used memory threshold,
restarting...` development log, first with a4GB heap and later with6GB after many
routes compiled. The installed Next15.5.29 development listener explicitly
restarts above80% of V8's heap limit after a request; process RSS is not that
heap measurement. Preserve those failures as infrastructure evidence; do not
increase assertion timeouts, weaken permissions or classify them as production
crashes. At a completed test-batch boundary, verify the owned PID/cwd/port,
inspect host headroom, restart only that server with a bounded allowance, await
HTTP200 and replay the interrupted whole task. The32GB shared Mac used an8GB
allowance for the next batch; its outcome remains recorded separately. Keep
other agents' processes and user applications running. A production build and
actual deployed/runtime checks remain distinct gates from development recovery.

For a browser failure that passes locally, compare the maintained server command
before another retry: this CI uses development Turbopack, while a dependency
symlink outside the checkout forced a local Webpack fallback. Reuse identical
locked dependencies as a real APFS copy-on-write directory instead of downloading
them or changing the runner. The November16 clone took6.107s; the exact mobile
case then passed in15.2s, leaving the remote assertion cause unconfirmed. Emit
the existing allowlisted typed evidence on failure and separate grouped
assertions; do not replace a missing diagnostic with another blind rerun.
The subsequent typed CI observation isolated aggregate alert-text equality:
alert/recovery/no-request guards passed, while the whole container snapshot
differed. Verify the known visible error message, its state and the named usable
recovery control separately; a container that also holds an action is not one
copy contract. Preserve denial, automatic refresh, explicit correction and
HTTP400 checks. The actual remote text difference was not retained, so whitespace
is a hypothesis, not proof. Corrected desktop/phone cases passed in20.0s without
retries; no production component or timeout change was needed.

| What went wrong | Required prevention | Detailed record |
| --- | --- | --- |
| A scan policy hashed Markdown's opening backtick with a mailbox; its test repeated the same regex and selected its input by that digest. Green CI then rejected the real production build. | Parse surrounding source syntax independently, compare the bare literals from two sources, and exercise the actual CLI. Reject formatted/changed configured bytes and missing production fields. Never normalize the provider value, broaden exclusions or change SMTP to make a guessed hash pass. | NR-80; production6af67d14b459c7cc43f7212c; tests/netlify-delivery.test.mjs. |
| Main CI stopped before browser tests with only an unrecognized Supabase-start failure; the wrapper discarded the captured subprocess result. | Emit only typed phase/process facts, bounded counts/timing and fixed boolean indicators before cleanup. Keep raw CLI output private. A process/capture error or earlier registry warning must not authorize recovery; preserve the original failed run and qualify diagnostics before another replay. | NR-77; CI43322153313; `scripts/ci-start-local-supabase.mjs`. |
| Green GitHub CI and a Netlify provider label `manual` hid enabled automatic publishing whose builds fail secret scanning. The previously published manual artifact stayed live. | Independently inspect main protection, main CI, provider auto-publish state, actual scan result and published artifact. Keep scanners enabled; reconcile exact-source promotion authority before repairing the automatic path. A connected Supabase account does not provision a missing Actions advisor credential or local Docker runtime. | NR-75; November12 housekeeping in [PROGRESS](PROGRESS.md). |
| A provider Capacity browser test began its second URL visit after checking only that the old public tab was absent. That check could pass before the first server redirect reached the provider's final Home URL; CI later failed at the second redirect assertion while five local replays of the older test passed. | When testing consecutive redirects, await the exact first destination before starting the next navigation. Use a full document load for the second visit and assert its final destination; do not treat absence of an old control as navigation completion. Run repeated phone-viewport checks and retain the CI failure while the repaired case is qualified. | PR29 CI43092582392; `tests/e2e/unified-capacity.spec.ts`; November11 focused replay. |
| CI browser checks read Tracking approval before its POST completed, compared an old map empty-state phrase, and measured a short Tracking form before its layout settled. On a 320px phone the action also sat exactly at the panel edge, leaving no room for font differences. A second Tracking progress test repeated the approval race. | Await the exact mutation response before checking saved state, and audit every test using that action; compare user-facing strings with the active component; poll the final geometry and leave real space around phone actions. Run the affected desktop and phone cases locally before the next CI push. | CI40524318756 and CI40533181740; `tracking-completion-review.spec.ts`, `tracking-progress.spec.ts`, `market-performance.spec.ts`, `public-app-shell-review.spec.ts`; October27 local replay. |
| A new cargo-photo control cleared the empty Driver map but covered the Preferred corridor button on a saved vehicle map at 320px. The timed browser test also exposed a corridor removal that reached the database while the saved summary still said Route. | Test both empty and populated maps after resizing to phone width; click every adjacent action, then verify the saved record and summary together. Keep a successful removal reflected locally while server refresh completes; failed removal must retain the record. Diagnose a timed action from the final screen before extending its limit. | FEAT-CAP-001; `tests/e2e/truck-regular-editors.spec.ts`; `tests/truck-regular-editors.test.mjs`; CI40498537467 and October27 local replay. |
| Migration 218 added two intentional public capacity fields, but historical optimizer tests still required byte-for-byte parity with older function snapshots. CI stopped at the first stale assertion, hiding three more affected suites until local continuation ran. | When an output contract changes, audit every old-versus-new projection test before CI. Compare the full historical projection after excluding only named new fields, assert those fields separately, retain order/cursor/permission checks, and run the required SQL suites in CI order locally before pushing. Never change a product function merely to satisfy a stale snapshot. | FEAT-CAP-001; migration218; `capacity-discovery-noop-guards.sql`, `profile-search-page-cost.sql`, `public-provider-map-page-cost.sql`, `public-map-assigned-driver-cost.sql`; CI40462458298. |
| A plain local Next preview was started while the demo GPS bridge remained active. Gateway requests returned 401 repeatedly, the browser preview became slow, and demo movement paused even though the bridge container was running. | Before resuming the bridge, use the protected `start-local-web.mjs --check` and launcher, confirm `/api/health`, then run one bounded demo-motion cycle and `verify-demo-gps-local.mjs`. Treat container health alone as insufficient evidence of a fresh Capacity position. Stop only the scoped bridge if 401 responses recur. | `infra/telematics/README.md` local gateway procedure; October27 bounded restart and pipeline check in `docs/PROGRESS.md`. |
| Public-profile search preserved an older Partial/Area exclusion while map/private offer tests passed; optimization parity also preserved that defect. | Exercise each active consumer entry point against the accepted offer model. Assert positive results and full account projection through the actual dispatcher, plus whole-offer, AND-filter and privacy negatives; legacy-output parity alone cannot prove intended behavior. | FEAT-CAP-001; migration217; `tests/sql/capacity-offer-union.sql`. |
| Three new SQL parity suites passed locally but were absent from required CI validation. | Register each suite in its required job alongside the test change, and prove the job executes the suite rather than merely storing its file. The workflow regression fails when a registration is missing. | FEAT-CAP-001; `tests/ci-browser-gate.test.mjs`; `.github/workflows/ci.yml`. |
| The fixture verifier retained a two-badge limit after public vehicle authority changed to three separate categories; the fresh CI import failed before browser tests. | Test the verifier's assertion against the actual public authority projector, including wholly unverified and expired states. Require ownership, permission and operating licence separately; retain duplicate/unknown/date/expiry denials. Verify current API rows locally before another CI push. | BASE-DEP-001; `tests/fixture-provider-authority.test.mjs`; CI40408008712. |
| The last setup verifier and two fixture importers retained morning Featured hours after new writes required the evening window. The next CI stopped there after11 earlier verifiers passed. | Review the entire shared setup chain together. Use one fixture schedule helper backed by the real current defaults and validator; exercise every supported provider count and every producer offline. Keep historical read compatibility separate from current fixture writes. | BASE-DEP-001; `tests/supabase-fixtures.test.mjs`; CI40410314142. |
| Search SQL tests still required employee discovery and parity with a retired implementation after account-only discovery changed the contract. | Run the complete affected rollback batch on current function definitions before another CI. Use a current full projection plus explicit intended positives/negatives, and build internal test rows through the actual caller. Cache duplicate provider/query fixture scans; the corrected caller check fell from a120s timeout to74.974s without raising limits. Preserve clone-only security/data differences rather than changing grants or waiving CI. | BASE-DEP-001; two search SQL regressions; `.local/ci-sql-audit-20261026/`. |
| A finite local installer committed its intended function, then returned only `RuntimeError` from verification; discarded stderr and an unchanged stage left the failed check unknown. | Retain fixed command stages and protected diagnostic output. After failure, stop writes and independently verify installed source, permissions and data before a separately authorized postcheck. Serialize long SQL verification with browser/build work; elapsed time alone does not establish the cause. | BASE-DEP-001; October26 migration217; `.local/capacity-offers217/apply-failure-independent-readback.json`. |
| `npm test` relied on an implicit TypeScript loader available in newer Node installations, while `.nvmrc` pins22.16. Selecting that documented runtime caused15 loader failures before the affected tests ran. | Run gates on the pinned runtime and explicitly enable its supported type-stripping mode. Preserve worker limits and test selection; verify real imported-TypeScript cases before another full gate. | BASE-DEP-001; `package.json`; October25 Node22 loader probe10/10; initial failed gate preserved under `.local/release-20261025-focus/quality.log`. |
| The Driver map's scrollable action rail had no keyboard-accessible element while all four buttons were disabled before hydration. Earlier ready-state audits did not expose it; authenticated Axe failures also lost their role/route and analysis stage in sanitized CI output. | Audit the actual server-rendered disabled state as well as the hydrated screen. Keep labeled scrollable rails keyboard focusable with a visible focus treatment. Report only fixed role/route/stage/error enums and known Axe rules; distinguish an analysis rejection from a returned violation instead of assuming they have the same cause. | FEAT-UIX-001; BASE-DEP-001; `tests/e2e/accessibility.spec.ts`; October25 local14-case review and CI40229087647. |
| A three-person Tracking browser test timed out in CI, but sanitized output retained only its declaration line; raw logs contained no stage, so the stall could not be located. | Give long workflows fixed named steps. Emit only reviewed stage enums and bounded timings from failed steps, never arbitrary step titles or error bodies. Preserve first failure through cleanup, reproduce one case locally, and keep unknown CI causes explicit. | BASE-DEP-001; `scripts/ci-browser-shard.mjs`; `tests/ci-browser-gate.test.mjs`; October25 focused Tracking replay54s. |
| On installed Android, Refresh and failed Sign in kept the accessibility name “busy” after loading. Visible text alone did not reset React Native's native content description. | Keep an explicit translated action name while a spinner replaces button text. Test ready/loading/retry semantics and inspect the actual installed Android hierarchy after completion; Expo rendering alone cannot detect native description retention. | FEAT-MOB-001; `apps/mobile/tests/button-accessibility.test.mjs`; October25 installed review. |
| An APK with no output filters was called universal without inspecting its native libraries. It contained ARM64 only and crashed on an x86-64 emulator at `libreactnative.so`. | Inspect actual APK/AAB ABI members and required runtime libraries; report supported ABIs explicitly. Install and cold-start the artifact on the selected ABI before claiming compatibility. Output metadata alone does not prove runtime coverage. | October25 code10, `.local/play-code10-20261025/`; original SHA256 `1195fbbc…cdde66`; ARM64/x86-64 rebuild and installed qualification remain separately recorded. |
| The October 25 release review described promoting an uploaded Netlify draft before its deploy context was checked. The draft was ready as a package but used `deploy-preview` context; its health endpoint returned 503 because production-only settings were absent. | Before seeking release approval, read the draft's actual context and cold-start health. If required secrets are production-only, keep the draft unpublished, reuse the verified bytes through an authorized production-context upload, then independently read the published deploy ID, context and live health. Do not widen secret scopes to make a preview pass. | NR-69; `docs/PROGRESS.md`; protected `.local/release-20261025-ae03/` receipts. |
| The Featured-team permission SQL test selected a saved tractor and changed only its cargo configuration to the next weekday's courier type. The database correctly rejected that impossible tractor/trailer combination, stopping a documentation PR before browser CI. | For a test of Featured invalidation, choose a saved non-trailer vehicle, change its category and cargo configuration together to a valid type outside the saved day's theme, assert that such a fixture exists, and roll back both fields. Keep the vehicle constraint and the Featured invalidation assertion intact. | FEAT-FTR-001; `tests/sql/featured-team-permission.sql`; PR21 CI 40038949581 attempt 1. |
| Main CI on the same PR-green source intermittently failed the provider-onboarding cleanup and timed out a guest-history browser case. A local replay also hit a shared preview port before its process owner was checked; the port belonged to another project. | Verify a test port's process owner and backend target before browser use. Run one failed-job-only CI retry, retain the original failure, and classify slow navigation separately from product behavior. Before the next product release, make cleanup preserve the first test error and give these long synthetic workflows useful stage diagnostics; do not silently raise timeouts or remove privacy assertions. | PR16 main CI 40032518930 attempts 1–2; FEAT-FLT-001 and FEAT-GST-001; current progress. |
| A handover SQL test borrowed today's rotating Featured slot for its future-day denial. On a day with another vehicle category, neither handover vehicle had a slot and the test failed before exercising the intended guard. | Create the exact Featured conflict inside the test's rollback transaction; prove the test also passes after removing all pre-existing slots for its vehicles. Do not make a durable safety test depend on today's demo roster. | FEAT-SIM-001; `tests/sql/demo-world-atomic-handover.sql`; PR16 CI 40025173293. |
| A new GPS browser spec added intentional demo-only skips without updating the reviewed skip inventory, so two otherwise passing CI shards failed. A vehicle-card test also required no scrolling for a changing demo record even though long cards are designed to scroll inside the dialog. | Keep the skip inventory matched to every `test.skip` declaration with the fast local gate; review new browser specs before a full CI run. Test that a long card stays within the viewport and its last action remains reachable, while still rejecting horizontal overflow. | CI 39971409111; `tests/ci-browser-gate.test.mjs`; `tests/e2e/truck-profile-layout.spec.ts`. |
| A local shared-capacity verifier granted temporary access to a public demo vehicle, changing its audience to Both. Its cleanup removed the grant but left the audience changed. A long-lived clone had public-only state and hid this fresh-CI mismatch. | Snapshot the exact fixture policy before the verifier, run both scenarios inside one `try/finally`, restore changed policy through the normal owner command, and compare downstream state. Reserve the handover pair from imported private sharing, but never weaken the handover audience guard. | FEAT-SIM-001; `scripts/verify-supabase-shared-capacity.mjs`; `tests/sql/demo-world-atomic-handover.sql`; CI 39931165048. |
| The Expo Tracking browser harness waited for Refresh while shipment progress was collapsed; its response waiter timed out and made a hidden control look like a slow API. Repeated synthetic sign-ins then met the normal OTP rate limit. | Follow the visible user path: open shipment progress, wait for Refresh to become visible, then pair the click with its response waiter. Stop after a bounded failed attempt and classify navigation, API, and test-data limits separately. | FEAT-TRK-001; protected `.local/demo-tracking-lifecycle-191/auto-refresh-expo-local.mjs`. |
| Mobile sign-in showed the code-entry screen even when Supabase rejected the email request; a browser test then waited for a code that was never sent. | Check the returned provider result as well as thrown errors before reporting success. Test acceptance, returned denial, rate limiting and thrown failure; verify an actual inbox code separately from a UI handoff. | NR-72; FEAT-IAM-001; `tests/mobile-otp-delivery.test.mjs`. |
| A search of a protected local runtime file printed its demo signing secret into a private tool trace. | Never search or print protected environment values to learn their names. Read only an explicit allowlist of key names, and rotate a local secret promptly if its value reaches tool output. Keep the replacement out of commands and logs. | NR-71; FEAT-SIM-001. |
| A shared filter refactor changed document groups from a keyed object to an array, but one web state initializer still derived keys with `Object.keys`. The typecheck passed; the first browser flow crashed the Capacity page. The next browser retry also exposed a stale test selector that waited for an obsolete button label. | When changing a shared value's shape, search every consumer and state initializer; add a real-rendered web and Expo workflow assertion for all groups before a wider gate. Update affected E2E selectors in the same change and use role-specific locators when an action and its field share an accessible label. | NR-70; FEAT-CAP-001; `.local/product-audit-20261021/filter-parity-review/`. |
| A responsive map test checked only vertical clearance at 390px; its later 320px capture showed the action rail overlapping the location dock. | At every supported width, test actual two-dimensional overlap after each viewport resize. Keep touch targets intact and reflow controls when the smaller viewport cannot fit them. | FEAT-CAP-001; `.local/dashboard-task-fleet-20261021/manager-capacity/`. |
| A no-build deployment omitted adapter-generated image routes; healthy APIs and valid source images hid broken optimized images. | Inspect the installed CLI's resolved configuration, preserve the exact build's required adapter routes, and test real optimized images at two widths plus private-file proxy denial after publication. Keep preview environment limits explicit. | NR-69. |
| New instructions were sent to a completed agent with a message that did not start its next turn. | Start idle-agent work with `followup_task`; use messages for active work. Confirm the task is running before waiting for its result. | NR-68. |
| Playwright intercepted requests to attach synthetic loopback rate-limit identities. Combined with the PWA worker, Chromium reported the redirected page's 200 on the original POST even though Next returned 303. | Keep the worker out of the routed HTTP-status tests. Opt in explicitly for install and offline browser tests, and verify installed navigation separately using real Chrome. Preserve 303 checks and saved readbacks, and check whether an actual error appeared after the redirect. | CI 44985345118; isolated Chromium redirect reproduction and focused desktop and phone checks. |
| Old fixtures, button labels and palette assertions survived changed workflows; CI exposed them one at a time. A sandboxed browser launch failure initially obscured the real test results. | Before the long browser run, search affected E2E files for retired labels, layout bounds and colors; compare each assertion with the actual reviewed screen. Launch one bounded Chrome test first and classify a launch failure as infrastructure, then run the complete focused set. Fix all known stale assertions together without weakening behavior, privacy or save checks. | NR-21; current focused audit in [PROGRESS](PROGRESS.md). |
| The account-network candidate reached full CI with stale browser routes, post-verification signup choices and a reused inactive demo alias; all eight shards failed. Local repair then found selected Expo controls missing web ARIA state, a saved signup leaving recovery after a transient refresh, and a native component test harness that lacked newly used React hooks. | Before the first full CI push after navigation or onboarding work, inventory affected E2E files and fixture identities, run changed tasks locally on desktop web, phone web and Expo, and require native lint/typecheck/tests/export separately. Update component harnesses when hooks change and assert the resulting behavior. Use canonical destinations, actual accessible state and scoped synthetic actors; navigate to a workspace only after the refreshed session is `ACTIVE`. Preserve the first failed CI run and rerun the complete gate only after focused failures are resolved. | PR22 CI 40173149817; FEAT-IAM-001, FEAT-CAP-001; focused evidence in [PROGRESS](PROGRESS.md). |
| One accessibility test audited fourteen signed-in pages in a single two-minute case. It timed out before naming the slow page, while a light success button hid white-on-light text. | Keep contrast checks on real pages and make each audited role/route independently selectable. On a timeout, isolate a page and verify the product issue instead of repeatedly raising the entire test's limit. | October 22 Chrome Home, Verification and phone Home checks in [PROGRESS](PROGRESS.md). |
| Root quality passed while the separate Expo job still had a React render violation and stale native test harnesses. A local `.env` supplied private-demo recipients that fresh CI did not; its old GPS assignment, positions and private grants hid Tracking/Admin setup gaps. Today's Featured slot reached the handover guard first, and the schedule could feature a driver on another vehicle. | Before pushing a web/mobile candidate, run the mobile CI command (`typecheck`, `lint`, tests), strict translation audit and Android export locally. Make disposable CI fixture inputs explicit. GPS/privacy tests must create their own assignment, fix and viewer grant within rollback transactions. Rehearse handover tests with today's Featured slot and a driver-only slot; preserve the actual guard order and test each denial separately. Never infer fresh CI state from a long-lived local clone. | CI 39893225119, 39918207704, 39919541489, 39921189444, 39922838582 and 39924302264; focused repair and 328/328 native tests in [PROGRESS](PROGRESS.md). |
| A permission-limited `kill(pid, 0)` probe returned `EPERM`, and the local demo runner incorrectly reported its live process as stopped. | Distinguish `EPERM` (process exists but cannot be signaled) from `ESRCH` (process is absent); test both outcomes and invalid PIDs, and verify local runner state before attempting a restart. | FEAT-SIM-001; `tests/demo-motion.test.mjs`; current evidence in [PROGRESS](PROGRESS.md). |
| A read-only simulator audit joined each target to its full Capacity history and overstated the number of motion targets. | Count exact primary target IDs before one-to-many joins, or reduce child history to the current row before counting; verify the final installed binding instead of inferring scope from a join result. | FEAT-SIM-001; local schema evidence in [PROGRESS](PROGRESS.md). |
| Five-second GPS/phone demo writes caused the local web and status checks to time out during an active run. | Model a realistic 30-second reporting cadence, probe the app while movement is active, and verify both leases are off after the bounded run. Do not test only the final database state. | FEAT-SIM-001; `tests/demo-motion.test.mjs`; local evidence in [PROGRESS](PROGRESS.md). |
| A restricted-shell check was mistaken for missing Node/Docker/local services, and a detached simulator's start acknowledgement was mistaken for a running process. Its status file was overwritten while an older backend lease remained active. | Use the installed NVM Node path explicitly and make one authorized read-only check of local Docker/loopback before declaring services unavailable. For detached motion, check backend leases as well as the PID before replacing state; record sanitized failures and verify saved ticks before claiming motion. | FEAT-SIM-001; October22 recovery and verification in [PROGRESS](PROGRESS.md). |
| A stronger missing-value check exposed a fixture selecting the wrong randomly ordered device. | Select the exact created record by identity; deliberately sort a competing record first and prove the original check fails. Source review and one random passing run do not establish determinism. | NR-64. |
| A browser test scrolled during screen loading and asserted a redirected page before its response completed. | Wait for the actual target, preserve normal scrolling and viewport bounds, and await exact navigation completion. Diagnose client log-output refusals instead of blindly retrying downloads. | NR-65. |
| Passing compilation, small fixtures or structural checks were treated as enough evidence of a working flow. | Exercise the actual actor, save, authoritative state, denial, recovery and realistic scale. Label static, browser, native and hosted evidence separately. | NR-08, NR-29, NR-33, NR-56. |
| UI performance work changed the experience; internal notes and generic cards reached customer presentation. | Preserve the agreed task and visual hierarchy. Review actual desktop/phone states; keep implementation notes out of product copy and promotion. | NR-13, NR-28, NR-38. |
| Existing Featured demo fleets became ineligible under new fleet-publication rules, while isolated rotation fixtures still passed. | Rehearse the update against existing saved rosters and account states. Before publication, compare stored slots with the actual public projection and diagnose an unexpectedly empty scheduled day. Do not invent verification or weaken eligibility to fill it. | NR-67; FEAT-FTR-001. |
| Featured rotation was not checked across later dates and repeated rounds. | Advance the clock, exhaust a round, start another, and preserve manual days/history. Test isolated persistent writes. | NR-21, NR-34; FEAT-FTR-001. |
| Map geometry, overlapping controls and refresh behavior were checked on only one surface. | Verify public/private and selected states at phone/desktop sizes, real geographic bounds, reachable close/retry controls and preserved camera/selection. | NR-30, NR-35, NR-36. |
| Native refresh and area changes lost the current workspace or authenticated state. | Exercise transient failure, recovery, sign-out and Marketplace/workspace switching without silently resetting the user. | NR-31, NR-32, NR-42, NR-52, NR-55. |
| Public identity, private files, reviewed authority or erasure were inferred from incomplete projections. | Keep private/public fields distinct; verify exact subject, file authorization, expiry/revocation, and all retained/new stores. | NR-10, NR-12, NR-23–27, NR-40, NR-48–49, NR-54, NR-58–60. |
| Ownership, assignments, permissions and old paid access were conflated. | Test current owner/employee boundaries and every relevant state transition, including suspension/restoration and no-plan access. Preserve historical records. | NR-09, NR-17–20, NR-39, NR-41, NR-46–47, NR-57. |
| Database containment or a successful migration was mistaken for full security. | Keep RLS, ACL, request guard, private-file, extension and advisor checks independent. Never bypass ownership or restore broad settings after ambiguity. | NR-01–07, NR-43–45. |
| A function-security warning appeared only after hosted migration. | Mirror first-party search-path checks in the local catalog gate. Preserve function authority and test search/map performance before applying SET; private visibility does not waive hardening. | NR-66. |
| Release work renewed backups too early or restarted packaging for unchanged artifacts. | Finish stable gates first; preserve immutable packages and prove executable equality. Refresh short-lived prerequisites only when ready to use them. | NR-08, NR-61. |
| A source-code suspicion was briefly treated as a confirmed privacy/control failure. | Compare the literal product promise, accepted contract and actual code path; trace caller/input reachability before inventing a negative case. An impossible internal prop combination is not a user defect, and omission from a partial page is not an authority denial. Distinguish source inference from observed traffic before blocking release or changing declarations. | NR-27, NR-62; October26 launch peer-review dispositions. |
| During a shipment UI review, a valid US phone location beside an Ethiopia route was treated as a defect and a camera change was proposed. The owner corrected the scope before implementation. | Separate record validity from interface usability. An unusual location or example record does not authorize changing its data or map behavior; fix the requested layout and controls, and confirm a data defect before expanding scope. | FEAT-TRK-001 October26 provider-detail acceptance. |
| Browser controls attached to another Chrome instance, causing repeated requests to the owner. | Verify the controlled process and exact app/tab before inferring missing login or state. Respect unavailable controls without reading profiles or secrets. | NR-63. |

## Routine while working

1. Read the short current checklist and relevant contract; record the change's
   test impact. The product brief, PROGRESS and traceability index have distinct
   purposes; their linked histories are evidence on demand, not routine context.
2. During investigation, collect useful bounded timings and failure categories.
   Stop blind retries after one controlled attempt.
3. Consolidate findings, then run one focused verification set. A green result
   does not prove an assertion is testing the intended behavior.
4. Before the long gate, check that no known stale fixture or unresolved finding
   remains. Run one complete gate on the exact reviewed source.
5. Reuse evidence that is still valid. Refresh expired prerequisites without
   changing their original timestamps, approval history or artifact provenance.
6. Before finishing a substantial task, record any new recurring waste and its
   verified improvement. Do this proactively; the owner should not have to
   discover the same inefficiency or ask for the lesson to be written down.

These are agent instructions and review obligations. Existing CI tests enforce
their specific technical contracts; this document does not itself enforce
semantic review, provider permissions or an independent approval boundary.

## Practical delivery loop for this project

The working setup is VS Code, Node22/Next15, Node24 for the separate Expo/RN CI job,
GitHub Actions, local Supabase/Docker and immutable web/Android artifacts. Keep
using those tools; optimize the slow step before introducing another service.

| Area | Working rule | Verification and cost |
| --- | --- | --- |
| Product and code | Identify the changed observable contract, then update its fixtures and tests with the implementation. Check adjacent surfaces using the same component or API. | Focused tests and real saved outcomes; no whole-repository audit for every small change. |
| Agent work | Keep the active task and decisions in existing documents; give agents disjoint files and one owner for shared helpers. Resume from completed receipts. | Compare source hashes and actual results; do not restart completed work after compaction or agent failure. |
| VS Code/browser | Debug one named test with Playwright's inspector or existing Chrome harness. Prefer role/label locators and waiting assertions over DOM-shape assumptions or sleeps. | Preserve actual desktop/phone tasks, persistence and denial checks. Browser traces may contain secrets: local protected capture only, no automatic public upload. |
| Admin queue CI | A local diagnostic file is lost unless the runner consumes or uploads it. Retain only typed JSON and the original assertion line; replay a fixed case on desktop and phone, stop on first failure, and keep unknown causes explicit. | NR-78; browser-workflow-evidence privacy tests and focused selector tests. |
| CI ports | Fixed55320–55329 ports can conflict before migrations. Reserve them from automatic allocation on disposable hosted Linux runners, preserve/read back the existing set, and retain only fixed bind-service enums. Do not kill unknown listeners or treat a broad indicator as retry authority. | NR-79; preservation/refusal/fake-kernel tests and actual focused startup qualification. |
| Scripts and CI | `npm run tools:workflow:setup` explicitly installs checksum-pinned actionlint in ignored `.local/tools`; `npm run check:workflow` parses operational JS and checks workflow syntax/expressions without executing scripts. | Runs in local quality and early CI validation. Behavioral runner tests still prove retry, skip, failure and diagnostic contracts; static checks cannot establish those. |
| Local resources | Run browser and root unit gates sequentially; keep the two-worker unit cap. Keep separate app ports, databases and process ownership. | Existing full quality passed in46.27s at the earlier checkpoint; compare future measured runs rather than promising an unmeasured speedup. |
| Gate runtime/output | Use the runtime declared by each CI job, rather than applying the root Node version to mobile. Choose an explicit TAP reporter when parsing test output. | The October26 Node24 native run emitted the spec reporter; an initial TAP-only scan missed its seven failed-case names despite correctly retaining exit1. The protected log preserved all failures; the subsequent bounded scan classified them before any CI push. |
| Preview source identity | Local interactive Expo previews omit CI so Metro watches edits; use CI for frozen gates/exports. After a restart or source change, inspect the HTML-served bundle URL and verify its hash/current entry, tab order and labels before reviewing a role. | October26 port8084 served an old cached CI bundle despite current files on disk; its first-entry result was invalid for the candidate. A scoped cache-cleared restart restored the current bundle. A listening port and packager status do not prove the source revision. |
| Production-mode local review | Inspect the actual runtime's feature-specific health blockers before starting a write journey. HTTP200 and successful Supabase sign-in do not qualify application email or Tracking signing. Preserve production guards; use isolated local test configuration and a loopback delivery sink, without production keys or rekeying existing records. | October26 local HTTPS resolved the callback gate; separate application email and Tracking-key gates then stopped fixture creation before records existed. Protected local receipts distinguish those setup failures from product defects and real delivery. |
| Existing filter parameters | Verify the meaning of a reused parameter against each advertised offer shape before making it the default UI path. Cover Area/Route queries against current/Preferred Area/Route offers and both capacity states, then perform one real account search with a known positive vehicle. Serialization and layout tests alone do not prove matching. | October26 broker Area search rejected a visible Route endpoint because the old Area parameter meant area offers only. The red pure/SQL regressions and migration213 repair are in FEAT-CAP/GEO-001, `tests/audit-geographic-matching.test.mjs` and `tests/sql/capacity-offer-union.sql`. |
| Database rehearsal | For DDL against an existing preview or hosted schema, preserve object owners and grants in the disposable restore and execute the rehearsal as the intended migration role. A `--no-owner` restore proves behavior but cannot prove that role may alter the original objects. Stop on an ownership denial; do not switch to a stronger role without the exact reviewed scope. | The October22 profile-copy rehearsal with `--no-owner` passed, but preview migration197 failed on `supabase_admin`-owned objects. An ownership-faithful clone then reproduced the intended role and passed while preview controls stayed off. |
| Shipping | Keep existing same-branch CI cancellation and npm caches. Reuse immutable packages only after source/byte equivalence and current required checks. Refresh short-lived backups last. | Do not add duplicate jobs, hide failures, change freshness windows, re-sign changed files under old approval or rebuild solely because a test/document changed. |
| Cost | Keep PostgreSQL/local Supabase tests and the authorized local Android build fallback. Use real-phone testing for native capabilities when available. | No new managed service. Expo web preview does not prove native permission, location, notifications or installed-app behavior. |

Workflow quality includes time, repeated attempts and useful failure evidence,
alongside correctness, security and maintainability. When a step wastes time,
record its observed cause and the smallest verified improvement in the existing
register/checklist. Do not create a daily transcript, a new framework, redundant
rules or blanket approval gates. A recurring script should have explicit inputs,
target checks, bounded failure and meaningful negative tests; a disposable
one-time operation does not automatically need a permanent utility.

November 15 CST continuation (NR-61/76): use existing application ports and
guarded database controllers, with thin Netlify transport/scheduling adapters.
Start with one reproducible GPS fixture: report, verify saved database state,
exercise the actual map, then stop and prove no further write. Follow with Phone
privacy and Capacity before expanding to the cohort. Check current installed
preconditions together; keep fixture setup disposable and tests rollback-only.
Before a long run, retain a fixed operation ID, safe SQLSTATE or explicit unknown,
bounded byte/status counts and duration; raw SQL, records and errors stay private.
After one controlled retry, distinguish product, fixture and infrastructure
causes before repeating. Reuse unchanged passing receipts and an available
identity-verified initialized isolated database. Reserve full backup/restore for
release or production-specific diagnosis; it is not routine feature setup.
Keep local services lean and heavy jobs serial. These are manual workflow rules;
neither this note nor a reviewed, unexecuted diagnostic installs enforcement.

November 16 CST fixture follow-up: match the actual LOCAL ledger and hash-verified
function overlay as explicit preconditions; do not invent hosted ledger 227 or edit
history. Keep local fixture, archived-source and product evidence distinct. A
4.948 s guard refusal preceded commands; diagnosis led only to a LOCAL guard fix.
V12 native/positive-C setup passed before Capacity returned `POLICY_REQUIRED`.
A three-second same-container repeat matched the stderr hash and located normal
`require_content_policy` → publish → Capacity executor calls. Check actor consent
and synthetic readiness before the cohort; already-consented local fixtures do
not establish snapshot readiness. Preserve the source-B failure and guard; no
PostGIS cause, hosted consent backfill or later B success is established.
Before long scenarios, check normal policy acceptance and actual current
publication eligibility, including qualifying fleet ownership or financed licence
facts. Do not fabricate reviews, backfill hosted consent or bypass guards. This
is manual readiness guidance, not an installed gate or a later B success claim.

Historical tooling checkpoint, preserving its original counts and timings:
the first measured static run parsed104 scripts and linted the workflows in
7.917s. A second run with project-local ShellCheck0.11.0 passed shell analysis
and the same104 script checks in7.317s. All40 focused tooling/runner checks pass,
including malformed workflow/script rejection and parse-without-execution.
These were local results. The complete source audit and1028-test local quality
gate passed while exact-source CI and release were still unfinished at that
checkpoint. [PR37's final receipts](https://github.com/falmata-tech/loadgistic/pull/37)
subsequently establish the merged `520328b` delivery baseline, all 16 PR/main jobs
and actual automatic production publication. Use [current progress](PROGRESS.md)
for the next implementation task; do not repeat resolved preparation from this
historical paragraph or relabel its older measurements.

## Overall setup assessment

November15 fixture follow-up: a full1,567-case run retained17 failures after a
focused planning pass. Updating the size/local-only policy requires checking old
geography consumers too: six exact corridor evidence rows were outside the13
mutable-target reservations, and a profile-history scenario pins its page and
Preferred baseline. Preserve the complete authored input graph, not just target
vehicles. A city used as its own Area vertex is not an enclosing boundary; use
actual surrounding settlements and validate again after canonical resolution.
The repaired focused33-case run passes in8.245s; local data correction, actual
affected review and the full replay remain separate evidence. Do not push a new
CI while a known fixture finding is unresolved or report progress from the log
tail without first checking its failure summary.

The next complete attempt passed all1,572 cases but TypeScript rejected a new
generic React hook call and an inferred callback parameter under the existing
offline React shim. Follow the repo's argument-assertion/explicit-parameter
convention instead of weakening types. After the two type-only corrections,
TypeScript and nine focused keyboard cases pass; a saved comparison proves
the transpiled runtime AST unchanged. Preserve the failed combined receipt,
reuse unchanged runtime/browser evidence, and require complete exact-source CI
rather than calling the failed local command green.

The first installed PG15 race-runner attempt failed in0.2s before any race, but
kept its only stage/code in an ignored private file. Private captures excluded
from artifacts cannot be the sole CI diagnostic. Emit fixed allowlisted stage,
code and category values in the final receipt; test the real CLI with fake
processes to prove unknown text remains private and preflight fails before
backup/setup/drop. The diagnostic-only27-case check passes in11.616s; use the
focused disposable lane to identify the cause before another full CI. Never
infer a SQL-version defect from zero race counts or upload private evidence.
The focused120cb7d lane then stopped before pilot setup: atomic handover's
held-lane test inherited cap-public-103 as Empty from the removed size-based
importer override. Its actual saved Partial state correctly triggered the older
capacity guard first. Author the exact rollback-only Empty precondition when
testing the later hold, and retain a distinct Partial/no-state-change denial.
Fixture repair must not reinstate the size rule or reinterpret the earlier
refusal as a failure of Manual-lane protection.
After that fixture repair, the typed diagnostic identifies local supabase_admin
authentication before any race; the strict major check passes. Use the existing
password only within the verified container for every connected admin client,
with fixed role/clone arguments and no fallback or host/argv/log disclosure.
The31-case check passes in6.209s and the real read-only PG17 wrapper query passes;
fresh PG15 race/restore proof remains separate. Replace a hardcoded unchanged
claim with explicit not-performed verification rather than reporting a
declaration as an observed primary snapshot.
The next archive refusal is a distinct PG15 behavior: re-enrolling an extension
function records its current ACL as initial, so a second pg_dump may omit an
unchanged ACL. A matching current/initial hash is insufficient when current
CREATE defaults differ. An empty12.489s actual pg_graphql/helper probe verifies
both restore shapes and counterexamples. Pin owner/metadata and archive shape,
prove same-role/schema recreation on the disposable clone before fixture commits,
and check recreated ACL before enrollment plus final equality. Keep primary
capture read-only, retain the one-entry flow and refuse drift/unknown shapes.
The41-case focused check passes in5.209s; full Supabase races/restoration still
need CI. Mark a failed proof ATTEMPTED rather than NOT_PERFORMED when it ran.

November17: a disposable PG17 clone lost extension-table RLS/platform grants,
although the shared local source passed the strict catalog check. Source and
fresh-extension initial ACLs differed; never infer effective security from a
successful dump/restore or rewrite `pg_init_privs`. The existing local owner
bootstrap restored only the source grants/RLS; all8,500 reference rows and744
PostGIS functions stayed identical. Clone strict checks and actual browser-role
denial/service transform passed. The maintained clone now checks source security
before creation, applies that owner bootstrap only to its fixed disposable DB,
then verifies effective security before tests. Five focused cases pass in145ms;
the canonical owner-step/strict verification took5.743s (210ms/447ms) without
ownership changes. Independent static review passed; fresh maintained CI clone
creation remains separate. Preserve the original clone failure as history.

Connected Tracking needs actual SQL-to-service wire checks, not just successful
Pending sessions or mocked fields. The broker journey returned503 after SQL
connected because its shipment projection omitted the required saved timestamp.
A rollback reproduction isolated the missing `updated_at`. New SQL wire checks
cover all seven required fields/types and the actual saved value for provider,
owner and guest reads: old projection failed in430ms; core/read/privacy passed
after the one-field fix. The local overlay preserved owners/ACLs/data/ledger.
Keep strict port rejection and the original503 evidence. That bounded failed
journey stopped in25s with cleanup passing; the earlier label failure is separate.

The final phone keyboard E2E reached the correct canonical filter request, but
Next's route response took5,657ms while the URL assertion allowed5,000ms. The
submit handler closes the dialog before navigation commits; a closed dialog is
not evidence of a completed route transition. Await the existing navigation for
the exact selected references alongside Show vehicles, then retain the normal
five-second assertion and90-second test budget. This is test sequencing, not a
product change or a claim to have identified the latency's cause; preserve the
failed receipt and compare the actual submitted query before retrying.

November15 local review: keep optional Expo on the documented one-worker command
and stop it after review. An accidentally unbounded-worker preview was blank at
87.2% CPU/8.9% memory. A single-worker restart without resets completed the first
bundle in121.2s under high whole-Mac load, then a warm bundle in0.867s and settled
at0.4% CPU/496468KiB RSS. Stopping the verified owned PID closed8084 while3100
remained available. This is measured local recovery, not proof that worker count
caused the original hang or permission to stop other projects/system indexers.
Normal-profile cancellation stacks also did not identify an application defect:
app promises caught aborts, a detached-observer counterfactual reproduced the
uncaught branch, and clean-incognito cancellation tasks did not. Do not add global
suppression or disable cancellation without identifying the escaping promise.

This is ongoing engineering housekeeping, not only a response to the October20
incident. Review the relevant area when work exposes friction; do not rerun a
whole-platform audit for each small change. The assessment below concerns the
actual checked-in setup, not a certification of every feature or hosted setting.

| Area | Existing setup / verified improvement | Next useful work, when relevant |
| --- | --- | --- |
| Architecture and product | Existing domain/application/adapters, specs and traceability own observable behavior. | Strengthen a changed boundary rather than rewriting modules wholesale. Retire obsolete positive examples explicitly while preserving history and denial checks. |
| Code quality | Root and mobile TypeScript use strict mode; mobile also has lint. Root allows JavaScript with checkJs disabled. | Gradually type changed JavaScript ports; assess lint against concrete defects before adding a new blanket gate or mass-formatting. Strict TS alone does not type-check all existing JS. |
| Developer setup | Separate root/mobile locks and runtime versions, dedicated local ports, Supabase configuration and documented build profiles exist. | Keep onboarding commands reproducible; validate actual process/schema after interruption. Never assume another project's emulator, server or credentials belong here. |
| Tests | Unit, SQL, permissions, scale, browser and native boundaries exist. The current complete source audit is recorded separately from test execution. | Update test impact with each behavior change, use disposable fixtures, and separate deterministic units from external/device acceptance. |
| Scripts/DevOps | The new workflow static check runs before expensive CI setup; existing runner negative tests remain required. | Add behavior/failure coverage when an operational command changes. Parse success is not execution success. |
| Dependencies | The existing weekly Dependabot configuration covered root npm and Actions. Mobile npm was missing and is now included, with bounded PR volume. | It takes effect from the repository's default branch, subject to GitHub enablement. Review Expo/RN compatibility before accepting updates; no automatic major upgrade or merge. CI already audits root dependencies and reviews mobile runtime findings. |
| Agent context | Repo-scoped skills under `.agents/skills` are selected by task and do not alter other apps or global agent configuration. The Loadgistic UI/localization skill was added October21. | Use the UI skill only for visible experience work, keep bodies short and references conditional, and confirm the active client discovers the new skill before claiming its automatic selection. No token-cost reduction is measured. |
| Shipping | Required same-source release jobs, immutable packages, Android profiles and approval records exist. | Prove reuse rather than rebuilding unchanged payloads; refresh short-lived prerequisites last. The initially unpromoted release was subsequently qualified and published in [PR37](https://github.com/falmata-tech/loadgistic/pull/37); new work retains its own gates. |
| Security/recovery | Local database/ACL/RLS, target checks, protected backups and rehearsal procedures exist. | Verify actual production controls and recovery evidence for the selected operation; a document or local check does not install provider enforcement. |
| Operations | Health checks and launch/operations documentation exist. | Confirm alert ownership, escalation and hosted monitoring evidence separately; this housekeeping did not install or certify monitoring. Prefer existing provider/free capabilities before another paid service. |

## Skills and activation

Agent skills are reusable task instructions with optional resources. Their small
name/description is available for selection; the body is read when relevant,
and references only when needed. This is distinct from always-loaded AGENTS
rules and from tools that grant an integration capability.
[Official skill documentation](https://learn.chatgpt.com/docs/build-skills)
describes this staged loading and repository discovery.

Loadgistic has instruction-only skills under `.agents/skills`:

- `$loadgistic-engineering`: everyday web/mobile/API/database changes and general
  setup or tooling improvement.
- `$loadgistic-ui-ux`: task-centered experience, role workflows, screen and
  navigation design, empty states and English/Amharic/Afaan Oromo fit.
- `$loadgistic-test-repair`: failed CI, stale expectations and explicit fixture
  audits; it is not required for every ordinary code change.
- `$loadgistic-github`: branch/PR selection, review preparation and authorized
  merges, following [GitHub workflow](operations/GITHUB_WORKFLOW.md).
- `$loadgistic-release`: prepare/resume an authorized web or Android release;
  it does not grant permission to publish or use credentials.

All permit implicit invocation and can also be named explicitly. Local Codex's
`skills/list` reports all three as enabled with repo scope; the protected receipt
is `.local/test-audit-20261020/skill-discovery.json`. No model task, global skill
installation, other app edit or credential operation was needed for that check.
The current client can still select a skill incorrectly: discovery and format
validation do not prove every future automatic choice. No token-cost reduction
has been measured yet.

Discovery is tied to the project directory. Start Codex/VS Code work in the
Loadgistic folder for its skill catalog; another app's folder should not acquire
these procedures globally. AGENTS links the same skills for an agent already
working on Loadgistic from a multi-root IDE. If a client does not refresh the
catalog, restart that client rather than installing duplicates globally.

Reviewed guidance, October20:

- [OpenAI's workflow iteration guidance](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex) supports durable repository context and evidence-backed improvements. Here, existing AGENTS, PROGRESS and regression records own that work; additional planning files are unnecessary.
- [Playwright best practices](https://playwright.dev/docs/best-practices) support isolated fixtures, user-facing locators, waiting assertions and focused VS Code debugging. Separate intentional external-integration acceptance from deterministic tests of our own logic; mocked success never proves delivery.
- [GitHub workflow concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) supports cancelling superseded runs. This repository already does so; no new concurrency framework is needed.
- [actionlint usage](https://github.com/rhysd/actionlint/blob/main/docs/usage.md) supplies workflow static checking. Version1.7.12 and platform archive digests are pinned; ordinary checks never download software.
- [Supabase testing guidance](https://supabase.com/docs/guides/local-development/testing/overview) supports database/RLS tests. Retain our transaction-based SQL and isolated local targets rather than adding a second persistence engine or rewriting working tests just to use another harness.
- [Expo local builds](https://docs.expo.dev/build-reference/local-builds/) support a local alternative to hosted builds. Preserve our approved signing and exact-artifact checks; local build capability is not permission to export a key or claim a device test passed.


October25 parity qualification: use `tests/e2e/browser-test.ts` for new browser
cases; the offline `@playwright/test` shim deliberately erases fixture types.
Review new cases against the maintained CI skip inventory before pushing. Run
Android emulators separately from Metro/Hermes/native packaging on this Mac:
concurrent heavy work caused QEMU hangs and Android system ANRs, which do not
establish an app failure. Preserve failed harness runs, confirm authoritative
fixture cleanup, and switch to the completed production preview before retrying
slow authentication journeys. The demo importer now fails before writes when a
target schema would omit route vehicle/driver bindings; negative tests protect
that specific recurrence.
October26's owned AVD stayed offline beyond six minutes on the earlier renderer
setup. A resource/acceleration preflight and installed-supported renderer with
two cores/2GB then booted within90 seconds without wiping it. Preserve both
receipts; changed load/settings do not isolate one proven cause. Check the actual
installed CLI and owned process before another bounded boot, never a shared ADB
reset. A visible toolbar Back also does not qualify Android hardware Back: test
both from the same entry with retained filters. The private-Capacity regression
in `apps/mobile/tests/transporter-search.test.mjs` guards the discarded-history
failure found by the standalone review.
For phone-web/Expo parity, start Expo with `npm run preview:web` from
`apps/mobile`. Plain `npm run web` leaves the local API proxy disabled: an auth
request can receive Expo's `200 text/html` page, which the app correctly reports
as an invalid response. That startup mistake wasted one synthetic broker
journey and its cleanup on October 25. Before creating fixture accounts, send an
empty POST to `http://127.0.0.1:8084/api/mobile/auth/request` and require
`400 application/json` with `INVALID_INPUT`; it delivers no code. Keep the
full journey opt-in and run it only after this preflight and resource checks.

The first parity PR run also found stale assertions for renamed route labels and
the signup default. Search changed visible strings across all browser specs,
including opt-in cases, before pushing. An opt-in skip must run before expensive
browser fixtures initialize. In mounted native panes, scope record text and
status assertions to the active task: sponsor links, reconnect notices and map
details can legitimately repeat the same label. These are test-harness failures,
not evidence that the product flow failed; retain partial workflow evidence and
verify exact synthetic cleanup before retrying.

November 21's broader browser round found old selectors after renamed labels
had already been fixed. Search for retired CSS hooks and response destinations
when a workflow moves into a drawer, disclosure or separate page. Preview the
real redirect before spending the whole timeout on a missing next control.
Assert the current destination and bound the next action separately, then run
the same affected journey on both phone and desktop before another full matrix.

For installed Android tests, a successful ADB `input text` command does not prove
the app received every character on a busy emulator. Verify the complete email
and masked password length before submission; keep secrets out of exceptions and
screenshots intended for sharing. October25 bulk input lost characters, while
paced input and the inspected form button passed with unchanged credentials and
Auth code. Read the installed `input` usage before changing flags. Unsupported
test deep links must be compared with `normalizeNativeLink` before diagnosing an
app defect; Capacity's canonical native path is `/`, not `/capacity`.

Featured rotation tests must enforce complete eligible cycles, rather than ban
legitimate repeats across a completed cycle. The fresh30-account CI fixture
crossed a round boundary inside one day's eight slots; an unconditional next-day
ban failed randomly despite valid scheduling. Preserve saved-turn idempotency,
daily uniqueness and exact round completion in the regression. Compare the
installed function, fixture size and owner's rule before changing production SQL
or retrying a stochastic assertion.

For new rollback SQL fixtures, reuse a passing creator and check the installed
enums, column checks/foreign keys and command preconditions together before the
first run. The214 fixture needed three local corrections because those contracts
were inspected piecemeal; no product defect or timing pass followed from those
failures. Preserve exact rollback proof and classify the harness separately.
Before claiming partial scale success, inspect where the canonical assertions
actually execute; a query completing before a later failure is not proof that
its final assertions passed. Use the configured root test flags, including
`--experimental-strip-types` on Node22, when selecting direct `.test.mjs` files
that import TypeScript. These are working procedures, not a new automated guard.
