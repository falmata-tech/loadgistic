# Refreshing marketplace examples

Use the same example accounts that visitors and signed-in testers will open. After changing a marketplace field, start with the [local setup](../LOCAL_SETUP.md) and the [example scenarios](../../resources/fixtures/example-network-operations.json). Record the populated and empty cases you checked in the change.

## Local development

Run `npm run db:examples:refresh` on the existing local stack. A fresh
`npm run supabase:local:configure` also runs the refresh. Sign in as a logistics
team member, a fleet manager and a driver through the normal local sign-in flow.
Check a Multi Fleet Operator, a Solo Owner Operator and a Self-Managed Driver in
Discover Transporters. Check current and planned trips in the visitor preview
and compare a granted and an ungranted vehicle in Dispatch workflow. Confirm
that a new customer can start with an empty network. Only published preferred
coverage belongs on a vehicle's directory card. Cargo-space photos belong to
the current route and require the appropriate grant. Loading and unloading
evidence stays with its shipment.

Check a basic listing alongside a published full profile and a marked example.
Every eligible transporter has a basic listing in signed-in Discovery. Signed-out
directories and profiles show managed examples only. The signed-out Dispatch map
shows only eligible examples on the roster in migration 391. Check that a
private reviewer and an example outside that roster stay off the map. Confirm that
**Hide example accounts** removes examples from signed-in browse and partner
screens while leaving existing Tracking reachable.

Every deployment includes an all-vehicle generation. Each active example keeps
its vehicle identity, audience and report history. A new capacity report has its
actual generation time and current space estimate. For authored examples without
an actual location source, the scenario can supply a stationary catalog fallback.
Existing phone, tracker or approved GPS-simulator observations keep their source,
provenance and original timestamp; refreshing capacity is not a new device fix.
The seven nonlocation simulator lanes remain off; an example
refresh does not restart capacity, profile, sharing, team, duty or Tracking
simulation. GPS motion keeps its separate lifecycle. Historical steps and pause
status remain in the original records.
Keep one current route and at most one future planned route. Cargo-space photos
belong only to the current route. Future reserved space is an estimate, not a
loaded shipment or photo proof. A repeated
generation uses the same vehicle, route and report IDs. Off-duty and retired
vehicles retain their duty state. Reporter activity never records a fictitious
sign-in, review, shipment or physical GPS observation.

Confirm every generated report and route through the relevant audience. The four
named scenarios additionally exercise route photos, permissions and Tracking.

## Hosted release preparation

The [hosted compiler](../../scripts/prepare-hosted-example-generation.mjs)
plans the complete refresh of the marked fleet and the two registered private
reviewer vehicles. Keep inspection receipts, before-images, and generated SQL
in the protected release folder. Use the reviewed UTC timestamp and generation
ID for every command in the same release. Refresh the evidence and review if
the planned departures would already have passed at publication.

The current compiler checks every migration from **365 through 397** and requires
**397** as the latest version before rehearsing, applying or restoring a
generation. Run any scoped data recovery before rolling back that schema.
Capture new before-images after migration 388 archives older multi-trip plans.
The route archive belongs to schema recovery and must stay separate from the
example refresh. Identify the dedicated reviewer workspace by its exact ID.
It shares an owner with another reviewer workspace. Use the converted workspace's
two exact vehicle grants and close managed reviewer test activity before capture.
Practice remains separate from the marketplace example cohort.
Prior packets retain their own approved migration and data scope. The historical
[corridor compiler](../../scripts/prepare-hosted-example-corridors.mjs) retains its
**344** execution gate and **327** inspection baseline; it is outside this packet.
Do not rebind or run it as part of the current generation. The full hosted
inventory contains 143 standard examples and two private Play review vehicles.
The local inventory contains 143 examples. Obtain fresh approval for the exact
hosted records and recovery plan. If reviewers or continuously reporting
vehicles must be excluded, stop and prepare a separately reviewed scoped
packet. Do not trim the compiler's inventory or reuse a prior approval.
Capture current phone/GPS custody, retain every actual observation, and verify
that the packet itself writes none of the observation, binding, assignment or
selected-source tables. New real device observations may legitimately arrive
during a release; they must never be replaced with synthetic locations.

Use `node scripts/prepare-hosted-example-generation.mjs` with the arguments
below. For commands that take `BEFORE`, use the capture from the target schema
after migrations and all approved private reviewer, standard business/team and
preferred-coverage setup. These operations change protected dependencies; an
earlier generation capture cannot authorize the later state. Keep the pre-migration
capture with the recovery archive.

