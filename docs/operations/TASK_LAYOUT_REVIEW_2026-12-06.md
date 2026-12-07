# Task layout review — December 6, 2026

**Status: qualified locally; release held.** This report covers the owner's request to extend the compact Tracking layout to other screens that stacked unrelated work. It records source triage, implemented changes, actual local acceptance and the remaining release gates. It does not claim that every role/state on every route received a new visual pass.

## Review scope and decision rule

The source inventory covers **85 Next page entries and 39 registered mobile entries**. The web index records rendered components, collections and forwarding behavior; 24 entries do not render a JSX surface of their own. The native inventory includes wrappers/aliases over 36 screen files. These counts describe source coverage, not85+39 completed customer journeys.

The reviewer distinguished three kinds of scrolling:

- **Unrelated jobs stacked together:** replace the stack with an overview and explicit related tasks. Keep urgent actions visible.
- **A purposeful collection:** retain readable records, bounded pagination/history windows and a clear return destination.
- **A single form or reading task:** retain the complete transaction or policy when splitting it would add navigation or endanger the draft. Do not make one tab per field.

The resulting structure is compact context → current state/required action → related task. Related tasks use a bounded dialog or nested screen; paginated administrative collections use a validated URL task so reload, pagination and child-record returns preserve the selected job. Read-only video previews unmount on close. Stateful editors retain their existing draft and uncertain-write checkpoint.

Source triage and prior screenshots identified the largest remaining problems in Admin Account, Operations Tracking, public transporter profiles, business Account and document history. Provider/owner Tracking had already exposed the same problem: useful functionality was present, but full history, forms, agreement and sharing made the default record unnecessarily long.

## Layout and behavior disposition

| Workspace or job | Result | Required behavior preserved |
| --- | --- | --- |
| Provider Tracking | Current/next state, vehicle/driver, map and operational entry remain prominent. Details/management, progress/proof, agreement and completion/appeal work are focused tasks. | Assigned-driver-only fresh loading/unloading proof and location; ISSUE resume context; owner approval wait; appeals; recovery permissions/revision; party/email status; Support and review dispute. |
| Shipment-owner Tracking | Compact record/map with the current next action; focused history/proof, details, customer links, agreement and review. Unloading proof is reachable beside approval. | Owner approval completes unloading; read-only shared viewers do not inherit owner rights; current saved review replaces the editor; activity, Support, request/connection and team-sharing context remain scoped. |
| Guest Tracking | Existing map, explicit access lifecycle and focused timeline retained. | Link/code, expiry/revocation, optional approximate location and read-only projection; no owner proof or mutation controls. |
| Operations Tracking | Compact status/cargo/map and urgent open-appeal entry. Record details/management, timeline/proof and appeal history are separate tasks. | Original actor checks, exact record/return context, recovery capabilities, reasons and all appeal decisions/resolutions. Other record kinds retain their own behavior. |
| Admin Account | Identity/provider/authority overview; focused Fleet/GPS, Tracking, Documents, Support and business-membership collections. | Independent Customers/Operations/Trust/Support checks; employed-driver scope; canonical personal username/private administrator UUID; provider selection; every page cursor; child return to the selected task and searched Users list. Existing edits remain guarded dialogs. |
| Public transporter profile | Compact identity, published contact/trust glance and vehicle map early. About/ratings, account documents and cover video are focused tasks. Scoped directory cards put the fleet before preferred coverage and avoid repeating provider facts. | Public metadata, reviewed-document summaries, aggregate stars, contact publication and private exact-vehicle early returns remain unchanged. Closing video releases its player. No detailed live capacity becomes public. |
| Discovery, Dispatch and driver signal workspace | Existing map/filter/selected-record task structure retained. | Distinct provider discovery vs private vehicle signals; trusted-network visibility; selected vehicle/provider context; current/future/preferred route distinctions and existing unknown-save recovery. |
| Fleet and Manage partners | Existing list/map, vehicle/driver/device and connection/sharing tasks retained. Native vehicle editing moved from an appended form into a focused contextual editor. | Selection/Back context, assignment/publication/authority rules, private sharing grants, exact vehicle identifier and saved-readback hold. No new fleet permission. |
| Business Account | Verification remains upfront. Team and personal account work are focused tasks; narrow invitation actions follow the email rather than squeezing it. | Owner-only document/transfer/archive rights, team roles and permissions, invitation results and personal draft/unknown-write behavior. |
| Documents | Current badges and submission remain accessible; submitted history is a separate scoped task on web and native. | Exact actor/workspace/subject/type, original private-file endpoints, review notes/status and bounded history. Business document bytes survive Close/reopen until the user deliberately discards an eligible draft. |
| Account, verification and security | Existing details/profile/documents/security, submit/status/history and verification/deletion tasks retained. | Private identity, file subject boundaries, email/deletion confirmation, current permissions and readback. Native stale public-capacity helper copy was corrected without changing its endpoint. |
| Support/chat and staff queues | Existing inbox/team/current/past/new-chat separation and message windows retained. | Same conversation and assignment authority, linked shipment, attachments, read receipts, composer, closing result and retry/unknown-result handling. Conversation history remains purposeful scrolling. |
| Privacy | Native account/location/blocking actions moved before policy reading; blocked-provider management is focused. | Policy text and existing unblock authorization retained; pending unblock prevents leaving its task. |
| Featured, sponsors and platform review tools | Existing programme view/edit, sponsor task, review categories and bounded queues retained. | Atomic programme publishing, original moderation decisions and exact record permission checks. No fragmentation merely because a publishing form is long. |
| Signup, invitations, creation, About/legal and retired links | Existing focused creation/decision or purposeful reading retained; aliases continue to current destinations. | One logical transaction, draft and scope recovery; no speculative redesign or new route/API requirement. |

