# AGENTS.md — Loadgistic

Show user-facing times in the 12-hour clock with a visible space and uppercase
AM or PM. Apply this to web, mobile, and email, including trip ranges, tracking
updates, and editable time controls. Preserve canonical time and timezone
values at storage and API boundaries. Test midnight, noon, and overnight trips.

## Product invariant

Loadgistic helps logistics teams find transporters, see the vehicle space their partners share privately and follow agreed shipments. The account audiences are **Logistics Teams** (freight brokers, forwarders and third-party logistics teams that arrange freight) and **Transporters** (Multi Fleet Operator, Solo Owner Operator, Self-Managed Driver). Retire standalone enterprise registration and synthetic shipper workspaces. Keep shipment-recipient access, relationships and tracking history. Internal profile roles and old client data shapes still support existing permissions. New logistics registrations require the three approved business documents for network activation, with a licence that covers the freight services the business provides. Keep prior brokerage reviews attached to their original evidence. Signed-out directories, profile links and images show managed examples only. Real profiles require an eligible signed-in viewer. The six public workspace views share one introduction. Keep a short, visible summary on phones above the task tabs. For signed-out Logistics Teams, place Manage partners between Discover Transporters and Dispatch Vehicles. Signed-in Manage partners stays a dedicated destination. Verify the signed-in journey first, including actual connection permissions, recipient selection and returning to a filtered map. Under Transporters, use Manage Fleet, Manage partners and Discover logistics providers. Keep access changes in Manage partners. Link there from the selected vehicle and preserve the return to its filtered map. Use Assign shipment for logistics teams opening a dispatch request. Transporters can Start Tracking for agreed work. Keep customer workspaces focused on the current task. Featured, the TikTok programme and sponsor placements are retired across web, mobile, automation and staff tools. Test guest, member, hidden examples, withdrawn consent and sign-out on web and mobile before changing audience rules. Keep customer tracking behind its private link and code. Signed-in discovery lists eligible members and optional examples. Fleet managers open on the map and new operational workspaces start without demo records. Dispatch Vehicles uses operator-managed example capacity for signed-out visitors. Transporters choose what they share. Loadgistic does not publish demand or handle transactions.

Owner decision December 8: keep the Capacity and marketplace/profile data
simulators stopped in hosted production. The related business-sharing, team,
duty and Tracking demo lanes are also disabled or disarmed. Their database
controls were read back on December 9.
Phone and GPS location simulation has a separate lifecycle and remains available
for its approved example scope. Do not re-enable a Capacity or marketplace
simulator as part of routine example refresh, CI repair or a later release.
The older cadence and scheduler design below is historical and applies only if
the owner explicitly authorizes those simulators again.

Owner decision December 29 supersedes the December 14 Solo rule. Multi Fleet
Operators need current vehicle authority for every externally visible vehicle.
A Solo Owner Operator may share the first active vehicle they personally drive
without proof. Keep an unverified label and require authority for every other
vehicle. Follow FEAT-FLT-001 for reassignment, review history and replacement.
A Self-Managed Driver can have one active vehicle,
including a Draft. They retire it before adding or restoring another. Keep the
retired records and protect unfinished Tracking during retirement.

Owner decision December 6: transporter national ID, business licence and location
verification are encouraged and optional. BROKER and enterprise
SHIPPER workspaces require current approved business-owner national ID, business
licence and proof of business location to activate their network/dispatch access.
December 29 extends this requirement to every new team-issued customer link,
including pending requests and handoffs. Keep receipt, agreed work and existing
link management available. Keep the separate direct-fleet rules.
The ID belongs to the current actual workspace OWNER, not a teammate/admin.
Pending, rejected, expired or stale evidence does not satisfy activation. Keep
signup, public browsing, existing agreed Tracking/Support and authorized security
revocations available. Earlier optional-business and licence-only guidance is
superseded; do not change ordinary personal shipment-recipient requirements.

