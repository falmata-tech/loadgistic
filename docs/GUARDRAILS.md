# Current reading order — housekeeping November12

## December 29 · Verification on sharing

Apply FEAT-TRK-001 and FEAT-FLT-001 ahead of older guidance. Creating a
customer link as a logistics team requires full current team verification.
Receiving an assigned shipment remains available. The sole Solo exception
is an unreviewed primary vehicle the owner personally drives. Keep its
unverified status visible. Never infer proof or access from a Live label.

## Current business verification decision — December 6

The owner now requires all three current approved records for BROKER and
enterprise SHIPPER network/dispatch activation: the actual business owner's
national ID, business licence and proof of business location. Missing, pending,
rejected, expired or stale records do not activate that access. Identity remains
bound to the current OWNER using the existing private fingerprint and transfer
rules; no team admin's ID can substitute. Signup/public browsing and existing
agreed Tracking/Support continue under their existing rights. Security removals
remain available. Transporter identity/licence/address review stays optional and
encouraged; the owner explicitly retained additional-Live-vehicle authority proof.
This supersedes historical optional-business/licence-only statements below.

Root AGENTS.md and the latest owner decisions control authority and workflow.
[PROGRESS](PROGRESS.md) owns current source, hosted-ledger and publication state;
older dated local/pending notes below preserve history. In particular, routine
visual/workflow review is agent-led under the October22 instruction, while
production changes retain their exact owner authorization and release gates.
Do not replay a historical database repair because an older paragraph calls it
pending; first verify the actual installed catalog and source.

Before a web or Android release build, walk the changed journeys and their
role handoffs. Use the [workflow edge case register](operations/WORKFLOW_EDGE_CASES.md)
to record visible recovery, saved results, and unresolved pilot checks.

# October18 provider identity and courier restoration

The November20 owner decision keeps Courier car as the sole courier type.
All provider owners retain the
same Transport Provider identity and existing publication/fleet authority rules.
A chosen public Account name may be a person's or business's chosen name without
converting the account's legal/storage role. Public Account manager is first-name
only (explicit owner clarification); never index or serialize private Last/father
name through display-name copies. Handle uniqueness and safe old-link resolution
are server-side contracts. Demo rebalancing may change only exact reviewed
synthetic records, preserve real accounts/history/proofs and keep some heavy
vehicles. This authorizes local preparation, not an unreviewed hosted migration.

# October18 implementation authority — browser workflows

The owner approved the Marketplace/My workspace design and explicitly authorized
the root agent and its subagents to use the browser to click, type, navigate and
test Loadgistic workflows. Use dedicated local test contexts and known synthetic
actors, verify saved API/database outcomes, and request human help only when an
external sign-in genuinely requires it. This does not authorize another app's
browser profile, external messages, purchases or unreviewed hosted operations.
Production target/backup/SQL/signing rules remain in force.

# October18 planning guardrail — customer businesses and free access

The latest owner direction supersedes the earlier brokerage-only revenue target
as a **planned** product change, not as proof that paid workspaces exist. Agree
the web/mobile interface under FEAT-ENT-001 before implementation. Preserve
existing work and free verified-email access; do not reactivate obsolete trial/
payment-proof paths, charge users or mass-convert accounts. Commercial pricing,
checkout/store compliance and lapse policy require an explicit reviewed design.

Business staff are not platform Support agents. A selected workspace, paid plan,
business-looking contact name or email domain cannot grant data authority.
Personal email grants do not become team grants without the publisher's consent.
Capacity sharing explicitly chooses Email address or a searched/selected Business
account. Saving the exact business knowingly grants its permitted team access;
do not introduce an additional recipient acceptance or per-employee publisher
approval gate. Business search returns public identity, not private staff data.
Shipment owner plus explicitly authorized staff may receive current location;
ordinary viewers receive a separately minimized route/status projection, never
hidden location data. Old obscured coordinates cannot be relabelled with a
smaller radius. Verify new source/assignment/grant authority before every read.

