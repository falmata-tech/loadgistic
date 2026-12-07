---
name: loadgistic-test-repair
description: Diagnose or repair Loadgistic stale tests, fixtures, failed CI, or slow verification. Use for failed-gate diagnosis and explicit stale-test or fixture audits. Excludes unrelated apps and release execution.
---

# Loadgistic test repair

Work from this skill's repository root, not the IDE's other open project. Start
with the active section of `docs/PROGRESS.md` and `git status --short`; preserve
pre-existing edits. AGENTS.md and the latest user decision control this procedure.

Find the changed contract in `specs/` and the actual call path. Classify the
failure as product, obsolete assertion/fixture, infrastructure or tool access.
Compare inputs and saved outcomes, not just test titles or passing compilation.
Retired-feature absence/denial tests remain useful; retained historical helpers
do not establish an active feature. A test-list command does not exercise setup.

Search affected tests and their shared fixture creators together, including
gated captures, web/phone, Expo, SQL and operational setup/verifier scripts.
Trace the complete `configure-local-supabase` verification chain when a stored
workflow changes; passing unit/E2E tests do not execute those operational checks.
Repair the smallest complete set before
another long gate. Preserve denial, private-data, persistence, recovery, scale,
viewport and touch-target assertions. Own synthetic fixtures and clean exact
records/uploads in finally; never borrow mutable customer records or sweep data.

Before building a workflow fixture, read its complete authorization and lifecycle
predicate: actor, assignment, status, source and required events. Do not borrow
the first seeded record for a stateful layout test. An edited local example may
satisfy conditions missing from fresh CI. Own the record, assert its denied and
eligible projections explicitly, and clean only that fixture.

For changed UI, search E2E assertions for retired button text, section roles,
palette values and height bounds before the first broad browser run. Compare
each with the reviewed live screen. Launch one browser test first; if Chromium
fails before page load, classify the runtime restriction rather than treating
every resulting test as a product failure.

For a failed release run, collect one bounded batch of unique failing case IDs,
source titles, projects and assertions. Diagnose one representative case per
shared failure family on the verified warm local stack, with one browser worker
and zero retries, before expanding to affected siblings. Verify synthetic
identities and route geometry; assert persisted terminal outcomes rather than
transient UI that intentionally disappears. Preserve an unreproduced failure as
unresolved instead of calling a local pass a repair.

Measure queue, setup, compilation and test time before changing concurrency or
caches. Use an existing CLI watcher with a bounded interval for running CI;
report changed failures, completed phases and terminal outcomes rather than
repeated model-driven heartbeat queries. Keep larger pipeline restructuring out
of a narrow repair unless its measured benefit and guard parity are proved.
GitHub job retries use the original commit; a source fix requires its own final
source qualification, not a claim that retrying the old run tests the fix.

Run focused cases with their actual preconditions and bounded reports. Use
`npm run check:workflow` for delivery scripts/CI and existing `npm run quality`
for the complete local gate when due. Read `docs/AGENT_LESSONS.md` only for the
relevant failure category; search the detailed regression register by its ID.
Use the browser project/config and local ports in the current checked-in setup;
verify the responding app and database target before testing. Run heavy browser
and unit gates sequentially on the Mac. After one controlled retry, diagnose.

Apply NR-61/76 and the November 15 CST loop in `docs/AGENT_LESSONS.md`: retain fixed
operation IDs, safe SQLSTATE/unknown and duration before long runs. Reuse unchanged
passing receipts and an available verified initialized isolated database with
rollback tests; reserve full restore for release or production-specific diagnosis.

Record reviewed, changed, tested and still-unverified files separately. Reuse
completed unchanged receipts after interruptions. Coordinate shared-file edits
with the main agent; parallel source review does not justify concurrent mutation
of shared fixtures. Start one exact-source CI only after known findings and
focused failures are resolved. Do not deploy, read secrets or broaden log access
because a test needs diagnosis. Report owner-facing results in simple language.