Business activation policy is unchanged by this layout cohort: broker and enterprise workspaces require their three current owner-bound approved documents at the existing activation boundary. Existing agreed Tracking and Support continue independently. Transporter account verification remains optional, with the separate additional-live-vehicle authority safeguard retained.

## Save, privacy and navigation checks

Layout changes must not make a form look finished while its result is unknown. The changes and peer reviews therefore checked:

- Existing in-flight locks and strict acknowledgements; no automatic replay of a possibly committed mutation.
- Explicit authorized readback after 408/409/network/server uncertainty. Ordinary validation retains a correctable draft; denied access removes private controls/data.
- Business owner actions use bounded request **and body** reads, exact `{ok:true}`, actor+endpoint binding and deliberate **Resume draft** only when saved state still permits another attempt. A matching review is displayed as current saved state without claiming an unknown attempt succeeded.
- Business document acknowledgement recovery is bound to the exact returned request ID/type in authorized history. An incomplete read does not fabricate a successful submission. Workspace/account/document408 responses retain the required checkpoint.
- Close/Back and nested tasks preserve file/draft state where intended, prevent active-write exits and restore context. Native child cleanup releases a parent busy lock when denied access unmounts that child; a late old reply must not unlock a replacement child's operation.
- Provider agreement-only mode does not gain owner customer-link controls. Business staff/shared viewers and guest links do not gain proof, exact location or owner mutations by entering another task.
- Account task URLs accept only a fixed task list and one bounded Users-inventory parent. This is navigation context, not authorization; every destination and command repeats its existing checks.

## Evidence: what was actually exercised

Receipts below are **local, ignored artifacts**. They are not public downloads or a substitute for the final integrated source fingerprint. Earlier failed/obsolete attempts remain in separate logs and are not counted as successful acceptance.