Historical October18 policy, superseded for business network activation by the
December6 decision above: shippers and brokers may create a workspace, appear in the Transport Provider
directory, and receive explicitly shared Capacity without document review.
Business licence, manager National ID and business address review is optional;
the existing private submission, Trust queue, review, expiry and replacement
process remains available to workspace owners. Current approvals add only their
matching trust badges. Missing, pending, stale or expired documents do not hide
the workspace or block search and sharing. Review fees are handled offline and
do not create an in-app payment or payment-status workflow.

Retire platform Brokerage and LOADGISTIC audience at all server, old-client and
notification boundaries, preserving software Support and existing history.
Loadgistic's brokerage must use ordinary customer tenancy, not admin bypass.
These instructions update planning precedence; they do not claim implementation
or authorize hosted operations or destructive history removal.

# Dashboard presentation guardrail — October15 owner correction

A disclosure is not an information architecture. Database tables are not the
user-facing navigation model: group identity, provider context and related work
around the account; retain independent entity inventories only for real tasks. Before claiming UI cleanup,
identify each page's main job, order saved facts and next actions around that job,
and check the actual read, edit, empty, failure and narrow-screen states. Avoid
stacked editors, duplicate Add/Save actions, repeated section titles and large
empty history cards. Opening a record is not consent to edit it. Preserve domain
capabilities and authorization while giving changes explicit Edit/Save/Cancel.
Provide verified connected test actors and a practical test sequence with the
preview; never leave the owner to infer accounts or relationships. Source-only
checks and a fashionable component style do not prove usable workflows.

# Engineering guardrails

## Browser fixture drift and release evidence (October20)

The October19 release candidate passed 988 unit tests, type checks and the
5,000-vehicle search gate, but those checks did not exercise the 516 desktop and
phone browser workflows. The first four browser shards hit their time limit;
eight smaller shards then exposed stale setup assumptions. Some synthetic
providers were treated as automatically assigned drivers with Live vehicles,
although the current contract creates Draft vehicles without an implicit
driver. Other cases assumed a retired admin page or a fixed admin identity.
Passing source checks and a passing browser-test list did not validate those
fixtures. This is a release-process failure, not evidence that production
workflows passed. No release may be inferred from a timeout or from partial
shard success.

For every change to onboarding, roles, driver assignment, publication, status,
permissions, route ownership, or another browser-visible workflow:

1. Inventory every affected browser fixture and helper, including seeded actors
   and admin/staff identities. Name the actor's role, initial state, required
   transition, authorized command, saved readback, and cleanup. Avoid a fixed
   person's email or a retired route as a generic test precondition.
2. Run the small `fixture-contract-preflight.spec.ts` against an isolated local
   Supabase and actual web server **before** the full browser matrix. It must
   prove Draft/no-driver starting state, explicit assignment and publication,
   current Capacity save, and public readback with disposable synthetic data.
   This preflight is a tripwire for the shared fixture contract, not a substitute
   for the affected desktop/phone workflows or their denial cases.
   After a terminal/session interruption, recheck both the web service and the
   Expo preview, including its actual app bundle, before resuming browser work.
   A listening port alone is insufficient. Stop a group when its required
   server is absent or unresponsive, classify the infrastructure failure and
   resume from the first unverified workflow after scoped recovery; do not
   count missing login controls on an unavailable preview as a product defect.
   Verify that the active preview's required schema definitions match the source
   under test, rather than borrowing receipts from a disposable rehearsal clone.
   The known local ledger ends129 despite separately installed later SQL: it is
   not authority to replay130 onward, reset records or rewrite the ledger. Use
   pinned catalog definitions and the protected local backup/restore workflow
   before applying any missing changes; hosted approval remains separate.
   A restored database must also reproduce extension namespaces/versions and
   extension-member RLS/grants: an archive alone does not prove those match.
   Compare protected source metadata and keep security gates unchanged; repair
   only the exact disposable clone through supported commands before crediting
   rehearsal. Never relocate a production extension or edit catalogs to make a
   local restore pass. Record original object owners and the intended migration
   role before rehearsal: a no-owner clone cannot prove original-role authority.
   SQL success does not replace the real configured application's post-update API
   preflight. An ownership denial stops writes pending an exact reviewed remedy.