Signed-out Discovery shows only examples. Eligible active logistics teams
appear to signed-in transporters by business name and @username before review.
See FEAT-ENT-001. Only verified teams can opt in to publishing their richer
profile, service coverage, city and optional business phone. Private workspace
details, shipments, saved lanes, member contacts and connection history stay
outside the directory. Browsing never creates a connection.

Use **transporter** for the general carrier account in UI, metadata and
transactional copy. Use **Multi Fleet Operator**, **Solo Owner Operator** or
**Self-Managed Driver** when the task depends on the operating model. Use
**logistics team** for the freight-arranging account. Preserve technical
identifiers, compatibility values and customer-authored text.

Do not add consumer-delivery framing, package-delivery roles, Internal Fleet, auctions, forced scanning, fake metrics, or complex capacity analytics.

## Current location and simulation direction — November 13

New vehicle location updates come only from an explicitly selected phone or GPS
source. Retire manual point editing and its old-client/server mutation paths;
retain dated legacy reports without relabelling them, changing consent or
silently selecting a source. Capacity edits and agreed Tracking remain separate.
Real GPS ingestion and the recurring marketplace simulator have independent
services, credentials, lifecycles and stopping controls. Simulation may affect
only operator-marked, exact approved demo accounts/vehicles; normal signup and
editable metadata can never enroll an account. Show trusted demo provenance in
the relevant account/signal UI and audit records. Source, local protocol tests,
hosted service operation and physical-device acceptance are distinct evidence.

The owner's subsequent November13 direction requires a versioned, server-owned
catalog of realistic scenarios and allowed transitions. Do not generate random
cities, route combinations, coordinates or capacity percentages. Selection may
vary among eligible predefined scenarios, with a recorded seed/choice for replay.
Related changes must preserve one coherent vehicle/account state; independent
profile, capacity and location updates have their own schedules. Ordered city
stops are not verified driving geometry. Movement requires qualified road data;
unsupported movement fails closed, and stationary reporting must be explicitly
catalogued. Retain scenario/version/step evidence and the demo-only write checks.

The owner's later frequency requirement calls for visible early-user activity:
synthetic source reports every30seconds, staggered Capacity steps at least120seconds
per eligible demo vehicle and foreground feed reads every15seconds. Approved
route/profile changes keep their slower scenario schedules. Resume only one
valid next step after interruption, then wait its full interval; never burst
missed events or backdate fresh-looking reports. Real-phone capture and privacy
settings retain their separate contracts. Prefer a Netlify minute schedule that
advances at most two due actors per invocation; healthy per-actor activity is
expected about every120–180seconds, subject to actual scheduler/database checks.
The optional dedicated container advances one due actor per30-second tick. Run
only one Capacity scheduler, explicitly stopping any external container before
enabling Netlify. Neither scheduler skips phases or catches up missed events.

Normal Next.js/Expo development can use an isolated managed Supabase development
branch; Docker is required for the complete disposable local database stack,
not for the app process or Netlify Capacity function. Use native GitHub runners
for the bounded simulator database diagnostic when this workspace cannot run
that stack. Do not resume the nested-VM workaround, copy production service keys
into development, or weaken local-only fixture guards. See ADR-085 and local setup.

## Product experience standard

Clarity is part of the product, not a finish pass or a cost-saving tradeoff.
Apply this to every surface and role: public visitors, Transport Providers,
drivers, business owners and staff, platform Support, platform staff and admins.

- Start with the person's task and current record, not the database table or an
  inventory of available features. Group related facts and actions in the place
  people use them; keep separate pages only when they support a distinct task.
- Treat phone use as the stricter design case for shared workflows: design its
  hierarchy, touch targets, one-hand reach, safe areas, map overlays and return
  paths deliberately before adapting the same task structure to wider screens.
- Make layout and interaction hierarchy carry the explanation. Keep helper text
  short and use it for decisions, consequences and genuinely unfamiliar actions;
  do not cover weak structure with paragraphs that narrate the screen.
- Use a styled, keyboard-accessible disclosure control for expandable sections.
  Never show the stock browser triangle. Use the shared `DisclosureSummary` on
  web or the existing styled disclosure row on mobile. Show an app chevron and
  keep the entire labeled row actionable.