| Command | Output |
| --- | --- |
| `inspect REVIEWER_BINDINGS` | Read-only inventory for the marked vehicles, owners, active drivers and latest reports. Save the result as `INSPECTION`. |
| `plan INSPECTION TIMESTAMP RELEASE` | Vehicle bindings, equipment replacements and scheduled options for the full refresh. |
| `capture INSPECTION TIMESTAMP RELEASE [baseline]` | Read-only before-images. Use `baseline` for the pre-migration recovery capture. |
| `rehearse INSPECTION TIMESTAMP RELEASE BEFORE` | Run the generation and its readback checks in a transaction that rolls back. |
| `apply INSPECTION TIMESTAMP RELEASE BEFORE` | Run those checks again and commit the approved generation. |
| `verify INSPECTION TIMESTAMP RELEASE BEFORE` | Read each vehicle and review workspace after commit. |
| `rehearse-restore\|restore INSPECTION TIMESTAMP RELEASE BEFORE` | Check the scoped restore, or apply it if approved. |

For the hosted run, verify the project reference, source SHA, migration manifest, backup and recovery, prior public deployment and exact before-images under [production authority](../PRODUCTION_AUTHORITY.md). Inspect again immediately before execution and stop on an ownership, assignment, report or profile change. A truck which moved from a fleet to its original driver keeps its present owner. A driver editing an approved sample trip removes that revision from the visitor preview. Publishing a private capacity update preserves its audience.

The hosted public examples use operator-owned providers and existing assignments. The local role fixture also creates a fictional brokerage licence, shipment agreements, documents and private photos. Never import that local role fixture into the hosted project. The Play reviewers have separate registered accounts, private vehicles and workspaces. Real broker counts and delivery history come from accepted relationships and approved tracking agreements. Do not manufacture public history to match a local screenshot.

## Readback and recovery

After an approved release, reload the directory and signed-out preview against the public domain. Check a named public provider and a fleet vehicle. Try a fully reserved future trip and a route/date combination that should produce no match. With an authorized private test account, verify the expected trucks and photos, then switch to an unrelated or empty workspace to verify isolation. Record actual responses, the application version and the hosted schema version.

The data operation aborts on a changed binding or a failed readback. An ambiguous network result needs a fresh readback before any retry. For an application rollback, keep permission and photo isolation in place and use the reviewed prior deployment. Restore only the affected example fields against the exact report and current revision. A later driver edit needs a new review. Never roll back newer customer operations or restore production from the rehearsal database.

### Whole-cohort preferred coverage

Count every served Live example vehicle, including independent providers and
vehicles that have moved from a fleet to their current driver. Report the total,
valid preferred coverage and missing coverage separately. A historical compiler
exclusion is not proof that the excluded vehicle is complete. Preserve existing
valid preferences; never expose private current/planned routes to fill a public
coverage gap or attach a former owner's route to a new owner.

The December 7 read-only hosted census found 142 listed Live marked vehicles:
97 had public preferred coverage and 45 did not. The proposed repair is **not yet
applied**: 43 authored public routes and two authored preferred areas, under exact
current-owner/current-driver commands. Forty-three vehicles have changed fleet
bindings; the other two are missing authored area records. These are incomplete
authored examples, not intentional empty states. The isolated rollback model
qualified all 45 geometry inputs through normal add/read/remove commands; exact
hosted identities, fresh CAS bindings and the final returned-ID recovery packet
still need their own review and rehearsal. Recount at cutover rather than using
these dated totals as constants.

### Historical four-vehicle follow-up

The earlier hosted corridor packet covered 74 of the 78 listed fleet vehicles in its readback. Local schema 323 confirmed the coverage below. Verify these exact vehicle numbers again against the target environment before deciding whether any hosted change is needed.

| Vehicle number | Preferred coverage decision |
| --- | --- |
| `LG-VEH-F0102` | Reuse the authored Holeta → Addis Ababa → Sebeta route. Keep the fleet-wide corridor it inherits. |
| `LG-VEH-F0108` | Reuse the authored Addis Ababa → Debre Birhan → Dessie route. Keep the fleet-wide corridor it inherits. |
| `LG-VEH-6F3C48777D` | Keep the valid five-point Addis Ababa preferred area. Local Discover shows it as an area. Verify hosted area readback after migration 313 before considering a change. |
| `LG-VEH-4841B152BB` | The local-only refresh adds a stable Lekwuanda → Addis Ababa preferred corridor for this exact vehicle and fleet. The same catalog stops appear in the fixture's current local trip. The two records remain independent. |

Current and planned trips describe operations in Dispatch. Preferred routes and areas describe usual service in Discover. Keep the existing hosted compiler inventory and use a separately reviewed packet if a hosted preferred record needs to be added. Check each vehicle's owner, assignment, current preferred state and public projection before any write.

