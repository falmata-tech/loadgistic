# Business verification policy — December 6, 2026

This is local qualification of the latest owner decision, separate from the
held combined release. No hosted data, remote CI, commit, push, merge, signed
Android build or Play publication is authorized by this change.

## Agreed behavior

- Brokerage and enterprise SHIPPER networks need current approved business-owner
  National ID, business licence and business location proof. Each must match the
  current workspace and evidence context. Pending, rejected, more-information,
  expired and stale evidence does not activate the network.
- The ID belongs to the existing canonical active workspace OWNER. Owner transfer
  or name changes make the previous ID context stale. A teammate cannot upload
  or inherit a former owner's private ID. A missing private first name is fixed
  in the existing Account details task; no second personal @username is added.
- Transporter identity, business licence and location evidence is encouraged and
  optional. The owner explicitly retained the separate authority safeguard for
  additional Live vehicles. An unreviewed first vehicle remains possible under
  the existing publication rules.
- Signup, public browsing, existing agreed Tracking, Support, relationship
  history and authorized decline/disconnect/grant revocation retain their own
  permissions. Missing evidence is not a global account suspension.

## Implementation and examples

Migration [344](../../supabase/migrations/344_business_network_verification.sql)
replaces only the existing private activation predicate. It retains its owner,
ACL, STABLE/SECURITY DEFINER settings and exact search path. It rewrites no
customer evidence, grants or historical records. Local SQL is installed through
344; the development migration ledger remains at 333 and is not repaired to
misrepresent the manual qualification.

Web and native share the three-document status calculation and use the ordinary
private submission/review APIs. The compact checklist identifies each missing,
pending, approved or corrective state. Check review status refreshes permission
before entering Dispatch. The owner-name correction stays within existing
private Account details and returns to the document task. Native Documents
links validate their workspace/view intent; its name correction uses the
existing native Account details route. The fixed web personal-edit query is an
internal web task, not a newly published external app-link contract. Unknown
edit/hash combinations keep their existing native rejection.

The exact two managed local business workspaces receive fictional private JPEG
assets through the normal submit/review commands. Uploaded bytes are downloaded
and SHA-checked; existing customer businesses are not bulk approved. All 143
managed example vehicles have current reports, locations and one future plan.
141 synthetic positions and both original real-phone observations retain their
source labels; the two real-phone signatures match before and after. Both
managed business feeds remain populated and enforce their separate grants.

The private Play-review preparation compiler now requires an explicit Trust
reviewer and three exact inspected managed Storage object bindings. Its normal
owner-bound submissions/reviews prepare only the private review enterprise;
the deliberately unverified review broker, two-vehicle boundary, prior workspace
selection and no-outbound-write controls remain. The compiler runs offline;
source preparation does not create hosted objects or approve a release.

## Qualification

The tracked [SQL policy regression](../../tests/sql/business-network-verification-required.sql)
checks both account kinds, incomplete/nonapproved/expired/stale evidence,
actual owner transfer, private ID isolation, existing Tracking/Support continuity
and the unchanged first/additional-Live-vehicle rules. It failed against the
old activation predicate and passed after the local migration.

The tracked [web owner journey](../../tests/e2e/business-verification-policy.spec.ts)
passed BROKER/SHIPPER at 1440 and 320 px. Each saved a missing private first name,
uploaded actual PNG bytes for all three categories, reviewed the exact pending
request through the normal reviewer command and read back the outcome. One or
two approvals still returned403; only the third current approval returned200.
Phone Oromo layouts, business identity, Close targets and horizontal fit were
opened and inspected. Exact temporary files/accounts/workspaces were removed.

Actual Expo business journeys passed both account kinds at 320 px, including the
private-name return, real uploads, staged denial and session-authority refresh.
The two affected recovery/normal save tasks also passed, including document
category isolation, an uncertain committed response, Support and Back/reload.
The new linked-document return required two repairs: removing the consumed
view intent, and treating Expo's omitted optional parameters as absent while
retaining strict rejection of malformed, array and unknown inputs. Full native
checks passed 686 tests with zero skips, TypeScript, lint and 1,080 translations.

All 42 selected database rollback suites passed. The three legacy fixture
corrections retain their original authorization/profile assertions and reflect
one future route. The private Play suite uses its already-established local
superuser test connection solely to create an exact historical synthetic row;
ordinary domain commands keep explicit actors, all data rolls back, and no
product grant or trigger is weakened. Its143 vehicle/history/plan signatures
and both phone signatures remain unchanged. Compiler 2/2 and document API 12/12
checks passed. The final full web/shared quality gate passed 2,067 tests with
zero failures/skips and TypeScript, source/spec/workflow checks. Its first run
exposed two admin test-loader omissions and a missing Somali document-title
translation; the loader now uses the real shared label helper and the catalogue
is complete. Both focused files passed 37 tests before the complete green rerun.
Native translation parity was rechecked after that catalogue-only change.

A final actual public/current/planned and populated broker map journey passed
at desktop/320 px. It retained private grant scope, route IDs and one future
journey. Source identity covers 2,707 executable/test inputs, SHA256
`cb47eaef9516ceb8a6d8b6c6caa46feb61e26a0c32a229b7874d91b9d8e5ec88`.
The two exact managed business workspaces have all three current badges and
populated authorized feeds. All 143 vehicle reports and both protected phone
signatures were independently read back after the SQL and UI journeys.

Private receipts: `.local/business-verification-policy-20261206/` with separate
web, mobile, API and root records. Earlier harness failures remain preserved;
cleanup uses exact fixture IDs and private tables keep their existing grants.

## Limits and release follow-up

Browser-rendered Expo is not installed Android proof. The held exact Android
build must still exercise the affected document picker, Account return, Back
and session refresh before publishing. New translations have layout and parity
checks, but no human linguistic sign-off. A future release must rehearse the
full migration/fixture chain on a clean database, inspect exact hosted managed
account/evidence bindings and finish the existing release/backup/readback gates.
No real customer is automatically approved to accommodate the stricter rule.