- Keep the next action within easy reach. Put a deeper related task in a focused
  view when it would otherwise bury the primary action below a long page. Keep
  the current record and a visible return path in view, and restore the user's
  selection, filters and place when they return. Review scroll and tab focus at
  320 CSS pixels and in the affected native view.
- A first-use or empty state must say what is missing, why it matters and the
  next useful action. An empty Capacity map must still orient a new provider or
  driver and lead them into publishing their first signal; never leave them to
  infer what an empty map means. Apply the same rule to lists, queues and
  dashboards.
- Open a full record, long form, or multi-step task in a focused workspace.
  Use a nested route when it needs its own address, system Back, or resumable
  navigation. A wide split view can keep the list in its own pane. On phones,
  show either the list or the active task. Restore the source row, filters, and
  page on return.
- On phone maps, keep the map as the starting view. Open full results or search
  when requested; selecting a marker shows a compact identity/action preview.
  At the nearest useful zoom, a tap on an overlapping group shows a compact
  count and a View list action. Keep separated pins where they fit. Make fuller
  details an explicit choice. Back restores the map, selection,
  camera and committed filters. Keep the wide-screen results pane when useful;
  do not stack its complete contents below a phone map by default.
- Keep connection requests in Discover Transporters. Dispatch Vehicles always
  presents vehicles shared by existing partners, including in the signed-out
  preview. Check the same vehicle from each tab. Guest calls and tracking
  requests go to sign-in without a demo identity or a connection request.
  Verify member phone consent and the vehicle selected in the tracking form.
- Check that map controls leave marker and cluster targets reachable on a short
  screen. Preserve the reader's camera on a refresh with unchanged geometry.
- Use an accessible dialog for one bounded decision, preview, or edit. Keep the
  title and close control reachable, contain keyboard focus, restore it on close,
  and retain unsaved inputs through a recoverable failure. When a dialog opens
  a related preview or edit, Escape closes only the active dialog and restores
  its initiating action. Use a disclosure for brief supporting facts associated
  with the visible task.
- Before closing any UI change, walk list, detail, create, save, error, and return
  with realistic data at phone and desktop widths. Verify that the active task
  starts where the user can see it and that unrelated lists, empty states, and
  forms disappear. Apply this to any adjacent workflow using the changed UI.
  For overlapping map controls, verify the painted hit target and a real click;
  visibility and an in-viewport bounding box do not prove the action is reachable.
- For a platform-wide review, inventory the web and Expo route files, including
  hidden entry points, nested tasks, aliases, and recovery states. Record source
  coverage, the browser journeys actually exercised, and the Android checks that
  need an installed build separately.
- Review every interaction through its complete outcome. Trace buttons, map
  selections, filters, invitations, uploads, saves, refreshes, and return actions
  through their API, authorization, persistence and visible readback. Catalog
  selections must carry their canonical identifiers. Confirm that retries and
  partial failures cannot claim success or silently discard applied criteria.
- When a local page and its authorized API disagree after a schema or read-contract
  change, compare the same account and record in a fresh owned preview. Recheck
  the normal local URL after restarting an owned stale process. Preserve strict
  validation and distinguish a cached development runtime from a source defect.
- Show saved facts before editing. Open a focused edit only when requested, keep
  its scope clear, and make Save, Cancel, progress, errors and the result easy to
  understand. Avoid duplicate actions, repeated headings, unexplained controls,
  dead ends and busy screens that force people to learn the data model.
- Prefer one obvious next action, familiar icons paired with short contextual
  labels, and clear return paths. Do not replace useful words with ambiguous
  icons or add decorative controls that do not help complete a task.
- Write English, Amharic, Afaan Oromo and Somali for the user's intent and audience,
  using simple natural phrasing rather than literal translation or internal
  terminology. Check that labels fit and retain their meaning at phone widths.
- Include localization in screen reviews and affected fixes. Check fixed and
  dynamic app-owned copy, feedback and accessible names against every supported
  catalog, preserve placeholder tokens, and inspect translated phone layouts.
  Keep user names, messages, saved identifiers and other record content intact.
