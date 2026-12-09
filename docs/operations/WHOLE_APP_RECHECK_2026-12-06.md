# Whole-platform local recheck — December 6, 2026

The additional owner-requested review covers every web and Expo route entry,
including nested tasks, aliases, restricted pages, recovery states and shared
dialogs. Confirmed defects were repaired and their affected journeys replayed.
Production, merges, signed builds and Play publication remain on hold.

## Coverage

| Surface | Source and actual task evidence |
| --- | --- |
| Web | 85 page entries and 31 layout/loading/recovery files. Runtime receipts cover active, alias, gated or missing-record outcomes at desktop and 320px. A canonical rewrite exercising its destination is distinct from executing every fallback branch. |
| Mobile | All 39 Expo screen entries, layouts and native link entry; settled role-based Expo observations, selected interactive tasks and four-language compact layouts. Installed Android evidence remains separate. |
| API/database | 251 API route files, 318 HTTP handlers, 25 actual local HTTP checks and 23 local SQL suites. Migrations 341–343 are installed locally only. |
| Staff/Admin | 54 settled states and 13 dialogs at both web widths; actual disposable account, document, proof, Support, privacy and Operations tasks. |
| Operations | Capacity create/edit/recovery, route continuation/promotion, fleet List/Map, exact vehicle Tracking and return, preferred route/area pins, overlapping signals, invitations through signup, saved lanes and focused sharing. |

Private local receipts are in `.local/whole-app-recheck-20261206/`.
`COVERAGE.md` separates source review from route observations. `ROOT.md`,
`BACKOFFICE.md`, `MOBILE.md`, `BACKEND.md` and `PUBLIC-SOURCE.md` identify actual
tasks and limits. Preliminary loading-only captures and interrupted runs are
retained as diagnostics, not counted as successful review.

The deeper browser group first passed 23 of 28 cases. Obsolete route labels,
map-test points obscured by the newer inspector/control layout, and a real
translated Fleet layout issue were diagnosed separately. Targeted replays then
passed both route transitions, both fleet handoffs and both overlap cases.
The phone Fleet replay checks all four languages with full primary-action
intersection and real hit tests. This is combined final replay evidence; the
original failed batch did not pass unchanged.

## Repairs

- Temporary Auth failures allow recovery without discarding a valid mobile
  session or incorrectly retrying an OTP verifier. Rotated credentials survive
  a temporary account-read failure.
- The retired capacity photo upload rejects gallery attachments before Storage.
  Current-route camera proof and authorized historical images remain separate.
- Connections page through the relationship set; sharing reaches accepted
  partners past the old 100-record limit. Uncertain partner decisions refresh
  sharing choices. Tracking-only members keep partner access without Capacity.
- Providers can use the existing read-only Shippers & brokers directory, without
  gaining business connection-request or unrelated vehicle authority.
- Legacy shipment binding retries validate the exact shipment/workspace, remain
  idempotent and ignore late prior-record replies. Asynchronously opened
  Tracking dialogs return focus to their initiating button.
- Web/mobile workspace Details cannot overwrite a concurrent name or canonical
  city change by retrying a stale form. Personal Account saves bind the exact
  actor and reconcile uncertain outcomes before another write.
- Document drafts follow their actor, subject, type and related vehicle.
  Changing the target clears evidence; same-submission rejection preserves it.
  Web feedback remains visible, and accepted uploads retain the canonical URL.
- Account/Fleet navigation keeps its destinations visible on narrow screens.
  Long editors retain Close/Cancel, pending exits look disabled, and Admin
  corrections retain their filtered return context.
- Directory aliases preserve Discover intent. Dispatch aliases normalize
  supported repeated choices into one applied filter. Ordinary API duplicate
  validation stays strict. Browser checks verify matching response data, not
  just a destination header.
- Privacy/Terms and the current fixture specification describe private Dispatch,
  example-only visitor capacity and the supported freight catalog. Superseded
  courier-car and email-capacity scenarios are identified as history.

## Verified local result

Full web/shared quality passed **2,021 tests with no skips**, TypeScript and
source/spec/workflow checks. Mobile passed **639 tests with no skips**,
TypeScript, focused lint and the strict translation audit. Focused post-fix
tests, APIs/SQL and browser replays have separate receipts; do not add overlapping
suites into a combined test total.

Final generation `local-20261206T214813016Z` was applied twice and read back:
143 managed vehicles have fresh current reports, known location provenance
and one upcoming route each. The 141 synthetic locations and two preserved
actual-phone observations retain their correct provenance. History, grants
and proof remain intact. Public and authorized private projections and settled
current-route screens passed final readback.

The owned development server was restarted to reclaim accumulated cache memory.
Local web/database remain available. Audit browser, Expo and emulator sessions
are closed; other projects were left alone.

## Separate release checks

Fresh native camera permissions, physical GPS, background location, Firebase
delivery and signed App Links need the exact next installed Android candidate.
This pass does not replace clean candidate database rehearsal, same-commit CI,
hosted migration/readback, store screenshot review or owner release approval.
Fluent-speaker review remains useful; the narrow Oromo Fleet label wraps, and
secondary management stays inside its bounded inspector.

Use the [release scope](RELEASE_SCOPE_REGISTER.md),
[example refresh procedure](EXAMPLE_NETWORK_REFRESH.md),
[Android testing guide](ANDROID_DEVICE_TESTING.md),
[web release verification](NETLIFY_RELEASE_VERIFICATION.md) and
[marketing handbook](MARKETING_AGENT_HANDBOOK.md) for the next release.