3. Run focused browser tests for every changed workflow on both configured
   browser projects, including real saves and persisted state. Fix the product
   only for an observed product defect; fix obsolete test setup when the current
   accepted contract is working. Do not weaken expected authorization or skip
   failures to make CI green. Recheck the current role contract before sending
   a supposed forbidden mutation: an old denial may now be an allowed action.
   Denial cases must also verify unchanged saved state. Cleanup rereads final
   authority and state even when an earlier restoration succeeded; a cached
   restored flag must not hide a later accepted mutation or another actor's edit.
   A selected-provider timing pass does not cover ordinary unfiltered discovery
   or combined truck filters. Include the actual unscoped first/continuation
   requests and complete mobile loading in performance regression evidence.
   Diagnose the installed query plan before changing settings or budgets;
   bounded error recovery is not proof that the underlying read is fast enough.
4. Require every browser shard, validation, mobile and container job to finish
   successfully on the **same commit** before claiming a deployable artifact.
   A timeout, cancelled shard, skipped fixture preflight, or green unit/search
   suite leaves browser coverage unknown. Record the failing stage and outcome;
   rerun the repaired exact source rather than promoting an earlier binary.

Treat the affected browser test and its fixture as part of the behavior change,
not as release cleanup. Before editing, search for the changed route, control,
label and state in tests and shared helpers; update those assertions in the
same change and run the narrow desktop/phone case immediately. Prefer short,
independent scenarios with disposable setup over one long test that must replay
signup, fleet setup and document review for every assertion. A long end-to-end
journey may remain as a final cross-workflow check, but its component workflows
need smaller tests so a late failure does not require replaying the whole path
to diagnose it. When a browser visit waits on unrelated assets, wait for the
usable page and assert the intended control and saved outcome; do not raise
timeouts to conceal a slow or broken workflow. The complete same-commit CI gate
is still mandatory after focused tests pass.

Keep local browser verification and the root unit suite sequential. The root
unit command caps test-file concurrency at two, preserving every selected test
and timeout. A timeout under competing CPU/memory load must be classified with
the same isolated case before changing code or a budget; do not raise the SMTP
parser's five-second process limit to accommodate overloaded test scheduling.

For bounded detail layouts, exercise optional notices and longer text explicitly.
A polling assertion cannot repair a stable overflow, and a fresh fixture does
not prove the same card fits once an age/verification notice adds another row.
Retain text size, touch targets, all fields and viewport bounds while repairing
the measured layout; keep unusually long content scrollable.

The dedicated fixture-preflight runner must report exactly one passed test and
zero skipped, flaky or failed tests. A Playwright exit code of zero after a skip
does not count. The `release-ready` CI job must see validation, every browser
shard through `e2e`, mobile and container jobs all succeed on the same commit;
none of its component jobs alone is a release verdict. Pushes to `main`, the
current `feat/mobile-app` branch and `release/**` start CI automatically. Work
on another feature branch needs a pull request or explicit workflow dispatch
for its exact commit before any release claim.

The fixture preflight belongs at the start of the isolated browser CI gate,
after Supabase/fixtures are ready and before the long desktop/phone matrix.
Its one-run result is not sufficient until CI actually invokes it and all
required browser shards pass. See the active October20 checkpoint in
`docs/PROGRESS.md`, `BASE-DEP-001` and the updated NR-21 lesson in
`docs/SECURITY_REGRESSION_REGISTER.md`.