- Review real empty, loading, success, failure/retry, saved and permission-denied
  states at relevant desktop and phone sizes. A page rendering or a passing
  component test is not evidence that a person can complete the promised task.

## Example data and visual review

- Use the existing product palette on all web and native UI, including routes,
  pins, buttons, icons and alerts. Use shape, labels and dash patterns when two
  signals need a stronger distinction. Keep natural photography and map tiles.
- Keep independent drivers and fleet operators in separate directory marker
  groups, including dense maps and compact-screen fallback lists. One provider
  of a given type keeps its own marker. Grouped vehicles use the capacity map's
  numbered cluster style, with configuration artwork on individual vehicles.
- A brokerage or enterprise chooses one @username for the business workspace.
  Owners, admins and invited members use their verified sign-in and membership.
  Show the selected business @username in that context. Preserve previously
  claimed personal aliases privately. Request a personal username only when
  entering a transporter, fleet-driver or platform-staff role.
- Use one vehicle inspection order on every capacity map, including provider
  profiles. Show the vehicle and driver once in the header. List Current Location,
  Current route, Planned routes and Preferred routes when available. A fleet
  driver's identity belongs to their assigned vehicle inside the eligible
  capacity view. Keep approximate location and its source and freshness together.
- Mark managed profiles, vehicles and shipments with a compact localized badge
  on the record. Keep demo and practice explanations out of headings, help and
  action labels. Keep the listing preference inside Account. Apply it to every
  member search and count before pagination, including direct URLs. Visitors
  only see managed records. Let them inspect vehicles, routes and existing
  photos. Require sign-in for changes and discard the managed target at sign-in.
  Keep source and permission
  checks on the server. Check map, actions and overlays together on small phones
  and aim for 80–90% of the screen for the working area including controls.
  Render vehicle details inside their profile section and verify that a direct
  vehicle link lands below the sticky header on desktop and phone.

- When a change affects a marketplace field, filter, marker, profile, permission or
  workflow, update its example data in the same change. Refresh the existing
  operator-owned accounts. Every change to this experience and every release must
  refresh and read back every eligible example vehicle, including development
  and private reviewer accounts. Write a new synthetic capacity report with the
  actual generation time, a labelled catalog position or the existing device
  observation, and up to one dated upcoming trip. Keep role-specific workflows,
  contact choices, verification history, grants and uploaded proof intact.
  Include a complete, coherent example for
  each affected role and keep separate, intentional first-use and missing-data
  cases. Give directory visitors and signed-in partners records they can
  actually find using the changed filters.
- For an existing example that stops qualifying, repair its authored scenario
  and read the result back through the public or private projection.
  Preserve ordinary accounts, private grants and intentional Off Duty choices.
  Verify that applying the refresh twice keeps identities, trips, history
  and photos stable. Include the scoped hosted example refresh in the release
  with the schema and clients it depends on.
- For a shared map interaction change, trace the actual renderer used by each
  affected role on web and native. Do not assume fleet, driver, Discovery,
  private Dispatch and Tracking use the same component. Exercise the visible
  marker, current route, planned route, preferred route/area and location outline
  where supported. Preserve passive shipment maps when no action is intended.
  Keep related signal details behind focused controls instead of appending every
  route, stop list and action to the selected vehicle's inspector.
- Use the Loadgistic UI/UX skill while building. Inspect a populated screen
  before editing and after each material change at desktop and phone widths,
  then exercise the affected Expo or native screen. On a map, select a real
  example truck and fleet. Check the marker, selected card, information
  hierarchy, icons, actions, and the return to the map with its filters intact.
- Delegate independent data, interface and verification tasks to subagents
  when a change spans those areas. Give shared fixtures and each emulator
  session one owner. The primary agent reviews the integrated result with the
  refreshed examples and records local and hosted readback separately.
- Update the [marketing agent handbook](docs/operations/MARKETING_AGENT_HANDBOOK.md)
  in the same change when a feature, screen, role, example fixture or claim it
  covers changes. Recheck the affected route and role before documenting it.