| Evidence lane | Actual result and limits | Receipt location relative to repository |
| --- | --- | --- |
| Source inventory | All 85 web entries indexed; native owner disposition for all 39 entries. Deep review grouped shared renderers and distinguished deliberate list/form/reading scroll. This is not a fresh visual test of every route/state. | `.local/task-layout-audit-20261206/api/INVENTORY.md`, `web-route-source-index.json`; `.local/launch-pilot-confidence-20261206/compact-tasks/mobile/INVENTORY.md` |
| Admin Account workflow | **2/2 passed:** private business identity; owner/employee1440/320; exact vehicle/Tracking returns; recovery Cancel produced 0writes; Customers-only direct-task denial; Support-only account denial; exact synthetic staff cleanup;0page errors. | `.local/task-layout-audit-20261206/api/account-browser.log` and `account-results/` |
| Admin Account final visual replay | **1/1 passed**,8 read-only states across1440/320; all 8 final images inspected. Redundant task chrome, cramped email and shrinking icon were corrected from actual images. Final 320 Overview1238px; Documents1555px for five related records with pagination. These are observed local states, not universal size limits. | `.local/task-layout-audit-20261206/api/account-visual-browser.log`, `account-visual-results/`, `RESULT.md` |
| Owner action recovery | **2/2 passed**,1440/320: held503 approval; readback/Resume; real approval; malformed review ACK; pending Close guard; failed read; Close/reopen retained draft; real review, authoritative read and reload. Exact synthetic teardown independently checked. Camera is not claimed by this metadata-only state fixture. | `.local/launch-pilot-confidence-20261206/tracking-detail/owner-action-browser-qualified-v2.log`; `OWNER_ACTIONS_AND_ADMIN_TRACKING.md` |
| Operations Tracking | **2/2 passed**,1440/320, plus Oromo320 structural read and500-character DOM-only cargo stress. Actual screenshots caught legacy column/stage CSS defects despite passing navigation. Final layout/focus/map-context measurements passed; no operational write. Final translated-mode copy passed root's additional desktop/320 replay, including the Oromo detail view. | `.local/launch-pilot-confidence-20261206/tracking-detail/admin-tracking-browser-qualified.log` and corresponding qualified result directory |
| Native compact tasks | Four distinct local Expo/native-component jobs qualified across the final receipts: Privacy unblock passed in `actual-final.log`; vehicle edit/saved readback, lost-response document recovery and public profile/tasks passed in the3-case `actual-settled.log`. A final settled-feed/marker profile replay passed 1/1 in `profile-ready.log`, superseding its initially still-loading overview image. Exact owned vehicle teardown is confirmed, including independent cleanup of the earlier timed-out harness fixture. These are Expo browser executions, not a newly installed Android binary; this is not one claimed4/4 original batch. | `.local/launch-pilot-confidence-20261206/compact-tasks/mobile/actual-final.log`, `actual-settled.log`, `profile-ready.log`, exact cleanup readbacks |
| Focused regressions | Admin Account/shared presentation/map65/65; owner/admin lane53/53; native compact source114/114 plus3/3 history/Privacy checks; child-unmount12/12. Native source type/lint receipts are clean at that checkpoint. Counts overlap shared tests and must not be added as unique journeys. | Lane focused logs under the two local directories above |
| Complete web/Expo owner and staff parity | **1/1 passed**,3.3min: actual connection, vehicle grant, provider sharing, owner capacity/filter/saved-lane/Tracking paths on phone web and Expo, staff read and forbidden-change denial. All nine exact fixture categories read back absent. Two earlier failed attempts are not acceptance: one local dev restart, then an old exact-cargo assertion on the shortened overview; the final test checks full cargo inside Details and retains the overview context. No runtime repair was needed for the latter. | `.local/launch-pilot-confidence-20261206/tracking-detail/mobile/paired-final-reconciled.log`, `paired-final-reconciled-results/`, `paired-final-cleanup-readback.json` |
| Public selector reconciliation |96cases in six affected E2E files collect successfully after opening Docs/About tasks and closing before underlying map/contact work. Original API/privacy/rating/save assertions retained. **Collection is not execution.** | `.local/task-layout-audit-20261206/api/public-selectors-collection.log` |
| Root final web replay | **12/12 passed**,2.3min: desktop/320 document lost-ACK/file/history/readback, Amharic/Oromo/Somali document states, workspace conflict, real Team invitation/revocation and nested personal Cancel, public profile rails/media/CSP. All six synthetic cleanup receipts confirm workspace/member/invitation/document/Auth records absent. Root inspected desktop Team/profile and320 Team/Oromo Documents. This does not replace the remaining installed-Android gate. | `.local/task-layout-audit-20261206/root/web-final.log`, `web-final-results/` |

The same populated Sheger provider profile was measured before and after: its
vehicle workspace starts at547px instead of1080px on320px phone and466px
instead of738px on desktop. These are observed example states, not size
promises. Root inspected the final desktop and phone Team dialogs, populated
provider profile, Oromo business-document header, Oromo Operations detail and
settled Amharic/Somali provider results. Full-page screenshots may place sticky
chrome at the current scroll offset; they do not represent one phone viewport.