Each ordinary browser shard now compares Playwright's selected test identities
with its completed JSON report and requires at least one pass, no failure or
retry, and only the exact intentional skips in
`tests/e2e/ci-allowed-skips.json`. The report is parsed in memory; raw browser
logs and request context are not printed. A new `test.skip`, changed test title,
missing result, flaky retry or all-skipped shard requires an explicit inventory
review and a new same-commit CI pass. This complements the fixture preflight;
it does not turn opt-in visual/demo cases into release coverage.
On failure, print only bounded repository test filenames from the parsed
report. Do not print assertion bodies, raw logs, requests, contact details or
test-account data merely to shorten diagnosis.
The existing map-shell and vehicle-modal specs may also emit their fixed layout
boolean keys and bounded pixel values from standalone comparison lines. Keep
that parser restricted to those files and typed keys; never publish arbitrary
matcher values or error text. This retains useful geometry evidence while the
raw JSON remains private and is discarded after the run.

For a shared map/modal geometry change, search all tests referencing the changed
component and record the affected test files before the next complete gate.
Run the feedback/outage/retry workflow alongside modal and public/private shell
cases on desktop and phone. Their containment assertions must use the same
approved boundary: a viewport-bounded dialog may extend beyond a short map,
while inline feedback stays inside its canvas. Updating only the modal's own
spec leaves the shared workflow unchecked; compilation and one passing file do
not close that gap. See NR-21.

Featured Prepare writes persistent rotation history. Keep its three tagged,
always-on browser workflows out of the ordinary E2E shards only while the
separate required `featured-prepare` matrix runs each one on its own freshly
imported Supabase database. Each matrix entry must run desktop and phone
sequentially and report exactly two passes, no skips or retries. Both the
aggregate `e2e` gate and `release-ready` must fail if either entry fails or is
absent. Do not solve this cross-test contamination by deleting rotation history
from production code or by removing a required browser assertion.

Before changing a workflow or reporting browser coverage, inventory the
environment-gated skips in `tests/e2e/` as well as the always-on cases. The
ordinary CI shards skip these cases unless their flags and guarded fixtures
are supplied:

- `CAPTURE_VISUAL_REVIEW=1`: screenshot-only reviews in
  `public-app-shell-review`, `workspace-shell-review`,
  `featured-schedule-review` and `private-capacity-network`. These support
  owner visual review; they do not prove a saved workflow.
- `LOADGISTIC_TASK_FLEET_REVIEW=1`, `LOADGISTIC_OFF_PAGE_FLEET_REVIEW=1`,
  `LOADGISTIC_MOBILE_STRUCTURE=1` and `LOADGISTIC_TELEMATICS_DEMO=1`:
  guarded local-demo cases in `fleet-task-workspace`, `fleet-driver-off-page`,
  `mobile-workspace-structure` and `telematics-fleet`, respectively.
- `CHECK_EXISTING_NULL_FLEET=1`: the read-only legacy-record check in
  `public-fleet-null-number`.

For each affected behavior, record an always-on desktop/phone assertion or a
separately executed guarded run with its fixture and result. If neither exists,
leave that coverage open. Do not count skipped tests in a CI total, enable
production-unsafe demo fixtures just to turn skips green, or treat visual
approval as a CI pass.

## Isolate fleet and Tracking test actors

When a fixture exercises reassignment, create its own confirmed synthetic driver
through the real invitation/registration flow and record required content-policy
consent. Do not borrow a seeded driver with ongoing Tracking, delete shipment
history, clear authorization, or add fictional document reviews to force a test
through. Keep exact proof-free fixtures inside an isolated rollback transaction
or verify their owned browser cleanup. Tests of document-free publication need
their own unreviewed first-Live truck; tests of extra-Live publication require
deliberate exact synthetic authority evidence. Legacy error-code expectations
must retain their denial and durable no-mutation checks when an earlier active-
owner lock legitimately rejects the same operation.

Source tests and HTTP200 do not prove a long-running preview loaded the new
module. When a current source value disagrees with the actual API/rendered
result, diagnose the loaded artifact before changing product code or weakening
the assertion. A restart must bind the exact local port, PID and working
directory, preserve other applications and retain only sanitized readiness and
process evidence. Confirm the intended API value and visible control afterward.

## Preserve history when repairing copied demo data