## Commands

```bash
npm run db:reset
npm run dev
npm test
npm run check:source
npm run typecheck
npm run build
npm run test:e2e
```

## Spec-driven change gate

Before major authentication, authorization, workflow, public-data, file, schema, dependency, or deployment changes:

1. Read `docs/GUARDRAILS.md`, `docs/SECURITY_REGRESSION_REGISTER.md`, and the related files under `specs/`.
2. Add or update a feature spec with linked base IDs and Given/When/Then scenarios.
3. Name changed contracts, observability, rollout, and rollback behavior.
4. Add permission, workflow, or state-transition tests before calling the spec complete.
5. Run `npm run quality`; run E2E for changed user workflows.
6. Map relevant do-not-repeat lesson IDs to their negative checks. Record new
   security failures in `docs/SECURITY_REGRESSION_REGISTER.md` with evidence, an
   owner and a next action; do not equate a documented control with installed
   provider enforcement or claim completion by suppressing a finding.

## Test maintenance and efficient daily work

- Journal exact owned fixture identities before UI waits. A whole-test timeout
  or closed page must not prevent independent cleanup and absence readback.
  Preserve the primary failure separately from cleanup errors; recover only
  the journaled fixture after fresh ownership/reference checks, never a sweep.
- When a responsive task boundary changes, audit every caller of its shared
  test helpers for hidden or inert controls as well as renamed labels. Exercise
  the real visible return action before reaching the next task's controls.

- Repo-scoped skills in `.agents/skills` keep detailed procedures task-specific:
  `loadgistic-engineering` for everyday changes/setup housekeeping,
  `loadgistic-ui-ux` for task-centered UI, navigation and localization work,
  `loadgistic-test-repair` for failed gates or stale-fixture audits, and
  `loadgistic-release` for preparing/resuming an authorized rollout.
  `loadgistic-github` handles branch/PR/review and authorized merge work, following
  `docs/operations/GITHUB_WORKFLOW.md`. Use the
  applicable skill; do not load every skill by default. They supplement these
  instructions and never grant additional permissions.
- Use `docs/AGENT_LESSONS.md` for the applicable failure category and practical
  stack-specific loop. Update affected tests/fixtures with behavior changes,
  including gated cases; resolve known findings together before another full CI.
  Preserve real denial, persistence and recovery checks.
- On this Mac, actual Chrome and loopback integration checks require the tool's
  authorized local-network/process access. Reuse the verified launch command and
  project ports from the latest evidence before a long run. A sandbox EPERM or
  Chromium crash before page interaction is an environment failure; correct the
  launch once before expanding the test matrix. Keep that failed launch distinct
  from product assertions, and never skip socket/SMTP checks to obtain a pass.
- Before pushing behavior or UI changes, map every changed contract to its tests
  and shared fixtures. Search for old labels, route and identity formats, roles,
  dialogs, map selectors, palettes and layout assumptions across web, phone,
  native and SQL coverage. Update the complete affected set in the same change
  and run its specs locally, including related scenarios and both browser sizes.
  Resolve known failures before triggering GitHub CI. Use CI to verify the
  locally reconciled candidate. Keep a receipt of the source and local results.
- For migration-based database diagnosis, inspect the selected database catalog
  and final installed function definition first. An older CREATE statement is
  historical evidence: check subsequent replacements/drops before reporting a
  current requirement, missing feature or repair prerequisite. Label unconfirmed
  source inferences explicitly; do not build a fix for an already-removed rule.
- When delegating follow-up work, use `followup_task` for an idle/completed
  agent. `send_message` informs a running agent but does not start an idle one.
  Check task state before waiting on a dependency; do not wait on an unstarted
  task. Keep file ownership and the next executable step explicit (NR-68).
- Bound generated-file searches by line length as well as line count; `head`
  does not prevent one embedded JSON line from consuming the working context.
- After one controlled retry, diagnose the observed cause before repeating slow
  or failed work. Improve recurring friction proactively and record its measured
  result, evidence and remaining action in the existing register/checklist.
  Separate hypotheses, manual rules and installed automated enforcement.