Additional receipts: `root/profile-after-tests.log` (**2/2**), `root/web-extra.log`
(**4/4**) and `root/locales-settled.log` (**2/2**), under the task-layout local
directory. The last replay explicitly waits for scoped fleet results, markers
and loaded tiles before capture.

The native private-document replay also passed 1/1 after opening the actual saved private image, closing its nested viewer, returning to history and Account, and checking exact cleanup. Its receipt is `compact-tasks/mobile/private-file-final.log` under the pilot-confidence directory.

Earlier provider/owner delivery and proof/completion browser evidence remains separately recorded in the Tracking closeout. It covers real local saved outcomes and synthetic camera input; it does not establish installed-device camera, background location or push delivery for the current Android release.

## Example data and release gates

The completed local managed-example refresh before this broader layout pass used two passes of one generation and read back 143 latest/fresh reports, one future route each, 141 example locations and two preserved real-phone observations. Exact before/after signatures covering those observations were identical; the two managed business workspaces retained their three current owner-bound documents. Receipt: `.local/launch-pilot-confidence-20261206/api-example-refresh/RESULT.md`.

Root completed the final two-pass refresh with generation **`local-20261207T045402715Z`**:143 latest/fresh reports, one future planned route each, 141 EXAMPLE locations and two real-phone observations whose before/after signatures remain identical. This supersedes the earlier generation for the final layout cohort. The six-case serial closeout and two strengthened settled-map locale replays passed; see the exact receipts above.

| Gate | State |
| --- | --- |
| Final web web replay and visual read | Completed 12/12 with exact synthetic cleanup and the inspected states above. The additional six-case profile/admin/locale closeout passed; two strengthened locale replays also passed after waiting for actual fleet results, markers and tiles. |
| Final integrated web/native tests, type/lint/locale checks and source fingerprint | Source freeze is recorded at 2727 executable/test inputs, SHA-256 `e1d09527f17c9a81ccae282c7149d2d46b0204922c0769fa3e1c3b52f29c3752`. Native qualification passed 694/694 tests with zero skips, TypeScript, full Expo lint and 1079/1079 strict translations. Web `npm run quality` completed successfully: 2126/2126 tests with zero skips, spec/source/workflow checks and TypeScript all pass. The first full run found four stale harness dependencies in two root test files; the real imports and task boundaries were reconciled, preserving the denial/privacy assertions, and all 17 focused checks passed. Application and mobile inputs were unchanged by this test-only repair. Final receipts: `root/quality-reconciled.log`, `root/recovery-profile-harness.log` and native `{full-native-final,typecheck-final,lint-final,locales-final}.log`. The source fingerprint was checked unchanged after the full gates. No Supabase/schema inputs changed from the previously qualified business-verification baseline. A shared BusinessDocuments type annotation found by the Account replay was transferred to root and corrected. |
| Current signed Android installed through Google Play | Held. Expo browser evidence does not replace installed OS permission/Back/camera, background phone location, push, App Links or Play Integrity checks. Group the required emulator session when the exact release is ready. |
| Play listing screenshots | At the held mobile release gate, compare published images with these changed Tracking, profile, Account and document views. Replace affected screenshots from the qualified release before uploading; do not publish obsolete screens with the next build. |
| Production backup, migration/data review and coordinated web/mobile version alignment | Held for the release workflow. No hosted database/write, remote CI, merge, deploy, signed build or Play upload was performed by this layout review. Existing live health does not prove these local changes are deployed. |
| Final example refresh and cleanup readback | Completed two passes at `local-20261207T045402715Z`; 143 current/fresh with one future route each, 141 EXAMPLE+2 unchanged real-phone observations. Final web synthetic cleanup receipts are zero. |

## Engineering follow-through

Use the existing [workflow verification guide](WORKFLOW_VERIFICATION.md) for subsequent changes: reconcile the owner's latest decisions, follow the real route/component/capability, validate realistic data, exercise the changed user job through its saved or denied result, inspect actual desktop/mobile states and check sibling implementations before building. The goal is fewer unrelated choices per screen while preserving the operational system already built.

All authorized implementation and local qualification in this layout cohort is complete. The task-owned Chrome and Metro sessions are closed; the local web server remains available.

The local improvements make the platform easier to navigate. They are not a reason to skip the held release or installed-Android gates, nor a promise of failure-free operation at an unmeasured scale.