Fresh disposable fixture imports and additive repairs to an existing preview are
different operations. Do not reset a preview containing retained history or
repoint an Approved source to a fictional file. For an existing local demo,
require the explicit fixture manifest, exact Auth fixture metadata, active owner
and provider scope, unchanged physical-identity fingerprint, fresh backup and
isolated rehearsal. Create new unmistakably fictional proof files and new normal
submissions/reviews; preserve the original sources and declarations.

Bind the loopback API port to the Loadgistic Docker API/database project, verify
uploaded/downloaded bytes, and repeat identity/beneficiary checks between reading
the review revision and confirming it. Use unique new paths without overwrite.
Compare retained source/truck/assignment/profile/roster/Tracking hashes afterward.
Stop on a partial or ambiguous result; inspect the checkpoint rather than retry
with new identifiers. Fictional local reviews never establish production
ownership, licence holder or permission, and must never be copied to a hosted
project. Provider permissions remain the outer boundary; repository checks do
not sandbox an administrator shell.

These controls apply to every major action: authentication or authorization changes, state-machine changes, public data exposure, file access, schema changes, dependency changes, deployment changes, and destructive maintenance.

## Known failures we must not repeat

Use [AGENT_LESSONS.md](AGENT_LESSONS.md) as the concise entry point. Maintain
tests as each workflow changes, and review repeated/slow operations proactively
using their actual outcomes and timings. Preserve useful evidence, consolidate
known findings before another complete gate, and distinguish enforced checks
from manual process requirements. NR-61–63 record the recent release-efficiency,
diagnosis and browser-control mistakes.

Read [SECURITY_REGRESSION_REGISTER.md](SECURITY_REGRESSION_REGISTER.md) before
schema, extension, authentication, public-data, file or remote-setting changes.
Reference applicable lesson IDs in the PR and run their negative checks. When a
new failure is discovered, add its cause, prevention, evidence, owner and next
action before closing or deferring it. A table provided by an extension is still
part of the exposed database surface; an API guard does not replace RLS/ACLs.

For every new or changed migration/extension, verify the resulting catalog on a
clean database, including inherited/default and column grants, views, sequences
and SECURITY DEFINER functions. Exercise browser-role denial and preserved service
behavior. Never assume an extension installer or a successful schema migration
chose secure defaults. Adding an exposed schema or a Realtime publication requires
its own access-path review; PostgREST-only evidence does not cover either.

## Before the change

- October14 owner decision (FEAT-FLT/VER/IAM-001 / ADR-079 / NR-18) supersedes the
  one-truck provider-owner limit. All provider owners may manage multiple Draft
  trucks. Employees retain exact assigned-truck authority, and a driving owner has
  at most one current driver assignment. Preserve both owner anchors and histories.
  Registration, Live publication, retirement and sharing audience are separate.
  One active truck may go Live without document approval. More than one Live
  truck requires qualifying evidence; permission alone never unlocks a fleet.
  Serialize Live decisions on the provider anchor; restore retired trucks to Draft
  before explicit Go Live. Qualifying evidence confirms ownership or operating licence in provider's name
  for an owned/financed purchase; rent/drive-manage permission never qualifies.
  Self-declaration and generic document approval cannot infer either fact. Preserve
  old subjects/private files, explicit review/revocation, atomic lifecycle and
  unfinished-Tracking safety. No production rollout without legacy-impact review,
  backup/rehearsal, compatible clients and exact owner authorization.

- Current implemented commercial/access rule: provider accounts have no plans,
  subscriptions, trials or platform-payment requirement. The later brokerage
  retirement removes Loadgistic transport arrangement from this application;
  the October7 revenue description is historical. Future paid enterprise/provider
  access remains planned until separately implemented and verified. Do not
  restore paid-mode controls, automatic trial rows or
  subscription-based access as an implementation shortcut. FEAT-BIL-001 requires
  active identity, tenant links and driver permissions without a plan, and
  protection/retention of historical billing data.