- Treat scripts/CI as maintained code: bounded failure, negative tests, safe
  diagnosis and useful timings. Run `npm run check:workflow` before expensive
  setup; install its pinned linter once with `npm run tools:workflow:setup`.
- Keep detailed release reuse/freshness procedures in the release skill and
  working lessons. Existing production/visual authority below remains mandatory;
  skills do not authorize additional work or replace its evidence.

## Architecture

- `src/app`: Next.js App Router pages and route handlers
- `src/lib/domain.js`: pure domain rules
- `src/lib/repository/supabase.js`: server-only Supabase/PostgreSQL adapter
- `src/lib/*/supabase.js`: bounded application ports for managed workflows
- `src/lib/auth.ts`: signed session cookie boundary
- `supabase/`: PostgreSQL schema, RLS, RPCs, Auth, and Storage configuration
- `resources/fixtures/managed-market.json`: credential-free local managed fixture
- `tests/`: domain, managed-contract, and browser workflows

## Rules

1. Keep state transitions explicit in `domain.js`.
2. Authorize every mutation in server-side application services and PostgreSQL commands.
3. Do not expose proof files without shipment authorization.
4. The public directory shows transporter identities and preferred coverage. Capacity
   belongs to a planned route shared with a trusted network. Show Full privately
   with zero space. Off Duty removes capacity from discovery. Show report age
   and location age separately, and ask users to confirm older estimates.
5. Use ETB or Quote Requested; do not introduce USD marketplace prices.
6. Show only data derived from actual records or verified inputs.
7. Preserve mobile-first simplicity. Owner decision October14 supersedes the
   one-truck provider-owner limit: all Transport Provider owners may add multiple
   Draft trucks; employed drivers retain one assigned truck only. Driving owners
   keep map Home. Live status alone permits internal operations. Apply the
   current role-specific visibility rules above. Retired trucks restore to
   Draft before explicit Go Live. Publication, exact reviewed ownership/financed licence and
   drive/manage permission are distinct. Follow FEAT-FLT/VER/IAM-001 / ADR-079 /
   NR-18 for authenticated owner scope, atomic assignments/lifecycle, preserved
   history and unfinished-Tracking denial. Do not equate declaration or generic
   document approval with provider ownership, financing or licence holder.
8. Add tests for every permission or workflow change.
9. Update `docs/DECISIONS.md` and `docs/PROGRESS.md` when architecture changes.
10. For OAuth, email, Storage, payments, or another external boundary, a unit
    test or `curl` redirect is not completion evidence. Exercise the visible
    browser control end to end, verify the intended user-visible destination
    or inbox, and confirm the running process loaded the expected adapter. Log
    only sanitized status/count evidence; never print mailbox bodies, OTPs,
    callback secrets, tokens, or customer contact data.


## Marketing graphics quality

Inspect every new or changed graphic before accepting it, including generated
artwork, screenshots, composite images and store assets. Review the full image
and its actual desktop and phone crops. Reject malformed anatomy, impossible
vehicle bodies or wheels, unsupported loads, incorrect device orientation,
artifacts, garbled text, invented interfaces and unearned verification or
performance claims. A plausible thumbnail is not enough. Keep people, cargo and
devices legible at the size used; do not hide defects behind cropping or overlays.
Use real product captures for depicted Loadgistic interfaces. Keep an asset
provenance and review record, and inspect the in-page result after optimization.
Graphics must support the person's task and the actual product narrative.

## Visual review during implementation

Build new controls with the existing web and mobile typography, contrast, spacing,
icons, touch targets and action hierarchy. Exercise them while implementing the
feature with realistic names and values, including a narrow phone. Check focus,
scrolling, empty and full states, loading and recoverable failures. Correct
clipping or ambiguous labels before moving on. Use the emulator when native
layout, navigation or map behavior matters and close the session after checking.

For driver reporting, begin with the populated independent-driver and assigned
fleet-driver home screens. Check that the current capacity or duty action is
visible before scrolling, that the saved space and freshness are readable, and
that location, route, and photo controls stay reachable. Compare web and native
branding and layout, then publish a synthetic update and confirm what the
authorized shipment owner can see.

