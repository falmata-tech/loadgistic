# One release: owner CI exception, December 8

The owner explicitly approved this release despite the remaining browser CI on
December 8 at 3:33 AM UTC. The protected request has SHA-256
`a519007014f9bc18809fb33ee02a30619b669fb546ec036b450233ce9ff84481`.
It expires at 11:33 AM UTC on December 8; no automatic renewal is allowed.

The normal16-job successful main-CI verifier remains unchanged and runs first.
The fallback applies only to release `owner-ci-exception-20261208-ae1b2f`.
Its public lightweight tag must point directly to the same release commit as
Netlify COMMIT_REF and production. GitHub refused the attempted merge because
release-ready is required and administrator enforcement remains enabled; no
protection setting is changed. Main may remain only at the exact existing baseline
`4d68dcdee5e677220c9eda1f996b682af8d0595c`, or later normally merge this release
with a comparison whose merge base is the release and whose changed files are
empty. Unknown, divergent or independently changed main is rejected. Main is
snapshotted and must remain unchanged through qualification. The tag is an
execution binding, not a cryptographic owner signature. The actual private
approval remains authoritative.

GitHub must confirm that this commit descends from qualified application source
`ae1b2f0e0975d11552aa23694ca18229f8530889` with exactly the six exception
guard/manifest/test/document paths listed in the helper. No application, SQL,
dependency or native input is excepted. Actual CI run47977665536 must show
validate, Mobile internal-build boundaries and container completed successfully;
Operations proof boundary run47977665597 must be completed successfully on AE.
Any observed critical failure in CI for the actually bound main SHA vetoes the
fallback. The marker reports mainSha and mainPendingMerge instead of claiming
that an unmerged release is on main.

Success prints `NETLIFY_OWNER_EXCEPTION_VERIFIED`, never a fictitious16-job
success. Main CI continues normally, repository protections remain unchanged,
and later unrelated sources or expired reuse fail closed. Existing mailbox
review, secret scanning and actual function-ZIP inspection remain required.
This code grants no new database, secret, signing or publication scope. Production
artifact inspection, locked manual publication and actual destination readbacks
remain part of the already authorized release procedure.