- Identify the governing feature and base spec IDs.
- Confirm the product remains B2B and does not introduce Internal Fleet, auctions, forced scanning, fabricated metrics, or complex capacity analytics.
- Write the actor, tenant/record scope, preconditions, resulting state, denial behavior, and audit outcome.
- For destructive or schema actions, name the exact target, backup, compatibility window, and rollback path.
- For dependencies or workflows, pin versions and grant minimum permissions.

## Chat visibility and delivery (NR-19)

Fetching, sending or assigning is not Seen/joined. Use explicit focused-visible
acknowledgements with exact current authority, monotonic cursors and a checked
assignment epoch; retain a separate unread position for each assignment. Blocking
menus/documents must pause reads, and closing them must refresh and resume. Test
below-fold/history download and receipt transport failure against saved state.
Unassigned backlog must not hide the current worker’s unread/assigned alerts from
a bounded feed; totals remain full-scope. Initial/replayed old work must not ring.
Notification transport failure cannot block chat or create optimistic Seen.
Foreground polling is not phone push; background delivery requires its own
recipient/device, permission, privacy, credential and physical-device evidence.

Browser Notifications from a running site are distinct from Web Push. Request
permission by a deliberate click, register only a notification worker under its
unused `/_loadgistic-alerts/` scope (never root/app navigation), preserve
the denied/unsupported fallback and validate click destinations at both ends.
Never add a private offline cache while enabling alerts. Bind opt-in and delivery
deduplication to identity, clear revoked scope, and never acknowledge chat from a
system click. A driver approval alert must derive from a committed handover and
say Tracking is completed; a release/cancellation is not owner approval. Opening
that update acknowledges only the exact saved alert, with current driver authority.

## During the change

- Keep transitions in `src/lib/domain.js` and mutation authorization in server application services.
- For a shared renderer contract change, inventory every public/provider/Driver/
  guest/staff caller and test nonnull authorized adapter shapes plus denial.
  Null-only mocks and type casts cannot prove an old caller is connected. Reuse
  factual saved projections and preserve current database authority (NR-45).
- Deny access by default and reauthorize private proof files on every read.
- Keep secrets, session tokens, credentials, proof files, and local databases out of commits and logs.
- Browser/API test failures can include Cookie and Authorization headers in their
  exception call logs. Catch them at the runner boundary and record only a safe
  stage/error name, status and counts; do not print raw Playwright request errors
  or causes. Close disposable sessions and clean exact fixtures even on failure.
- Use ETB or Quote Requested only. Display data derived from records or verified inputs.
- Prefer additive migrations and reversible feature exposure.
- Add tests with each permission, workflow, contract, or state change.

## Required gates

### Agent-led visual and workflow review (NR-13; owner update October22)

AGENTS.md's October22 owner instruction supersedes the earlier routine owner
visual-approval gate. Required sequence: focused tests, agent-led actual browser
tasks and saved-result/permission checks, extensive tests and release gates,
then deployment only under the owner's explicit request and production gates.
Keep the preview running during review. Self-review is not deployment authority;
passing automated checks alone do not establish workflow or visual acceptance.

Performance work must preserve the existing appearance, action count, automatic
loading and discoverability. Capture that baseline before implementation and
test it independently of the optimized code. Internal aggregation or batching
does not justify exposing modes, adding clicks, hiding results or making visitors
load data manually. A specific user-experience tradeoff needs explicit owner
agreement before implementation; otherwise defer the optimization. Changing a
spec and a test to match the new design is not approval. Compare measured speed,
requests and payloads together with interaction and result completeness.

Before deploying any visible UI/map change, keep a local Loadgistic server
running against local services and provide its working URL, affected interaction
and desktop/phone captures. Complete the affected task in actual Chrome and the
affected Expo surface, verifying saved results and denial boundaries. Use an
authorized phone session for native-only behavior; ask the owner when a product
decision or access is unresolved. Record the reviewed version, failures and
limits; re-review material changes. Performance fixes must preserve the accepted
interaction unless the owner agrees to the specific tradeoff.

