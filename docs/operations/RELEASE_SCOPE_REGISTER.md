# Release scope and decisions

Keep this record current for the active release. Use the available conversation, owner decisions, specs, and release receipts to reconstruct intent. Never treat an older prompt or an interrupted implementation as the final decision. Use plain language and link to the exact work or evidence. Keep credentials, tester identities, private data, and session details in protected operator records.

## Before the first release build

1. Record new requests and material changes of direction as the owner makes them. Retain the earlier decision when it explains why an item was withdrawn or replaced. Link existing specs and PRs instead of copying a transcript.
2. At the start of release work and after a handoff or context compaction, reread the available owner prompts in order. Compare the latest decision for each affected workflow with this record, related branches, and unfinished receipts. Record any missing work, superseded instructions, or limits in the available history. Resume incomplete work from its last verified state.
3. Before starting a web production build, an Android test or production release bundle, or the full release CI run, check current remote refs, local branches and active worktrees for related work. Compare the final decisions with the exact planned commit, migrations, fixture scope, and web and Android build inputs. Include confirmed missing work in the candidate. When intent or release scope is unclear, ask a focused question and finish the independent checks before building.
4. Verify the affected role journeys and existing-record and permission-denied cases with focused checks. Exercise native-only behavior with a focused installed Android session during qualification.
   Reconcile existing browser assertions with changed labels, controls, and navigation. Run the affected specs on desktop and phone before a release build or the full release CI run.
   Keep a source-bound review receipt with the prompt reconciliation, actual visual checks, and remaining gaps. Reopen the check if a later request changes the candidate before a build or full CI run.
   Before full release CI, run the fixture import and the CI rollback SQL suites on a clean database when migrations or managed data changed. Refresh the dependency audits against the current registry and check the mobile audit with the exact Android export source map.
5. Before asking for approval, state what the release includes and what remains on a branch, partially delivered, deferred, withdrawn, or unverified. Bind approval to the exact candidate and scope. Distinguish local implementation, web publication, Android submission, and tester availability.
6. After publication, verify the actual web deploy, hosted data and tester track against the same record. Keep an open row until its agreed completion condition is met. Play review, enrollment, and installation have separate evidence. See the [web release procedure](NETLIFY_RELEASE_VERIFICATION.md) and [Play release procedure](GOOGLE_PLAY_SETUP.md).

## Current release baseline