### Standard business and team examples

Vehicle completeness alone does not make a testable broker/enterprise workflow.
Check a positive BROKER and SHIPPER workspace with current approved actual-owner
National ID, business licence and business-location proof, plus a normally
verified STAFF teammate, accepted example partners and exact private vehicle
grants. Keep intentional first-use/unverified cases separate. The original
private Play broker remains deliberately unverified; a derived private enterprise
does not replace standard public-facing business/team examples.

The current hosted positive-business proposal remains **pending exact owner
review and application**. It uses two existing owner-controlled identities,
ordinary workspace/team/connection/grant commands and explicitly fictional,
private evidence. Do not import the local role fixture, create an Auth identity,
administratively confirm email, repurpose a provider or insert approved evidence.
Enroll only the exact reviewed subjects through the server-owned trusted
`app_metadata.fixture_source` contract before fictional workspaces become visible;
preserve other metadata and all existing sessions. Never remove provenance to
make an example pass a normal-user restriction. Partner invite **links** remain
unavailable to trusted examples; ordinary STAFF invitations, direct partner
connections and vehicle grants are separate supported workflows.

After an approved metadata merge, refresh the normal sign-in/session and verify
the owner and STAFF clients show the same example status as the current workspace
and authorized DTOs. An older JWT may contain stale app metadata; do not revoke
unrelated sessions to fix presentation. Check the Hide example accounts control,
the visible counterpart Example label, STAFF capacity/Tracking access and denial
of owner-only evidence. Complete normal mailbox verification for an unconfirmed
teammate before accepting an invitation. Store credentials and confirmation codes
only in their existing protected operator flow, never this guide.

## Optional sample shipment ratings

The shipment-history packet has a separate scope from the 145-vehicle generation. It demonstrates ten completed, status-only agreements on the example profile for Dawit Mekonnen Transport. One operator-owned enterprise requests the agreements. The assigned driver accepts each agreement and records loading and unloading. The enterprise approves each handover and submits a star rating. The public profile explains that its vehicles and shipment history are samples. The demonstration has no written customer feedback. A loading event may create a capacity reminder for the sample driver. The packet first requires an empty reminder slot, records the exact new reminder in its receipt and clears only that generated reminder within the transaction. The vehicle's capacity report stays intact.

1. Compile the packet locally from the approved operator inventory, using a new private output directory. The compiler produces private proof illustrations, a manifest and three SQL files. Record the manifest and file hashes in the release approval.
2. Stage the reserved example account and the two proof objects through the Auth Admin and private Storage APIs. The account uses a reserved domain, with no password or email invitation. Run the asset verification before applying SQL.
3. Apply the reviewed SQL in one transaction. Save its receipt outside the database. Run the independent verification and compare the receipt. Applying again verifies the recorded rows. A populated profile should show **4.4 / 5 from 10 shipment ratings**.
4. To reverse a qualified release, run the reviewed restore SQL. It checks each recorded row digest, verifies the absence of subsequent dependencies, and removes the exact new domain records. Run the asset removal command only after restore. Confirm the two object paths, the staged identity, the workspace and its ratings are absent.

```sh
node scripts/prepare-example-shipment-history.mjs hosted APPROVED_INVENTORY.json NEW_PACKET_DIRECTORY
node scripts/example-shipment-history-assets.mjs stage PACKET_DIRECTORY APPROVED_MANIFEST_SHA256 PROJECT_REF
node scripts/example-shipment-history-assets.mjs verify PACKET_DIRECTORY APPROVED_MANIFEST_SHA256 PROJECT_REF

# Submit apply.sql, then verify.sql, through the reviewed release SQL runner.
# For an approved inverse, submit restore.sql before removing staged assets.
node scripts/example-shipment-history-assets.mjs remove PACKET_DIRECTORY APPROVED_MANIFEST_SHA256 PROJECT_REF
```

The existing operator environment provides the project URL, project reference and server credential. For loopback rehearsal, compile with `local` and use `local` as the target confirmation. The hosted packet binds one exact operator-managed provider, driver, vehicle and assignment. Existing operational shipments, a pre-existing capacity reminder, another published rating or an active push installation on either actor stop the packet. Updating a recorded shipment or adding a dependent record stops the inverse for operator review.

The enterprise contributes no licensed-broker connection. Current BROKER and
SHIPPER network activation requires all three current actual-owner/business
documents; a licence alone is insufficient. A hosted connected-broker filter
can correctly return zero until a qualifying broker connects. Local fixtures
must cover positive and negative states under the same activation contract.