## Local visual review before UI deployment

- Owner instruction (2026-10-22) supersedes the earlier owner-visual-approval
  gate: the agent performs and records the visual review. Keep the dev server
  running, inspect the actual changed screen in Chrome on desktop and phone,
  complete the affected task, and check saved results and permission boundaries.
  Check the affected Expo view too. Native permission and app/service lifecycle
  checks require the exact installed build on an authorized Android device;
  the owner's November13 request also permits a task-owned managed virtual phone
  within its agreed account, artifact and budget. Verify its exact instance/ADB
  identity. Physical hardware, OEM battery and tracker behavior still need their
  own physical-device evidence; owner-phone sessions retain the permission rule
  below. Record URLs, screenshots, interactions, failures and remaining limits.
  Do not claim a screen reviewed from screenshots or tests alone. Ask the owner
  only when a product decision or access needed for the review is unresolved.
  After the agent's review passes, run the required full tests/release gates.
  Deployment still requires the owner's explicit request and all production gates.

- For shared shell, map, navigation, data-loading or query changes, follow
  [workspace size and loading checks](docs/operations/RESPONSIVE_PERFORMANCE.md).
  Record the before and after for the affected users, including the smallest
  usable screen, first interaction, repeated navigation and result completeness.
- Performance-only requests authorize optimization of the existing experience,
  not a redesign or additional user work. Establish the existing appearance,
  click sequence, automatic behavior and result completeness before editing.
- Keep batching, caching, aggregation and loading modes internal. Do not add
  user-facing mode switches, confirmation clicks, manual loading requirements or
  reduced discovery coverage to meet a performance target without explicit owner
  agreement to that specific tradeoff before implementation. If an optimization
  cannot preserve the experience, defer it and explain the measured limitation.
- Write regression acceptance from the original workflow and the owner's request,
  not from the proposed implementation. A self-authored spec or passing test
  cannot grant permission for a product change. Review before/after interaction
  and completeness alongside actual performance evidence. See NR-13.

- For every visible UI or map change, start and keep a Loadgistic local server
  running against local services. Record the working URL, exact interaction and
  focused desktop and phone screenshots; share them with the owner when useful.
- Run focused interaction tests first, then complete the agent-led browser and
  affected Expo review before full release gates. Automated screenshots and
  passing CI alone do not establish visual or workflow quality.
- Record what was actually reviewed and its outcome. Material visual or
  interaction changes after review require another local review. Never silently
  redesign markers or add interaction steps while fixing loading or clustering.

## Hands-on workflow verification

- Follow [workflow verification](docs/operations/WORKFLOW_VERIFICATION.md) for
  sibling implementations, outcome evidence and defect prioritization in a
  whole-platform review. A rendered route is not a completed user task.

- Complete the affected role and workflow checks on web and mobile before starting
  a signed release build or submitting to a store. Use local development and
  installed test builds for this work. Record actual task completion, permission
  denials, desktop and phone visual checks, and native-specific acceptance. Test
  a corrected workflow again before using a release build to verify it. Reuse an
  existing signed artifact only when its executable inputs are identical to the
  qualified source and its own installed-device checks pass.
- Owner instruction, October20: agents may use actual Google Chrome to exercise
  Loadgistic web workflows without asking for browser permission each time.
  Verify the app, origin and environment first; use separate browser contexts
  and assigned synthetic accounts so agents cannot overwrite each other's work.
- Test tasks, not just page loads: sign in, navigate, type, save/cancel, reload,
  recover from errors and sign out. Verify saved API/database state and relevant
  role/privacy denials. Inspect layout, labels, loading and reachable controls on
  desktop and phone web. Screenshots alone do not prove a working transaction.
- Cover the affected provider, driver, shipper/broker and team roles; admin and
  platform staff remain web-only. Delegate independent journeys when requested,
  with one owner for shared fixtures and serialized heavy browser work on this Mac.