- Web and main are `82a4a03`. The [main CI](https://github.com/falmata-tech/loadgistic/actions/runs/47399942801) passed all 16 jobs. The published web ID is `6b1310b21d3c3f42996a7fcd`. The hosted ledger is at 312. This release applied migrations 311 and 312 and refreshed the reviewed example scope.
- Android 1.3.1 (14) was produced locally from `741d02a`. Three web-only test files differ from `82a4a03`. The submitted signed bundle hash is `a42ddbf373652abddb45d997e375a87c74a1ebb5fa9c52c04fb8c0e745ba0f7d`. The December 4 Play Console check showed build 14 in review and build 12 active in Closed Alpha for Ethiopia and the United States. Confirm current availability before directing testers to install it.
- The marketing handoff and old script removal are separate from the released runtime. [PR #52](https://github.com/falmata-tech/loadgistic/pull/52)

## Next combined batch

The owner requested one batch and a hands-on visual review of the affected workflows. Reconcile the final decisions, fix issues found in web and Android, and verify the API and database outcomes before packaging. Bind hosted and Play approval to the exact candidate after these checks.

The next local Android candidate is 1.3.2 (15). The earlier code 14 bundle is
already in Closed Alpha review. Keep the existing Closed enrollment in place
and confirm the bundle inventory again before upload.

The December 4 production roster readback found 152 marked marketplace examples
and three private Play-review identities. All 155 had unique owner-controlled
aliases in the requested pattern. Two additional driver aliases lacked trusted
example markers and were excluded from the testing handoff. The confirmed cohort
contains one private reviewer brokerage and no marked ordinary business owner
or platform staff login. The alias list and exact relationship snapshot are in
the protected local production roster. The app work resumed after the roster
handoff.

Local schema 327 contains migrations 313–327. The December 4 refresh recorded
143 managed vehicle reports and verified the populated brokerage and enterprise
scenarios. Directory, example visibility, saved-lane and Tracking continuity
SQL passed against that local schema in rollback-only tests. Hosted refresh
and recovery packets must be rehearsed against the exact approved release data.

The follow-up visual review covers the guest, broker, enterprise, independent
driver, fleet and platform-operator flows. It fixed the current and planned
route terminology, short-desktop navigation overlap, same-day sponsor dates,
and Discover's preferred-area filters and profile return. Tracking Trust cards
now fit on narrow phones and keep the shipment, vehicle and review state easy
to scan. The Featured save now rechecks only the selected providers and vehicles.
All 30 local provider projections matched and the rollback test passed for eight
selections and revoked eligibility. The same directory query fell from 9.4 to
2.2 seconds with identical ordered records. The phone browser saved and published
an isolated Featured programme in roughly two seconds per request, then scheduled
and disabled its sponsor. The full Admin and Staff permission scenario passed
in the same browser. These are local timings.

The Dispatch review reproduced a mobile capacity save whose response arrived
after the client had stopped waiting. The editor now keeps the draft and reads
the current authorized report before offering another save. If the revision
changed, it shows the latest report for review and prevents a stale overwrite.
The mobile capacity and fleet workspaces now display the same canonical vehicle
number as web. Current-capacity journey times open on demand. Dated planned
routes show their departure, arrival and estimated space. Undated plans remain
available for corridor matching and are excluded when a date is required.

The Android development client rendered the guest Discover and Dispatch maps.
After an emulator System UI stall, the local driver signed in by email code,
opened the current-capacity editor, checked two dated planned routes, and opened
a completed shipment from Tracking. The route-only map keeps its itinerary
caption and shows the location disclaimer only when a location is displayed.
Expo web and desktop and phone Chromium checks provide separate evidence.
Signed Android App Links, background location and push delivery still need
candidate verification before the Play release.

| Decision | State and acceptance evidence to carry forward |
| --- | --- |
| Negotiated Tracking continuity | Integrated into the local combined batch from [the original feature branch](https://github.com/falmata-tech/loadgistic/tree/feat/tracking-continuity). Migrations 305–309 were skipped in the live release. The rebased change uses 318–322, passed rollback rehearsals against schema 312 and was then applied to the local development stack. Keep the scheduler/proposal flag off until reviewed. Active tracker assignment protections and scoped location behavior take effect with the schema. Qualify per-agreement consent, missed reporting, multiple shipments, staff review and recovery on the exact candidate. |
| Specific response to suspected freight fraud | [Tracking continuity's spec](../../specs/features/FEAT-TRK-001.md) records authority referral and voluntary sightings as an open workflow with case-based authorization, limited disclosure and a private review trail. Lost connectivity alone does not establish fraud. |
| Web links into Android | Candidate source covers business and provider Tracking lists and details, business Account, support and fleet detail. Focused manifest, email-code return, workspace, role and Back tests passed. Verify cold and warm links in the installed signed candidate and preserve web-only operator destinations. |
| Routine example refresh and preferred coverage | All 145 reviewed vehicles passed the release-time refresh readback. One inactive example and both private reviewers kept their intended status. Production received 74 fleet vehicle corridors. Four reviewed fleet vehicles were outside that packet. Reuse the authored corridors for `LG-VEH-F0102` and `LG-VEH-F0108`. Preserve and verify the existing Addis Ababa preferred area for `LG-VEH-6F3C48777D`. Review the existing Lekwuanda–Addis Ababa trip as the proposed preferred corridor for `LG-VEH-4841B152BB`. Local schema 323 shows the two authored corridors and existing area in Discover. Any hosted coverage follow-up requires its own exact before-images and review. See the [preferred coverage readback](EXAMPLE_NETWORK_REFRESH.md#four-vehicle-preferred-coverage-follow-up). |
| Nested navigation and compact details | Contextual returns and several redesigned panels shipped. Review the remaining high-value nested workflows in the consolidated batch with populated records, an obvious return path, and state restoration. Track concrete missing screens and role variants in the release evidence. |
| Production role and installed Play verification | Public live web and local signed-in role checks passed. Verify a populated, authorized synthetic network on hosted web and the correct Android version on the closed track once available. Keep native link handling, applicable notification delivery, and emulator or physical hardware evidence distinct. |
| Discover Transporters | Replaces the previous tab label. Grow the selected operator marker, provide a clear close action, and reveal smaller owned-vehicle markers. Use one connection action and a short explanation when a visitor tries private dispatch signals. Show preferred coverage without exposing current location or trips. |
| Discover inclusion and public Dispatch separation | Eligible operating transporters get one canonical listing without turning on public capacity or publishing a full profile. Keep account restrictions, private reviewer scope, chosen contact disclosure and ordinary listing safeguards. The signed-out Dispatch preview accepts only verified example capacity. Ordinary capacity and live shipment signals use private grants and signed-in workspaces. |
| Dispatch Vehicles | Replaces the previous dispatch tab label. Compare current, upcoming, and preferred coverage independently. Test direction, reverse matching, intermediate stops, radius coverage and a selected subset of connected providers. Remove Full from the dispatch filter picker while preserving existing saved values and vehicle states. |
| First-use examples | Offer a separate public-data example preview to signed-in businesses and transport providers. Keep new real networks empty and preserve normal invitations and grants. Verify that opening a preview creates no relationship, shipment, or private request. Use existing connected local example roles for rehearsal. |
| Owner-managed example cohort and visibility | Added after the discovery and dispatch work. Inventory the exact marked production and local accounts and their provider, vehicle, business, staff and private reviewer roles. Reconcile ownership and authored data before changing credentials or publication. Give owner-operated identities distinct aliases under the approved mailbox and require normal proof of mailbox access. Keep privileged review and automated fixture identities bounded to their purpose. Make trusted example provenance available to the app and fixtures. Test the user preference to hide examples across discovery, dispatch, partner lists and other relevant surfaces, including existing example relationships. Preserve real records, grants and historical Tracking. Keep audit and delivery receipts separate from user-visible example data. |
| Featured and entry navigation | Restore the desktop sponsor section and test active, missing, and disabled schedules with permitted Admin and Staff. Show Install to desktop on desktop and the official Play closed-test badge where there is room. Use the transporter wording for drivers joining through web sign-in. |
| Android Internal and Closed tracks | Qualify one locally signed bundle, verify both allowlists against the approved 12-person roster, distribute Internal privately and reuse the approved artifact for Closed Alpha in Ethiopia and the United States. Preserve continuous Closed enrollment. Compare every Play screenshot with the candidate and verify both tester-facing listings. Visitor web badge uses Closed opt-in. The Install page also links to the canonical listing for enrolled testers. A signed-out check returned 404 for both variants of the listing URL. See [the Play release procedure](GOOGLE_PLAY_SETUP.md#internal-and-closed-release-workflow). |

## Decisions excluded from the next batch

- Recurring capacity and marketplace simulation retirement is deferred. The later change will preserve GPS and phone location simulation and curated seeds.
- The example-only marketing staff role is deferred. The marketing agent can use the existing isolated local fixtures and scoped operator procedures.
- The interactive mockup was withdrawn. The actual app received the scoped changes to discovery, private dispatch, and responsive panels.
- Broker capacity reservation requests were superseded by transporter-maintained estimates. Keep current space, dated future reservations, preferred corridors, and agreed Tracking separate.
- The duplicate broker Network nav item was superseded by Manage partners within Dispatch Vehicles. Provider Network remains its own workflow.
- The existing place catalog was kept after the GeoNames comparison. New accepted location reports can resolve a nearby name from the already shared point. Historical generic labels can remain until a newer accepted report.
