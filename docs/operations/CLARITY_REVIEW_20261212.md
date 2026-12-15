# Clarity and workflow review — December 12, 2026

Later December 12 extension: About, signup presentation and business-email reset are now part of the same local candidate. The counts and receipts below describe the earlier clarity freeze; see [the additional review](ABOUT_SIGNUP_REVIEW_20261212.md) for final combined qualification. No release is implied.


This local batch starts from main `5cd7025e` on
`fix/clarity-workflow-review-20261212`. The owner asked for confusing language,
placement, incomplete interactions and bugs to be found and repaired across
roles, web and mobile. It preserves the existing product structure and palette.
It does not authorize production changes or a new Play release.

## Repairs and their user consequences

| Area | Observed problem | Result |
| --- | --- | --- |
| Preferred routes and areas | Some editors closed after requesting a refresh even when the parent read failed. Unknown saves could lose their selected cities. | Keep the draft and canonical place IDs. Confirm the affected reads before closing. A known saved write has a read-only retry; an unknown write requires checking history and explicitly resuming. |
| Fleet actions | Restore and invitation actions could report completion against a failed refresh or malformed acknowledgement. Restoring the last retired vehicle hid the way back to active vehicles. | Check the response and read the saved state; do not repeat an acknowledged action to recover its display. Keep Active vehicles available in an empty archive. |
| Shipment updates and appeals | A saved status or appeal could clear its note before the detail read succeeded. | Keep the task and evidence until readback succeeds; retry the read without reposting. Camera eligibility, location consent and status permissions remain intact. |
| Account details | A matching read was described as proof of the unanswered request; native recovery could offer another save after an acknowledged write. | Say that saved details match the draft. Preserve the draft and distinguish a confirmed save from an unknown result. |
| Support | Matching reply text/filename was treated as proof of a particular send. Mobile history Back lost page 2. | Preserve an unanswered reply and attachment, offer saved history in a separate tab, and return a past chat to its history page. |
| Admin | Current capacity coverage was called planned; related-record Back lost its originating search/page; a filtered empty queue implied every queue was empty. | Name current route/area accurately, preserve one validated return chain and describe the actual empty scope. |
| Languages and map keys | Some wording confused available space, loaded space and future reservations. Generated place prefixes and loading labels leaked English. A single planned route was unnecessarily numbered. | Align English/Amharic/Afaan Oromo/Somali task terms, translate app-owned generated labels without rewriting place names, and retain numbers only for explicitly indexed route keys. |
| Location provenance | New browser coordinates inherited a disconnected native phone's proof and observation time. | Migration 346 gives the replacement point its own freshness. Valid native proof is restored atomically by the existing wrapper; historic evidence is preserved. |

The native passing-city guard now matches the web/session handler's requirement
for a selected canonical place. The normal native picker does not commit typed
search text as a selected city; the invalid internal draft case is defensive
handler coverage, not evidence of an ordinary user-facing picker failure.

The preferred-coverage dialog now follows an unsaved switch between Route and
Area while the saved vehicle summary continues to name its persisted coverage.
Cancel/reopen restores the saved choice. Its error feedback uses the selected
language and the appropriate route/area fallback.

## Verification and evidence boundaries

The route inventory contains 87 web entries, including error/not-found routes,
and 43 Expo route/layout entries. Separate source reviews trace the affected
operations, labels and mutation/read families; this inventory is not a claim
that all route, role and state combinations were manually exercised.

The root used actual Google Chrome with local services and managed examples.
Settled driver-map captures at 390 CSS pixels cover all four languages. The
broker's selected vehicle, current route at 320 pixels and Tracking handoff
retain the exact vehicle context. Account, Support attachments and Admin
related-record return tasks passed against real local persistence. Public
Discovery fleet/vehicle return, directory versus capacity filters, Tracking
ID/link entry, fleet Map/List context and phone language controls have focused
browser coverage. Expo preferred-coverage save/edit/remove and recovery checks
use isolated local fixtures. Loading-only captures are excluded from visual
acceptance.

| Verification | Completed result |
| --- | --- |
| Web quality gate | 2,262 tests passed, no failures or skips; source, specs, workflow and type checks passed. |
| Mobile | 784 tests passed, no failures or skips; final types and lint passed. All 1,090 explicitly marked messages have Amharic, Afaan Oromo and Somali entries. |
| Actual browser tasks | 21 unique focused cases completed on web and Expo, including desktop and phone navigation, interrupted writes, saved readback, camera proof, appeals and exact cleanup. |
| Database | Four focused SQL suites and the guarded migration inverse passed; browser freshness and permission readback confirmed. |
| Production web compilation | Passed. This local output is not a deployed or production-configured artifact. |
| Examples | The finalized source refresh has 143 distinct active-vehicle receipts and at most one future route each, with route, workspace and postapply guards. The command's matched-18 figure is the legacy repair subset. A second startup performed no refresh or duplicate writes. Genuine device observations are not re-dated. |

Two older test renderers needed the extracted location helper. Five new
duplicate-project exclusions were explicitly reviewed: the actual phone or
desktop target of each case ran. No functional scenario was disabled to make
the suite pass. Type-only annotation repairs followed the repository's React
typings; the emitted JavaScript/AST was verified unchanged from browser review.

The final local refresh exposed a Docker/psql stdin stall after the summary and
before COMMIT. Its exact owned transaction was rolled back and the absent
generation audit independently checked. The writer now sends a terminated final
line and explicit quit, with a bounded child timeout and idle-transaction limit.
The corrected guarded refresh completed; the operational source/spec/workflow
checks passed again. Production was untouched.

Migration 346 reproduced the stale-proof defect before repair. Four local SQL
suites passed after apply, and the exact inverse restored the previous source
hash and private execution permissions. The installed local hash is
`d688526849296dd8dd9ba5a77e0050178845b98fcfa4976907b95355b3b0757e`.
An actual browser `/api/capacity/location` POST returned 200; a fresh database
read confirmed the new timestamp and null inherited phone proof fields.

Detailed local evidence is under `.local/clarity-review-20261212/`, including
the route inventory, source review receipts, SQL apply/inverse results, browser
logs and unmodified screenshots. It contains no production release authority.
The marketing handbook is updated alongside the affected workflows.

After the final refresh, an owned Chrome session inspected populated Discovery
at 1440 pixels and the sample Dispatch map at 390 pixels. Both had settled
markers and tiles, correct headings and no horizontal overflow. The browser
was closed afterward; the local preview remains on port 3100. The final
machine-readable receipt is `.local/clarity-review-20261212/FINAL_REVIEW.json`.

## Limits and release status

Catalog checks and visual fit do not replace review by fluent pilot users.
Proper place names and user-written messages remain unchanged. Native browser
previews do not prove Android permissions, background GPS, camera hardware or
push delivery. The previous code 18 installed acceptance remains evidence only
for that released binary; this branch has no new signed build or store upload.

The production release remains the previous main/live tree at schema 345.
The refreshed, visible Google Play Closed page confirmed code 18 **Available
to selected testers** on December 12. Its release date is December 11. No new
hosted write, CI run, merge, deploy or Play submission belongs to this batch yet.