- Prefer local services and disposable owned fixtures. Production inspection
  must identify the deployed version; testing an older live version does not
  qualify the candidate. Browser permission does not expand production write,
  account, communication or release authority.
- Ask before each session using the owner's Android phone, including a dev
  build. Native permission, background location and closed-app notifications
  need actual device checks; Expo web is not a substitute. Touch only Loadgistic.
- Record observed steps, role/environment, actual outcomes and untested limits;
  report what was verified instead of claiming that clicking every page proves
  the entire platform. Reuse unchanged passing evidence to avoid repeated suites.

## External support communication

- Keep support emails short, courteous and limited to what the recipient needs
  to perform the specific requested job: the affected project, a clear request,
  any prerequisite they asked us to confirm, and essential compatibility limits.
- Keep our backups, internal audit evidence, release gates and follow-up checks
  on our side. Do not send hashes, test inventories, implementation instructions
  or extra reporting requests unless support needs them to resolve the case.
- Respect the provider's proposed supported procedure. Ask them to do only work
  that requires their access; do our own application and security verification.
- Brevity must preserve material safety constraints and accurate claims. Editing
  a draft does not authorize sending it or expanding a production change's scope.

## Production authority — FEAT-SEC-001

- Before starting any web or Android release build, reconcile the owner's requests
  in order against the current candidate, local and remote branches, and active
  worktrees. Maintain the [release scope record](docs/operations/RELEASE_SCOPE_REGISTER.md)
  as decisions change. Record what replaced an earlier request and carry open
  items across turns, compaction and handoffs. Compare the final decisions with
  the exact planned web source, hosted changes and Android build inputs. Ask a
  focused question before building when an unresolved decision could change the
  candidate. State partial, deferred and unverified work in the approval request
  and final readback.
- Review the [launch checklist](docs/operations/LAUNCH_CHECKLIST.md) for public
  search, installed app links, pilot workflows and post-release service checks.
  Recheck the items affected by the candidate.
- Owner decision, 2026-09-17: production changes are owner-only for now. The
  agent prepares and tests changes but must not apply hosted database writes,
  credentials/configuration changes, repository/environment protections, merges
  or production deployments using the current administrator identity. No separate
  automation account is selected. The approved read-only backup and isolated
  restore remain authorized. Future automation requires a new owner decision.

- One-time 2026-09-17 exception: the owner subsequently authorized agent help
  executing this reviewed Loadgistic repair/release only, preserving every backup,
  target/digest, security and CI gate. See the scoped exception in
  docs/PRODUCTION_AUTHORITY.md. It does not permit ownership/privilege bypass,
  broad settings replacement or unrelated changes. Owner-only remains the
  default outside that task and after it ends.

- Routine agent work uses local services and project-scoped read-only production
  inspection. Keep production administrator/PAT/database-owner/service credentials
  outside the routine agent environment. Repository rules are not a sandbox.
- Never run hosted `supabase config push`, broad Auth replacement, arbitrary
  production SQL, role/ownership escalation, or catalog edits. Never use a more
  powerful credential to bypass an ownership denial.
- Production writes require the owner's review of the exact project, immutable
  artifact/digest, SQL or fields, current/proposed state, protected backup,
  restore evidence and rollback. A prior deployment approval does not authorize
  unrelated provider, SMTP, secret, signing-key, network, billing or deletion work.
- After ambiguous remote results, stop writes and inspect; do not automatically
  repeat or restore broad settings. Retain history and security containment.
- Normally no release while critical advisors, catalog checks or required CI fail.
  The owner's September 20 one-release exception in docs/PRODUCTION_AUTHORITY.md
  permits this reviewed release before the known PostGIS provider repair only
  after its other prerequisites pass. Keep the finding and failed check visible;
  do not disable checks or apply this exception to any other failure or release.
  New public tables require RLS before exposure, including extension-created tables.
- Follow docs/PRODUCTION_AUTHORITY.md. The 2026-09-16 approved database/private-file
  backup is a limited exception for that exact export and isolated restore; it
  does not authorize general configuration writes or new administrator access.
