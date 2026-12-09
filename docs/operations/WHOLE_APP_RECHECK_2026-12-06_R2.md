# Second whole platform review December 6

This follow-up reviews the held local candidate across the 85 web page entries,
39 Expo screens and their role tasks. It focuses on sibling implementations,
interrupted work, actual saved outcomes and visual composition. Production,
pushes, merges, signed builds and Play publication remain held. The preceding
[review](WHOLE_APP_RECHECK_2026-12-06.md) is retained as earlier evidence.

This local review is complete. Source checks, visual observations, completed
tasks and installed-device qualification are reported separately below.

## Recurring mechanisms

Several defects were omissions in another implementation of a workflow already
repaired elsewhere: business documents versus generic documents, business Auth
versus mobile Auth, and private documents versus shipment proof. Lost-response
recovery also differed between creation, sharing and Support. Moving controls
into dialogs exposed incompatible inline grid rules. These are concrete
integration and verification gaps in this candidate; AI is not a reason to
accept them.

The longer paired dispatcher journey also found an unintended dependency:
Tracking links used the photo route identifier. Correctly excluding future
cargo photos therefore removed the planned-route handoff. Separate route IDs
now preserve that handoff while keeping future photo controls absent; the
actual web/Expo journey passed with the exact current and future route IDs.

The audit itself needed correction. Early captures included loading maps,
streamed redirects or duplicate-looking shells before final content. Some test
failures came from stopped/restarting development services, incorrect fixture
permissions, fault-injection HTTP metadata, ambiguous locators or cleanup order.
Those are recorded separately from product defects. A page count or green
collector cannot establish usable screens or completed transactions.

The [workflow verification procedure](WORKFLOW_VERIFICATION.md) now requires
outcome evidence, sibling tracing, independent review and explicit treatment of
uncertainty. It also distinguishes a successful transaction from a matching
document name: editable metadata cannot prove that an unknown upload succeeded.
The engineering skill's stale two-future-route instruction is corrected to the
owner's current one-future-route decision.

## Repairs in this pass

| Boundary | Corrected behavior |
| --- | --- |
| Business documents on web and mobile | Changing category clears previous evidence and details. Unknown submissions require readback; an unrelated matching request cannot produce a success claim. Known validation failures keep the same-target draft. |
| Workspace creation | Read the exact actor's owned workspace after a lost reply or possible late-commit conflict. Failed reads preserve the checkpoint; another POST is an explicit decision after readback. |
| Native Support and vehicle sharing | Preserve the draft or decision through uncertain writes, provide authoritative refresh, and block stale repeat actions. |
| Native task exits | Workspace creation and team commands guard pending/unconfirmed exits with honestly disabled controls. Document dialogs may close after the request settles while preserving their recovery checkpoint. |
| Updates | Preference and acknowledgement writes have bounded waits and no automatic mutation retry. Identity/eligibility changes and 401/403 invalidate old replies and private alerts; transient failures remain recoverable. |
| Business Auth | Temporary network/Auth failures remain retryable service errors rather than incorrectly expiring the session. |
| Private file delivery | Verification, retained receipts, Support and owner images recheck current authority after Storage returns; changed/replaced evidence is not delivered. |
| Historical Support evidence | A lost database acknowledgement no longer deletes an object that may already belong to the saved message. |
| Calendar input | Impossible dates are rejected before Verification, Tracking and authority writes; valid leap dates remain supported. |
| GPS administration | The unavailable tracker selector has a visible, truthful state. Unknown enrollment results require an exact-context refresh before another registration. |
| Staff dialogs | Review notes, decision controls, sponsor type/provider and date fields receive the layout needed inside the focused task. |
| Focused document and GPS views | Document Close stays reachable, cancellation restores focus, and the phone GPS roster gives identity/status and its action room. |
| Native labels | Featured's directory action describes Discovery, and private-document OS sharing uses the existing translation. |
| Single upcoming route | Ordinary vehicle controls and headings use Planned route. Retained legacy multi-record repair keeps the appropriate plural wording. |
| Planned Tracking handoff | Tracking uses the selected current or future route ID independently of photo eligibility. Limiting cargo proof to the current route no longer removes the future-route action. Preferred/location-only signals do not acquire a route-specific Tracking action. |
| Shared shipment return | Back from a shared shipment respects the requested shared collection instead of reopening creation because its URL also retains route context. A normal route-specific creation link still opens its draft. |

The final fresh shell checks found one header and usable navigation at both
widths. Fresh phone entry and resize also kept the actual driver marker and
routes visible. The earlier duplicate-looking shell and cropped-map captures
did not justify a shell or map rewrite.

