# Refreshing marketplace examples

Use the same example accounts that visitors and signed-in testers will open. After changing a marketplace field, start with the [local setup](../LOCAL_SETUP.md) and the [example scenarios](../../resources/fixtures/example-network-operations.json). Record the populated and empty cases you checked in the change.

## Local development

Run `npm run db:examples:refresh` on the existing local stack. A fresh `npm run supabase:local:configure` also runs the refresh. Sign in to the broker, enterprise and driver through the normal local sign-in flow. Check a fleet and an independent driver in All Transporters, a current trip and a future trip in the visitor preview, and a granted and ungranted truck in the private workspace. Check that a new customer can still start with an empty network. In the directory, only published preferred corridors belong on a truck's card. A private photo belongs to a specific trip and requires the appropriate grant.

The initial local fixture setup lists only the reviewed, published example
provider pages. Refreshing existing examples preserves a provider's later
opt-out. Verify an ordinary published transporter alongside a marked example.
Both may show public truck identity. Only the marked example can share a
capacity report into the visitor preview.

Every deployment includes an all-vehicle generation. Each active example keeps
its vehicle identity, audience and report history. The new report has an actual
generation time, current space and a stationary location from the city catalog.
An existing phone, tracker or simulator keeps its own observation and timestamp.
For a truck managed by the live simulator, the refresh preserves its last
device position and records a confirmation of the same offer. The simulator
continues its existing leased step using that confirmation. Its historical
steps and pause status stay in the original records.
Two dated trips show the transporter's estimates of reserved space. A repeated
generation uses the same vehicle, route and report IDs. Off-duty and retired
vehicles retain their duty state. Reporter activity never records a fictitious
sign-in, review, shipment or physical GPS observation.

The recurring compiler is `scripts/prepare-hosted-example-generation.mjs`.
Inspect the marked fleet and the two registered private reviewers, capture their
before-images, rehearse and apply the exact approved generation. Confirm every
generated report and route through the relevant audience. The four named
scenarios additionally exercise route photos, permissions and Tracking.

## Hosted release preparation

The [hosted compiler](../../scripts/prepare-hosted-example-network.mjs) produces SQL files offline. Keep the inspection receipt, before-images and executable SQL in a private release folder. The compiler accepts a frozen UTC calendar date so reviewers and operators see identical dates and SQL. Recompile with a newly reviewed date if the release is delayed past its trip examples.

| Command | Output |
| --- | --- |
| `inspect` | A read-only inventory query for the known example vehicles, their actual provider, active driver and latest report. |
| `plan RECEIPT YYYY-MM-DD` | The exact existing reports to repair, future itineraries and preferred corridors. |
| `before RECEIPT YYYY-MM-DD` | A read-only capture of the original route fields on the selected reports. Compare its report IDs to the full planned repair set. |
| `rehearse RECEIPT YYYY-MM-DD` | Transactional example setup and postconditions ending in rollback. |
| `apply RECEIPT YYYY-MM-DD` | The same example setup and postconditions ending in commit. |

For the hosted run, verify the project reference, source SHA, migration manifest, backup and recovery, prior public deployment and exact before-images under [production authority](../PRODUCTION_AUTHORITY.md). Inspect again immediately before execution and stop on an ownership, assignment, report or profile change. A truck which moved from a fleet to its original driver keeps its present owner. A driver editing an approved sample trip removes that revision from the visitor preview. Publishing a private capacity update preserves its audience.

The hosted public examples use operator-owned providers and existing assignments. The local role fixture also creates a fictional brokerage licence, shipment agreements, documents and private photos. Never import that local role fixture into the hosted project. The Play reviewers have separate registered accounts, private vehicles and workspaces. Real broker counts and delivery history come from accepted relationships and approved tracking agreements. Do not manufacture public history to match a local screenshot.

## Readback and recovery

After an approved release, reload the directory and signed-out preview against the public domain. Check a named public provider and a fleet vehicle. Try a fully reserved future trip and a route/date combination that should produce no match. With an authorized private test account, verify the expected trucks and photos, then switch to an unrelated or empty workspace to verify isolation. Record actual responses, the application version and the hosted schema version.

The data operation aborts on a changed binding or a failed readback. An ambiguous network result needs a fresh readback before any retry. For an application rollback, keep permission and photo isolation in place and use the reviewed prior deployment. Restore only the affected example fields against the exact report and current revision. A later driver edit needs a new review. Never roll back newer customer operations or restore production from the rehearsal database.
