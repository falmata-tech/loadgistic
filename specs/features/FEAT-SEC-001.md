---
id: FEAT-SEC-001
title: Production security checks and limited agent authority
related_ids: [BASE-BE-001, BASE-DEP-001, FEAT-IAM-001]
problem: Extension tables can inherit public grants without RLS, and administrator credentials let an agent bypass repository rules.
behavior: Production inspection uses project-scoped read-only credentials; migrations and configuration changes currently require owner execution; automated production changes are disabled. Catalog and advisor checks block unsafe releases.
contracts: [SecurityAdvisorReadPort, PublicRlsGate, OwnerRepairPlan, ProductionAuthorityBoundary]
observability: [security_finding_counts, unsafe_relation_names, approval_evidence, production_change_digest]
rollout: Verify exact targets and approved encrypted backups; repair the provider-owned table through its owner, verify browser-role denial and service geography, then run release gates. Never broaden credentials or undo a security fix as rollback.
---

# Security operations

## Scenario: ordinary same-phone reauthentication preserves the supersession fence

Given a phone's older binding was superseded during a valid same-phone Auth
session renewal and a strictly newer binding for that same installation, actor
and vehicle was later normally released or logged out\
When the assigned, active driver reconnects that phone with its exact existing
secret and a fresh valid Auth session\
Then the older supersession history does not permanently block normal enrollment\
And every old binding, observation and revoked Tracking lease remains unchanged\
And a genuinely replaced phone whose latest own history is SUPERSEDED still
cannot reclaim authority through automatic reporting\
And only an explicit confirmed takeover can reclaim that superseded phone;
wrong secrets, sessions and assignments remain denied\
And equal creation-time history ties fail closed without a UUID tie-break\
And installation, actor and vehicle must all match when comparing newer history.

Migration345 changes only this registration predicate. It pins the exact old/new
function bodies and preserves function identity, owner, ACL, signature, security
mode and search path. Its scoped inverse rejects unreviewed function drift and
never rewrites phone history, coordinates, secrets or sessions. Hosted execution
still requires the owner's exact release, backup and recovery review.

Tests: `tests/sql/phone-location-renewal-recovery.sql` and
`tests/phone-location-renewal-recovery.test.mjs`.


## Scenario: a single expiring owner CI exception preserves release safeguards

Given the owner explicitly accepts remaining browser and aggregate CI for the
December 8 release `owner-ci-exception-20261208-ae1b2f`\
When normal sixteen-job main-CI qualification is unavailable before the exact
11:33 AM UTC expiry on December 8, 2026\
Then a direct release tag, COMMIT_REF and production must identify the same
release commit, differing from qualified AE only in six closed exception paths\
And main must remain at exact baseline 4d68dcdee5e677220c9eda1f996b682af8d0595c
or normally merge this release with no file differences from its tree\
And main is snapshotted and rechecked unchanged, with critical CI vetoes evaluated
against that actual main SHA; output identifies mainPendingMerge honestly\
And actual AE validate, native and container jobs and Operations must have
completed successfully; aggregate pending, cancelled or failed is not green\
And a known critical failure in current main CI vetoes the exception\
And expiry, unknown paths, changed authority or unavailable evidence fail closed\
And output identifies the owner exception instead of claiming sixteen jobs passed\
And normal CI, mailbox review, secret scanning and function-ZIP inspection remain
unchanged; no protection setting or future release is excepted.

Tests: `tests/netlify-owner-release-exception.test.mjs` and
`tests/netlify-delivery.test.mjs`. The protected owner request is the authority;
the public tag is an execution binding, not a cryptographic owner signature.

## Scenario: a private file cannot outlive its read permission

Given an application server authorizes a private Verification document,
retained receipt, Support attachment or owner profile image\
When Storage returns its bytes\
Then the original actor and exact record are authorized again before delivery\
And a lost permission, reassignment, replaced reference/MIME/name or failed
authorization read suppresses those bytes\
And existing Tracking and cargo evidence delivery retain equivalent rechecks\
And no browser Storage grants or file URLs are introduced by this check.

Controlled in-flight race cases and route/adapter coverage are in
`tests/authorized-private-file.test.mjs`. PostgreSQL remains authoritative for
subject, staff assignment and current workspace permissions.

## Scenario: first-party functions cannot defer search-path warnings to production