## Local fixture isolation

Public readback exposed twelve abandoned automated-test provider owners, separate
from the curated example cohort. Their exact identities and dependencies were
inventoried before the existing local-admin deactivation command quarantined
them reversibly. No accounts, vehicles, history or connections were deleted;
no new directory hiding rule was introduced. Real local API readback confirmed
all twelve absent and all thirty eligible curated providers retained.

Before/after signatures confirmed 143 managed vehicles, eleven test vehicles,
eleven shipment rows and nine connection rows remained unchanged, with no
unrelated access changes. The private receipt contains an unexecuted reactivation
recipe. Curated phone observations were separately fingerprinted before the
final example refresh. This was local fixture maintenance, not a production
change or a replacement for complete test teardown.

The managed cohort was then refreshed twice with generation
`local-20261207T003227042Z`. Readback found 143 distinct vehicles with fresh
current reports, a location with provenance and exactly one future plan each.
The 141 synthetic location reports updated; both real-phone observation
fingerprints remained identical, including their original observation times.

## Verification and remaining qualification

Private receipts are under
`.local/whole-app-recheck-20261206-r2/`; corrected final batches and diagnostics
have separate locations. Route inventories do not claim every input, role or
device permutation was executed.

Completed evidence already includes the 85-entry web route reconciliation,
39-screen Expo source/action review, 25 real local HTTP checks and a private
Storage positive/foreign/anonymous readback. Fourteen distinct new web recovery
outcomes passed across their original batch and exact selector replays; the six
new Expo recovery tasks passed on the phone project. Final localized document,
driver resize and shell replays are recorded separately. Native unit checks
passed 649 tests without skips, together with whole-app lint, types and all
1,078 explicit translation messages. These are separate forms of evidence, not
a combined count of completed user jobs.

The first full web/shared gate exposed three test integration failures: the
skip registry could not see a beforeEach project guard, a Support source
assertion still expected cleanup at its former call site, and a scoped command
test did not wire the new private-file helper. The guard now sits in each test
body with identical project behavior. The other tests preserve definite-rollback
cleanup, unknown-commit retention and scoped command assertions through the
actual shared helpers. All affected checks passed before the final gate replay.

The full web/shared replay passed 2,042 tests without skips. Its final type step
found six missing callback types in the business document form. A single
state/setter annotation corrected them; root typecheck and all thirteen focused
document tests then passed. Before/after JavaScript emit is byte-identical, so
the runtime test result remains applicable without another full repeat. The
failed initial receipts are retained alongside the corrected checks.

The three affected existing paired web/Expo cases passed: current/future route
matching and Tracking context, saved-lane persistence, and the complete
owner/provider/staff operation. The last case exercised both clients' capacity
and Tracking, provider sharing, staff reads and an exact same-origin
`BUSINESS_FORBIDDEN` denial. Its real Back action returned to the same shared
shipment without reopening creation. Twelve captured disposable fixture scopes
were empty after cleanup; public Discovery returned thirty curated providers.

Root's final actual Chrome batch passed both cases in 23.6 seconds. It checked
fresh public/private projections, current and future route details at desktop
and 320 pixels, exact future-route Tracking context, and the narrow GPS roster
and device details. Root inspected the final images, including the usable
current-route photo controls, future reserved estimate without photo controls,
and the full-width GPS action below its readable identity. The final route
reconciliation contains 349 observations covering all 85 source entries, with
no entry missing this pass's replay. Those observations include aliases and
denials, rather than 349 independent completed jobs. Expo has 57 settled visual
observations across six user groups alongside its 39-screen source review.

Final executable/test inputs: HEAD `4d68dcdee5e677220c9eda1f996b682af8d0595c`,
2,697 files, SHA-256
`729b405a7cd10f5f03b9df65010240dc7cc9cebd6366d05f9f27f2b347f3dcb2`.
After the annotation fix, only the actually replayed parity test changed;
application runtime stayed unchanged. The final skip-registry checks passed
38/38. Local schema remains 343 with the previously documented ledger at 333;
this pass adds no migration. Development-server memory-threshold restarts are
retained as interrupted-run evidence, not production performance results.

Audit Chrome and Metro are closed; Next 3100 and the local database remain
available. No emulator was started. No commit, push, remote CI, merge,
production mutation, signed build or Play operation was performed. Existing
release holds remain in force.

Installed Android camera, background location, push, signed links and Play
installation remain separate from Expo/browser checks. The exact next signed
artifact still needs those checks before launch. Real pilot participants are
also needed to establish whether the task names and groupings are clear in use;
agent role-play does not supply that evidence.
