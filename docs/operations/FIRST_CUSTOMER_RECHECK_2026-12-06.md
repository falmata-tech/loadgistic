# Additional first-customer review December 6

This follows the [whole-platform review](WHOLE_APP_RECHECK_2026-12-06_R2.md).
The owner requested another practical pass before launch. Its focus is the
transitions a first customer experiences, including interrupted saves and
returning to the same record. Production, push/merge, remote CI, signed builds
and Play remain held. This additional local pass is complete.

## Findings and repairs

| User experience | Repair |
| --- | --- |
| A loaded planned-route editor could keep old routes and actions after access was denied. | Both clients clear protected route/form state on definitive denial. Uncertain writes require refresh; known validation errors keep the draft. Web instances also follow the exact vehicle/driver pair. |
| A timed-out capacity save could re-enable Save, or accept a malformed acknowledgement as success. | Require strict positive acknowledgement. Unknown outcomes hold another submission and lead to a saved-state check, without automatically repeating the write or claiming success. |
| Mobile could read the latest report but reopen an old value from its parent. | Await the real confirmed parent reload. A false or failed read keeps the checkpoint; transient query errors retain the active same-assignment draft. Authority changes still remove it. |
| Web's error could be below the visible scroll area, with cramped Oromo recovery controls. | Keep feedback beside the footer, make Refresh the recovery action and give phone labels enough width. Hide unrelated route planning while the capacity outcome is unconfirmed. |
| Compact Discovery search named its result region Transporter details. | Use the result-state label consistently with the visible heading. |
| The business licence form did not identify its selected business. | Show the canonical business name and @username in the dialog header. |
| Native fleet Map → Manage vehicle → Back lost the selected inspector. | Preserve the selected authorized vehicle and camera across the focused record; explicit Close clears the selection. Final real replay is tracked separately below. |

These are concentrated recovery, feedback and navigation issues. The composed
backend journey did not confirm a new backend defect or require a policy/schema
change. That observation applies to the exercised cases, not every possible
request or permission combination.

## Actual task evidence

- Fresh business entry passed on desktop and 320 pixels: Discovery → provider
  and vehicle → signup/sign-in, wrong then correct email code, terms, one
  business handle, canonical office-city selection, saved workspace and its
  empty licence-gated dispatch view. Licence cancellation created no document.
  The final business-identity header and reachable Close were inspected.
- Beta requests reached the actual local Mailpit inbox. Invalid Gmail input,
  Oromo unavailable/retry copy, forged signup step and wrong-role continuation
  were exercised on both widths. No real external email delivery is claimed.
- Web planned-route recovery passed both widths: uncertain write → denied
  refresh removes old data → authorized refresh restores the plan without a
  second POST. Current-capacity recovery passed desktop and Oromo phone,
  including visible feedback and a held server refresh that keeps actions
  disabled. Root's final two cases also proved the later isolation guard.
- The full delivery task passed both widths: provider camera proof for loading
  and unloading, owner proof viewing and approval, completion notification to
  Mailpit, account sign-in, one review, duplicate denial and reload. Camera input
  was Chrome's synthetic media device; this is not installed-Android evidence.
- A real local rollback transaction composed new-business licensing, exact
  grants, foreign/public exclusions, Tracking acceptance, capacity withdrawal,
  licence invalidation, blocked driver reassignment/removal, removed teammate
  denial and shipment-linked Support continuation/revocation. The driver's
  saved progress remained visible to the buyer. All fixture writes rolled back.

- The final 320px Expo daily job passed in 26.6 seconds. A committed 62% report
  with a lost reply entered readback; a failed parent refresh kept the draft
  and Save held. Read-only retry followed by Close/reopen showed 62%, and an
  uninterrupted browser save then succeeded. A future route retained its 55%
  reservation after response loss. Denial/reconnect preserved the correct
  permissions; explicit promotion consumed that one future leg, retained its
  route identity and published the new 45% current estimate. Fleet Map → Manage
  vehicle → Back restored the exact selected inspector. Root independently
  inspected the final recovery and fleet-selection images.

## Final local qualification

- Full `npm run quality` passed: 2,059 web/shared tests, no failures or skips,
  followed by successful TypeScript. Specs, source and workflow checks passed.
- Mobile's complete suite passed 674 tests without skips; TypeScript, full
  Expo lint and all 1,078 explicit translation messages passed.
- Root's delivery replay passed both widths; exact cleanup verification
  confirms all four original/final attempt scopes absent across 32 checks of
  Auth, profiles, providers, vehicles, shipments and Tracking sessions.
- Mobile's four disposable fixture scopes read back empty. Web confirmed its
  interrupted and completed setup fixture cleanup. Backend's entire composed
  transaction rolled back. Public Discovery returned thirty providers without
  the temporary completion or entry actors.
- The managed cohort refreshed twice with generation
  `local-20261207T020146854Z`: all 143 vehicles have a fresh current report,
  location provenance and exactly one future plan. Both actual phone observation
  fingerprints, including timestamps, were unchanged. The other 141 locations
  remain explicitly synthetic.
- Final fresh Chrome checks passed 2/2 in 24.8 seconds: public/private example
  scope, desktop/320 current and planned details, exact future Tracking handoff,
  current-only photo controls and readable GPS roster/detail.
- Final input receipt: HEAD `4d68dcdee5e677220c9eda1f996b682af8d0595c`, 2,700
  executable/test files, SHA-256
  `42fe25e445bb5deb25d64768dbf62ec687694a71f28414549f3421f9a9d116f6`.
  Source remained unchanged after these gates. No migration was added; local
  installed schema remains 343 with the previously documented ledger at 333.

Receipts are under `.local/launch-customer-recheck-20261206/`. Task-owned Chrome
and Metro are closed; no emulator was started. Local Next 3100 and the database
remain available. No commit, push, remote CI, merge, production change, signed
build or Play operation was performed.

## Verification discipline and remaining limits

The earlier 85 web route entries and 39 Expo screen entries remain the screen
inventory. This round adds task evidence at changed boundaries and reuses
unchanged evidence from the preceding review; it does not claim a new execution
of every role/input/device permutation. The
[workflow procedure](WORKFLOW_VERIFICATION.md) now explicitly covers parent
readback, swallowed failures and retention of an active draft through temporary
query errors.

Keep original failure receipts. Initial fixtures/assertions needed correction
for private-table REST restrictions, canonical city identity, compact search,
test-origin rate limits and route-handler timing. Root's first delivery runs
completed the user task but failed its newly added private-table cleanup read;
guarded read-only SQL fixed that verifier and the complete replay then passed.
No application ACL or permission assertion was weakened.

Exact installed-Android Back, camera, background location, push and signed-link
acceptance remain separate. Real pilot users are still needed to judge whether
the terminology and workflows are understandable. No agent pass guarantees a
defect-free launch or replaces that pilot observation.
