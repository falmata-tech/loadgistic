# One release: owner CI exception, December 8

The owner explicitly approved this release despite the remaining browser CI on
December 8 at 3:33 AM UTC. The protected request has SHA-256
`a519007014f9bc18809fb33ee02a30619b669fb546ec036b450233ce9ff84481`.
It expires at 11:33 AM UTC on December 8; no automatic renewal is allowed.

The normal16-job successful main-CI verifier remains unchanged and runs first.
The fallback applies only to release `owner-ci-exception-20261208-ae1b2f`.
Its public lightweight tag must point directly to the same commit as Netlify
COMMIT_REF, main and production. The tag is an execution binding, not a
cryptographic owner signature. The actual private approval remains authoritative.

GitHub must confirm that this commit descends from qualified application source
`ae1b2f0e0975d11552aa23694ca18229f8530889` with exactly the six exception
guard/manifest/test/document paths listed in the helper. No application, SQL,
dependency or native input is excepted. Actual CI run47977665536 must show
validate, Mobile internal-build boundaries and container completed successfully;
Operations proof boundary run47977665597 must be completed successfully on AE.
Any observed critical failure in current main CI vetoes the fallback.

Success prints `NETLIFY_OWNER_EXCEPTION_VERIFIED`, never a fictitious16-job
success. Main CI continues normally, repository protections remain unchanged,
and later unrelated sources or expired reuse fail closed. Existing mailbox
review, secret scanning and actual function-ZIP inspection remain required.
This code grants no new database, secret, signing or publication scope. Production
artifact inspection, locked manual publication and actual destination readbacks
remain part of the already authorized release procedure.