### Workflow regression lessons

- Check the actual platform adapter for confirmations. A phone-only API can be
  a silent no-op in the Expo browser preview. For removal, revocation and
  cancellation, exercise the visible confirmation, prove that cancel/dismiss
  sends no mutation and verify the confirmed command through persisted readback.
  Keep underlying authorization and history restrictions authoritative. See
  WEB-MOB-042 / FEAT-MOB-001.

- Treat sign-in capabilities as snapshots. A current authorized assignment read
  must select the driver's current truck after reassignment; an old cached truck
  ID must not hide its replacement. Test A-to-B switching without another login,
  and hold the fleet reload to prove editors do not reset to the old response.
  Conflicting or foreign pairs must not be selected. See WEB-MOB-043 / FEAT-FLT-001.

- Check floating global controls against the full bounds of recovery, close and
  submit actions at narrow widths. A visible or large-enough button, or a clear
  center point, does not prove its whole touch target is unobstructed. Include
  support launchers and fixed navigation, not only the component under test.

- When lifecycle states or stored geometry evolve, check dashboard totals, recent
  activity ordering and list/detail wording against the current backend contract.
  A matching route or successful page load is not proof of a working control:
  verify persisted state, visible success/denial and preserved list context.

- Server-rendered controls must not accept clicks before their client handlers
  attach. For initialization races, hold client scripts in a browser regression,
  verify the disabled state, release scripts, then test the first enabled click.
  Do not hide a lost click with arbitrary waits or whole-test retries.

- When enhancing native forms with fetch, named inputs such as `action` or
  `submit` can shadow HTMLFormElement properties. Use an explicit endpoint or
  `getAttribute` and test the actual POST destination and inline success/denial.
- Before upload-browser tests, inspect the subject model and document eligibility.
  A fully verified fixture intentionally has no submission form. Truck evidence offers ownership or permission under the selected truck.
  Historical Driver permissions and new company-Driver permissions retain
  their specific Driver/truck pairing; reassignment must not transfer approval. Create and clean only
  an exact synthetic unverified subject instead of changing fixture approvals.
- Never report UI submission as successful merely because the API succeeded:
  verify the visible post-submit state too. React event `currentTarget` must
  be captured before awaiting asynchronous form work.

- Start at an empty workspace when adding onboarding or assignment flows.
  Pre-seeded drivers can prove assignment but cannot prove that a new owner can
  add a driver. Verify required email, immediate assignment while still unverified,
  denied unverified workspace access, actual inbox-code login, preserved assignment,
  first publication and revocation through their real boundaries. Retain verified
  invitation acceptance tests for legacy invitations. Adding a driver must never
  auto-confirm email, create an owner-accessible session or adopt another account.
- After a browser dependency/postinstall repair, a restarted Metro server and
  fresh automated context do not prove an existing owner tab uses the new map
  instance. Verify the Loadgistic server/port, restart that server when necessary
  and fully reload its connected preview clients before owner confirmation. Never
  clear shared caches, reset another app or suppress the overlay to simulate a fix.
  Cancellation regressions must collect console errors and unhandled rejections,
  require new counts from the intended interaction, and exercise native fetch
  response-body cancellation; pre-existing totals or an in-memory Response are
  insufficient for that contract. Preserve genuine HTTP/decode error feedback.
- A preview HTML response of200 is not readiness evidence. After new shared or
  native files are added, verify the actual Metro bundle succeeds and the
  intended anonymous screen renders its visible controls before creating test
  identities or asking the owner to review. If Metro reports a missing file
  that exists at the exact import path, first classify its file-graph/cache
  state. Before a project-only restart, bind the listener PID, port and working
  directory to Loadgistic; preserve its preview proxy environment. Do not reset
  another app, clear shared caches, add duplicate components or lengthen login
  timeouts to hide a bundle failure. Retain only sanitized build-error fields.