Given a migrated local or rehearsed database contains first-party public functions\
When the database security gate runs\
Then every such function has an explicit function-local search path\
And extension-owned functions remain outside this application-owned check\
And an invoker function with browser EXECUTE revoked still fails if its search
path is mutable; private visibility does not waive hardening\
And a transactionally injected missing setting fails before hosted rollout.

Given the current vehicle-authority helper is hardened\
When its configured search path becomes pg_catalog\
Then its signature, SQL body, owner, invoker mode, volatility and execute ACLs
remain unchanged\
And expired/revoked/foreign facts and unapproved sources remain excluded\
And caller-path shadowing cannot change results or execute the shadow function\
And original map/search eligibility, complete result and scale gates still pass.

Given a function-local setting prevents SQL query inlining\
When the existing discovery helpers use an equivalent relational view instead\
Then the view has exactly the original authority columns and row multiplicity,
including current/expiry/revocation and beneficiary checks\
And it uses security_invoker with owner-only relation and column access\
And public, authenticated and service API roles cannot read it directly\
And only the three named discovery helper bodies change their relation reference;
their signatures, owners, ACLs, security modes and search paths stay unchanged\
And other authority commands continue using the hardened helper\
And two-way multiset comparisons and original performance gates remain required.

The bounded discovery helpers are `provider_scope_can_publish`,
`provider_vehicle_authority_state` and `provider_fleet_authority_summary`.
The private profile-row producer additionally evaluates publication eligibility
once per distinct vehicle-owned provider scope, using the existing178 map
pattern; it must not substitute a capacity's declared beneficiary for its vehicle
owner. The service-only cluster producer reuses the existing179 single-driver
lookup pattern for the latest signal. Every matching predicate, route/geometry
calculation, result field, count, ordering and original timing limit is preserved.
Implementation and qualification are in progress (migration181, NR-66). Tests:
`tests/sql/provider-authority-search-path.sql`,
`scripts/verify-database-security-gate.mjs`, and the existing authority/map/search
regressions. Applying181 requires separate exact production SQL review; the
existing approval through180 and two-warning exception do not cover this repair.

## Scenario: a restored backup retains security as well as data

Given a protected database snapshot has passed its source catalog checks\
When it is restored into an isolated recovery database\
Then the restored table RLS, browser grants, function authority and retained data
are compared with the source snapshot before recovery is called verified\
And recreating an extension cannot silently reset its member-table protections\
And a mismatch blocks use of that copy as promotion or recovery evidence\
And the documented exact local owner repair may restore the original PostGIS
protection only in a verified isolated local copy\
And any hosted owner operation requires its separate reviewed recovery authority\
And aggregate object IDs are normalized to actual types/functions across databases,
while ordinary definitions, owner, ACL, configuration and comments remain exact.

NR-44: October14 restored PostGIS omitted RLS although the original local database
was protected. The existing `scripts/check-database-security.sql` must pass after
the separately bounded local restore-owner step. Actual protected rehearsal and
comparison evidence lives under `.local/internal-workflows-20261014/`; no original
or hosted table mutation is authorized by this scenario.

## Scenario: public tables cannot silently omit RLS

Given a migrated database contains public application or extension tables
When the catalog gate runs
Then every public ordinary or partitioned table must have RLS enabled
And the extension-owned spatial_ref_sys table must deny PUBLIC, anon and authenticated direct privileges
And adding an unprotected table fails the gate, including on a clean CI database.

## Scenario: extension ownership is a real boundary

Given spatial_ref_sys belongs to supabase_admin and postgres has no owner membership or grant option
When ordinary migration access cannot enable RLS
Then stop that operation and prepare the exact owner-executed repair
And do not change ownership, role memberships, system catalogs or extension relocation flags to bypass it
And test the owner repair only on isolated local services before requesting the provider-side execution.

## Scenario: the routine agent cannot administer production

Given a routine advisor token is configured
When the monitoring command runs
Then it accepts only the scoped-token format, requests only the exact Loadgistic project and security-advisor GET endpoints, rejects redirects and wrong projects, and prints only finding metadata
And missing credentials, malformed responses or critical findings fail the command
And its code contains no write endpoint, arbitrary SQL or classic-token fallback.

A token prefix is input validation, not proof of its permissions. The owner must
verify the actual project and read-only scopes in Supabase. Classic management
tokens, database-owner passwords and production service keys must be unavailable
to routine agent processes. Keep production runtime keys at the runtime; emergency
backup credentials are exceptional, time-bounded and owner-controlled. An agent
using the owner's GitHub identity cannot provide independent approval.

