# Release scope and decisions

Keep this record current for the active release. Use the available conversation, owner decisions, specs, and release receipts to reconstruct intent. Never treat an older prompt or an interrupted implementation as the final decision. Use plain language and link to the exact work or evidence. Keep credentials, tester identities, private data, and session details in protected operator records.

## Before the first release build

1. Record new requests and material changes of direction as the owner makes them. Retain the earlier decision when it explains why an item was withdrawn or replaced. Link existing specs and PRs instead of copying a transcript.
2. After a handoff or context compaction, reconcile the available trail against this record, remote branches, and unfinished receipts. Keep any uncertainty explicit. Resume incomplete work from its last verified state.
3. Before starting a web production build, an Android test or production release bundle, or the full release CI run, check current remote refs, local branches and active worktrees for related work. Compare the final decisions with the exact planned commit, migrations, fixture scope, and web and Android build inputs. Include confirmed missing work in the candidate. When intent or release scope is unclear, ask a focused question and finish the independent checks before building.
4. Verify the affected role journeys and existing-record and permission-denied cases with focused checks. Exercise native-only behavior with a focused installed Android session during qualification.
5. Before asking for approval, state what the release includes and what remains on a branch, partially delivered, deferred, withdrawn, or unverified. Bind approval to the exact candidate and scope. Distinguish local implementation, web publication, Android submission, and tester availability.
6. After publication, verify the actual web deploy, hosted data and tester track against the same record. Keep an open row until its agreed completion condition is met. Play review, enrollment, and installation have separate evidence. See the [web release procedure](NETLIFY_RELEASE_VERIFICATION.md) and [Play release procedure](GOOGLE_PLAY_SETUP.md).

## Current release baseline

- Web and main are `82a4a03`. The [main CI](https://github.com/falmata-tech/loadgistic/actions/runs/47399942801) passed all 16 jobs. The published web ID is `6b1310b21d3c3f42996a7fcd`. The hosted ledger is at 312. This release applied migrations 311 and 312 and refreshed the reviewed example scope.
- Android 1.3.1 (14) was produced locally from `741d02a`. Three web-only test files differ from `82a4a03`. The submitted signed bundle hash is `a42ddbf373652abddb45d997e375a87c74a1ebb5fa9c52c04fb8c0e745ba0f7d`. The December 4 Play Console check showed build 14 in review and build 12 active in Closed Alpha for Ethiopia and the United States. Confirm current availability before directing testers to install it.
- The marketing handoff and old script removal are separate from the released runtime. [PR #52](https://github.com/falmata-tech/loadgistic/pull/52)

## Next combined batch

The owner requested one batch for the remaining decisions and will supply the consolidated instructions before the new build. Prepare source and local evidence under that scope. Start release builds only after the scope is complete and the owner directs work to resume.

| Decision | State and acceptance evidence to carry forward |
| --- | --- |
| Negotiated Tracking continuity | On [the separate feature branch](https://github.com/falmata-tech/loadgistic/tree/feat/tracking-continuity). Integrate with current main and rehearse across the current hosted ledger. Migrations 305–309 were intentionally skipped in the published release. Confirm per-agreement consent and duration, review on missed valid GPS reporting, device guard, several shipments on one vehicle, staff review and recovery. Preserve status-only Tracking and active handover access. |
| Specific response to suspected freight fraud | The authority referral and voluntary sightings idea is specified on the continuity branch only. Carry it as an open workflow, with case-based authorization, limited disclosure, and a private review trail. Lost connectivity alone does not establish fraud. |
| Web links into Android | Partial. The signed manifest claims the public/profile/guest links and selected workspace entries. It lacks business Tracking and several authenticated detail URLs. Compare real customer links in navigation, invitations, and alerts with the Android manifest and router. Verify cold and warm entry, sign-in return, correct destination, Back, wrong workspace and revoked access. Preserve web-only operator destinations. |
| Routine example refresh and preferred routes | All 145 reviewed vehicles passed the release-time refresh readback. One inactive example and both private reviewers kept their intended status. Production has 74 added fleet vehicle corridors. Four listed example fleet vehicles lack authored corridors and use a base-city fallback. Author and review coherent routes for that exact subset before publishing updates. Track compiler compatibility with the current ledger in the checked-in tests. |
| Nested navigation and compact details | Contextual returns and several redesigned panels shipped. Review the remaining high-value nested workflows in the consolidated batch with populated records, an obvious return path, and state restoration. Track concrete missing screens and role variants in the release evidence. |
| Production role and installed Play verification | Public live web and local signed-in role checks passed. Verify a populated, authorized synthetic network on hosted web and the correct Android version on the closed track once available. Keep native link handling, applicable notification delivery, and emulator or physical hardware evidence distinct. |

## Decisions excluded from the next batch

- Recurring capacity and marketplace simulation retirement is deferred. The later change will preserve GPS and phone location simulation and curated seeds.
- The example-only marketing staff role is deferred. The marketing agent can use the existing isolated local fixtures and scoped operator procedures.
- The interactive mockup was withdrawn. The actual app received the scoped changes to discovery, private dispatch, and responsive panels.
- Broker capacity reservation requests were superseded by transporter-maintained estimates. Keep current space, dated future reservations, preferred corridors, and agreed Tracking separate.
- The duplicate broker Network nav item was superseded by Manage partners within Your Dispatch Network. Provider Network remains its own workflow.
- The existing place catalog was kept after the GeoNames comparison. New accepted location reports can resolve a nearby name from the already shared point. Historical generic labels can remain until a newer accepted report.