- Check first-use layouts before a map or record exists. Floating saved-map
  headers must not cover empty-state instructions or actions. Assert visible
  geometry and a normal first click/tap, then verify the stored first record;
  opening a dialog on an already-populated fixture is insufficient (UIA-21).
- When copying an existing SQL function into an additive migration, extract only
  the intended function and assert its function inventory. Inspect later
  migrations that patched it and preserve those fixes (including 052’s explicit
  verification variable scope); exercise the replacement command in PostgreSQL. A broad replacement
  can accidentally change an unrelated dashboard's role checks.
- Treat local Auth confirmation and sign-in email templates as distinct valid
  paths. Match a test's exact synthetic recipient and request time; inspect only
  its subject before diagnosing delivery. Never print OTPs or unrelated mail.
- Use the repository's existing type shims and wait for rendered auth targets,
  not just a changed URL, before navigating. Preserve submitter values in native
  forms and test narrow touch layouts as well as desktop.

`npm run quality` enforces specification links, required source, domain/repository tests, and TypeScript checks. GitHub CI additionally performs a clean install, production build, standalone Docker build, and desktop/mobile Playwright suite. Changed user workflows require Playwright coverage; sensitive authorization changes require negative repository tests.

No contributor may bypass a failing required check by weakening the check, deleting the scenario, or broadening permissions without a linked spec and architecture decision.

## Release and incident controls

- Separate query eligibility from its explanation. Test combined geographic
  inputs, omitted values, unknown places, and one versus two endpoints;
  `Number('')` is zero, not proof that a coordinate was supplied.
- Capture a form element before awaiting network work. Test a successful POST
  followed by a failed refresh, and guard repeated clicks immediately. Database
  read failures must not masquerade as a missing conversation.
- Check persisted active authority before creating an external Auth identity,
  not only in the database command after that side effect.
- A proof upload is incomplete until the UI offers authorized retrieval. Test
  stored bytes, guest OTP, revocation, and cross-shipment denial.
- When a browser test changes roles, clear only its own context and wait for the
  final role-specific destination and rendered content. Login redirects an
  already signed-in user; an intermediate shell is not a completed redirect.
- Run build and browser wrappers sequentially when both temporarily manage
  Next's generated type references. Parallel wrappers can restore each other's
  temporary configuration; compare those files with the pre-task snapshot.

- Deploy immutable artifacts built from `package-lock.json`.
- Store production secrets in the deployment platform, never repository variables or files.
- Verify `/api/health` after rollout and monitor server errors, authorization denials, and audit outcomes.
- Roll back the application first when safe. Data rollback requires an explicit reviewed procedure.
- Treat accidental proof exposure, cross-tenant access, credential leakage, and unauthorized mutation as security incidents; stop exposure, preserve audit evidence, rotate affected secrets, and notify the owner.

## Pull-request evidence

Every pull request must state related spec IDs, contract changes, tests run, observability impact, rollout/rollback, and whether data or security scope changed. The repository pull-request template captures this evidence.


## Production credential and schema boundary (FEAT-SEC-001)

Follow [PRODUCTION_AUTHORITY.md](PRODUCTION_AUTHORITY.md). Routine inspection has
only exact-project read scopes. Under the 2026-09-17 owner decision, only the
owner executes production changes; protected automation is a future proposal. Do not treat token format, a plan digest, AGENTS.md,
ignored files or file mode 0600 as a boundary against the same OS user. Never
bypass provider ownership with role changes, extension catalog changes or a more
privileged fallback. CI checks RLS after local schema setup, including provider-
owned extension remediation, and tests real anonymous/authenticated denial.
Current rollout still requires Supabase's owner-side repair and provider-enforced
credential/protection changes. A scheduled workflow file without its scoped token
and main-branch installation is not active monitoring.


- UIA-23: verify map layer classes and hover/keyboard focus against a compiled
  production build. React development remounts can hide constructor-only Leaflet
  option mistakes. Use accessible controls for interaction assertions and retain
  separate checks for required styling hooks; do not treat a missing test selector
  as proof that visible geometry is missing.