## Scenario: owner-only production changes

Given the owner selected owner-only production changes on 2026-09-17
When no separate automation identity has been selected
Then the agent prepares and tests changes without applying hosted writes,
credential/configuration changes, protection settings, merges or deployments
And only the owner executes production changes
And the already approved read-only backups and isolated restore remain authorized
And future automated production execution requires a new owner decision.

## Scenario: one-time owner-authorized assistance

Given the owner explicitly authorizes assisted execution of the current reviewed
Loadgistic repair/release while retaining the safe workflow
When the agent performs that task
Then every target, digest, backup/restore, security and CI gate still applies
And no ownership or privilege bypass, broad settings replacement or unrelated
credential/provider change is permitted
And owner-only execution remains the standing default outside this task
And any provider ownership or failed release gate stops the dependent action.

## Scenario: reviewed production change

Given a production database or configuration change is proposed
When the owner reviews it
Then show exact account/project, immutable commit and file hashes, fields or SQL,
expected old/new state, backup/restore evidence, lock/time limits and rollback
And refuse unexpected target/state/digest or a broader replacement operation
And secret/provider, password, signing-key, billing, deletion or network changes
require their own explicit owner authorization
And broad configuration sync is prohibited, including recovery attempts.

## Scenario: monitoring and deployment controls

Given CI or a scheduled security check reports a failure
When a release is considered
Then promotion remains blocked; do not skip, mute, baseline away or weaken the check
And protect production secrets outside ordinary PR jobs; use a separate human
reviewer and a project-limited automation identity
And record which provider-side controls are actually installed versus pending.

Tests: tests/security-operations.test.mjs, tests/sql/security-boundaries.sql,
scripts/check-database-security.sql, scripts/check-production-security.mjs,
CI catalog gate and daily security-advisor workflow. Hosted ownership repair,
provider permissions and verified denial remain explicit rollout evidence.

## Scenario: browser sessions cannot bypass application commands

Given an anonymous visitor or an active or inactive authenticated identity
When it attempts direct access to a non-extension public application relation
Then table, view, sequence and column privileges deny access before legacy RLS policies
And browser sessions cannot execute the legacy organization/workspace policy helpers
And the public current_user_projection RPC executes as the caller
And its no-argument, caller-bound privileged read lives outside the Data API schemas
And authorized service adapters retain their existing privileges and history.

Given a later migration grants browser relation or column access, or exposes an
public application security-definer function
When the catalog gate runs
Then the release fails even if RLS is enabled on that relation.

Migration 096 changes only application ACLs and postgres defaults for future public
tables/sequences; extension objects and provider-owned defaults are untouched.
Apply before promotion, with the reviewed backup and bounded transaction. On
compatibility failure stop promotion and fix the authorized adapter; do not restore
broad browser grants. Local rollback tests: tests/sql/browser-boundaries.sql and
scripts/verify-database-security-gate.mjs (eight unsafe catalog fixtures plus
explicit column-grant repair and repeatability).
Migration 096 was applied with migrations 077–097 on September 20. Independent
application catalog, guard and service checks passed. Application rollout evidence
and the separately open PostGIS repair are recorded in `docs/PROGRESS.md`.

## Scenario: signed-in account read after migration 235 (BASE-BE-001, BASE-DEP-001, FEAT-IAM-001)

Given an existing web or mobile session, when it calls the same public identity
RPC, then it receives its own existing account fields and active status. A request
without a verified identity receives no account. Anonymous callers cannot execute
either function. The database gate rejects a public definer, anonymous access
and exposure of the private schema through PostgREST. Browser table grants stay
closed. On deployment verify the identity RPC, Data API guard and hosted advisor.
If verification fails, hold publication. The previous web version can use the
same RPC. Restoring the old function requires owner review of the prior warning.

Given a hosted project with leaked-password protection enabled, when someone
chooses or changes a password present in the breach list, then Supabase Auth
rejects it. Verify the saved setting and fresh hosted advisor independently.
Email-code and Google sign-in keep their existing configuration.

## Scenario: Data API requests require an approved database role and operation

