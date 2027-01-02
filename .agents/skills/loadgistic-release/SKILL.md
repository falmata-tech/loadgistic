---
name: loadgistic-release
description: Prepare or resume an authorized Loadgistic web deployment, Android build/signing or Play testing release. Use for release readiness, artifact reuse and interrupted rollout. Excludes ordinary edits, other apps and permission to publish by itself.
---

# Loadgistic release

Confirm this skill's repository root and `git status --short`. Read only the
active release checkpoint in `docs/PROGRESS.md` first, then the applicable section
of `docs/PRODUCTION_AUTHORITY.md`. Existing source, target, artifact and approval
records remain authoritative; this skill grants no additional permission.

Before any release build or reuse of a signed artifact, apply the pre-build
check in `docs/operations/RELEASE_SCOPE_REGISTER.md`. Reconcile the latest owner
decisions with the candidate and other branches, and resolve scope questions
before committing time to packaging or release CI.

Resume the first incomplete dependency. Distinguish local implementation, focused
tests, agent-led visual/workflow review, terminal same-source CI, signing and
actual publication. Follow the October 22 visual-review rule in `AGENTS.md`;
do not turn its self-review into permission for a hosted write or deployment.
For a candidate that changes Expo, run its own `typecheck`, `lint`, tests, strict
translation audit and Android export before the first CI push; root `quality`
does not cover the native job. Use explicit synthetic fixture inputs matching
fresh CI when testing demo-world database scenarios.
Before the first full release CI, run the production web build locally with
the existing metadata-restoring wrapper and a separate ignored output folder.
Use an unused, ignored `.next-launch-<task>` directory beside the root
`package.json` for `NEXT_DIST_DIR`. Confirm with `git check-ignore` first.
Next reads the parent manifest to generate the standalone module format.
A nested build under `.local` can compile cleanly and fail at server startup.
Keep logs and screenshots in the task's `.local` directory. Check the
generated standalone server entry directly with a loopback-only health
request, matching static assets and local test configuration. Keep all
generated output out of the owned source manifest.
Development rendering and TypeScript do not exercise Webpack CSS compilation
or production page generation. The early source check also compiles every CSS
Module with the installed Next pipeline; keep its invalid-selector regression.
Do not restart completed preparation or infer green status from partial jobs.
Use BASE-DEP-001 for required gates. Use the test-repair procedure only when an
actual failing/stale test requires it, not as a fresh whole-repository audit.

For offline Android packaging, materialize the actual external artifacts for
production/shared compile and runtime configurations, including dependencies
created lazily by release tasks. Qualify the actual bundle task graph with a dry
run. A successful dependency-name report alone does not prove that release AARs,
JARs or build-tool artifacts are available. Preserve failed attempts and use an
explicit bounded recovery after the missing dependency closure is qualified.

Before asking the owner to copy public signing metadata, inspect the existing
read-only signing setup and prior owned signed artifacts. Distinguish the current
held upload certificate from direct Play Console observation; do not retrieve
private key material when the public certificate suffices.

Keep artifact creation source and current tested source separate. Reuse exact
approved Android bytes and frozen web packages only after reviewed executable-
input equivalence and current required gates. Do not relabel receipts, rebuild
only because tests/docs changed, or export/use a signing key without its actual
scoped authorization. If build inputs changed, prove their effect before reuse.

Include the complete example refresh, frozen release identity, marked vehicle inventory, ordinary-account exclusion and post-publication readback in each deployment.

For local Android packaging, measure available RAM and CPU before choosing a
resource profile. Gradle worker limits and CMake/Ninja compiler pools are separate:
a one-worker Gradle build need not serialize every C++ compilation. On a qualified
host with spare resources, use a bounded compiler pool and inspect the complete
native-module task graph before starting. Preserve completed objects when changing
resource limits; do not change compiler flags, CMake model inputs, source or locks
as a speed shortcut. A partially populated offline Maven cache is not a qualified
artifact closure. Resolve actual release artifacts, including lazy tasks, first.

Finish stable checks and immutable packaging before refreshing short-lived
backup/security prerequisites. Never alter freshness timestamps or suppress
findings. For database/configuration operations, read the exact approved SQL,
target, backup/restore and rollback plan; stop on drift or ambiguous writes.
Follow the existing bounded operator rather than inventing a new release script
or using a broader credential. Keep credentials and private reports protected.

Load provider detail only for the selected operation:

- Web: `docs/operations/NETLIFY_RELEASE_VERIFICATION.md` and the current immutable
  package/readiness evidence. Verify the live deployment, health and authorized
  user/private-file flows after promotion.
- Android/Play: `docs/operations/GOOGLE_PLAY_SETUP.md`, the exact candidate's
  signing review and the current required installed-device checks. Verify track,
  version, review state and tester link. Reconcile the 12-person allowlists and
  protect uninterrupted Closed enrollment. Review every depicted screen before
  building, capture replacements from the installed candidate, and verify the
  shared Play listing on both tracks. Keep the Internal opt-in link private.
- Repeated release waste: the matching entry in `docs/AGENT_LESSONS.md`; improve
  the measured cause without adding unrelated features or redundant approvals.

After an authorized write, verify its actual destination/readback before the
next dependent write. Preserve failure evidence and stop ambiguous retries.
Report what is live, what testers can install, and any remaining action plainly.