Given the service uses server-authorized business adapters and a caller-bound
current_user_projection RPC for session identity
When PostgREST accepts a request
Then a SECURITY INVOKER pre-request function permits service_role requests
And authenticated requests permit only GET, HEAD or POST of the public
current_user_projection RPC, including inactive identities for access revocation
And anonymous requests, other RPCs, direct relations, GraphQL and spoofed server
headers are rejected before business SQL executes
And an unrecognized role, method, path or identity schema fails closed.

Given an existing authenticator pre-request hook or database-specific override
When migration 097 is applied
Then an unrelated hook is preserved and the transaction fails
And the approved hook can be reapplied without adding browser data privileges
And application code, geography data, extension ownership and Auth remain intact.

Given this request guard is enabled as incident containment
When operational verification runs
Then actual HTTP denial and preserved service and own-identity access are verified
And a notification or SQL commit alone is not accepted as activation evidence
And underlying RLS/ACL and advisor gates remain mandatory for application promotion
And no protection of direct SQL, Storage or Realtime is inferred from this hook.

Tests: tests/sql/data-api-guard.sql, scripts/verify-data-api-guard.mjs,
scripts/check-data-api-guard.sql, and account/fleet browser workflows with the
hook active. CI must exercise the HTTP boundary and reject hook configuration
or function-security drift. Rollout: bounded migration 097; reviewed incident
bootstrap may apply this same artifact before the ordinary migration ledger
catches up. Replay is safe. Unexpected existing hooks stop the change. On failure,
stop promotion and inspect; repair forward or use an independently reviewed safe
containment before disabling the hook. Never automatically restore open access.

Given the scheduled HTTP monitor has only the public anonymous API key
When the guard is removed, replaced, unavailable or produces an unrelated denial
Then the monitor fails without reading customer rows or using administrator access
And it checks the fixed project independently of the advisor job
And a missing key fails visibly; the schedule is not claimed installed until its
workflow is on main and its public-key variable is provisioned.

Tests: tests/data-api-monitor.test.mjs; scripts/check-production-api-guard.mjs.

Given Supabase relocates PostGIS into a non-exposed extensions schema\
When the anonymous guard monitor runs\
Then its strict guard-denial probes use existing application relations and the
own-identity RPC, independently of the removed public extension-table route\
And an unrelated denial, missing application relation, open endpoint or outage
still fails; relocation never disables the independent catalog/advisor gates.

Provider relocation requires a fresh recoverable backup, target-schema
compatibility evidence, exact project/schema/version review and independent
postchecks. The agent does not perform provider catalog changes or privilege
escalation. A logical-copy compatibility rehearsal does not prove execution of
the provider's in-place operation.

## Scenario: known security failures must not silently recur

Given a discovered security defect or a related credible regression risk
When its fix is prepared or a migration, extension or remote setting is changed
Then docs/SECURITY_REGRESSION_REGISTER.md records a stable lesson ID, cause,
preventive control, negative test, operational owner and remaining limitation
And the PR identifies the applicable lessons and evidence before completion
And future browser table/sequence grants and default-executable definer functions
are injected in rolled-back fixtures and must fail the catalog gate
And local tests, hosted verification, monitoring installation and independent
provider enforcement are recorded as separate states, never inferred from a file.

Tests: scripts/verify-database-security-gate.mjs; catalog and Data API CI checks.
The register and AGENTS/GUARDRAILS/PR links are reviewed documentation; they are
not a technical sandbox or a promise that a privileged administrator cannot
remove a control. New defects must be recorded with an owner and next action even
when their fix is deferred. Security gates cannot be bypassed to close a lesson.

## Operational exception: owner-authorized release before provider repair

Given the owner explicitly authorized the September 20 one-release exception
When release candidate 6b3d6cd is evaluated before the provider repair completes
Then follow the exact scope and outstanding prerequisites in
`docs/PRODUCTION_AUTHORITY.md`, section One-release owner exception
And the known PostGIS RLS/grant finding remains open and the unchanged checks
continue reporting its failure; record the owner's acceptance separately
And independently verify remaining application catalog checks so the expected
first failure cannot conceal a different defect
And all other CI, backup/recovery, authorization, migration, configuration and
runtime requirements still apply; a new failure stops promotion
And the exception ends after this single successful promotion, without granting
privilege bypass or changing the standing policy for future releases.

This is a scoped operational authorization, not implemented check suppression
or evidence of a completed deployment. Existing negative tests remain unchanged.
