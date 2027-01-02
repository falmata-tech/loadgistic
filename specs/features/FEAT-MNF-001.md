---
id: FEAT-MNF-001
title: Private delivery runs
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-TRK-001, FEAT-ENT-001, FEAT-IAM-001]
problem: One vehicle can have several recipients who each need a separate tracking link, delivery decision and proof.
behavior: Dispatchers order the deliveries of accepted loads and give drivers an instruction when a delivery fails. Tracking controls each shipment separately.
contracts: [ManifestView, ManifestCommand, tracking_manifests]
observability: [CREATE, PLAN, DISSOLVE]
rollout: Apply 405 after 403, test the local data boundary, then enable the clients. Roll back the clients and revoke the new RPC while preserving records.
---

# Private delivery runs

Given a verified logistics team has accepted shipments on one vehicle
When a manager or staff member with Dispatch access arranges two to twelve
deliveries and names their recipients
Then store the ordered list atomically. Refuse duplicates, concurrent inclusion,
completed work, pending requests, mixed vehicles and foreign workspaces.
Use the shipment's own delivery pin or label the catalog city as approximate.

Given a team member can read Tracking in the chosen workspace
When they open delivery runs
Then show that team's authorized shipments. A reader cannot create or change
a run. Customers cannot browse runs, and the existing tracking link stays
scoped to one shipment. An assigned driver or transporter may open the active
deliveries they handle on the run from one of their shipments. Recheck their
authority on every read. Omit private team references on the driver side.

Given an assigned driver reports an issue in Tracking
When a dispatcher requests another attempt or a return
Then record the instruction for that attempt. Do not infer completion, move
a vehicle, alter tracking, issue another link or grant approval. The driver
and dispatcher coordinate the next handover and use the shipment's existing
evidence and review controls. Each delivery uses its own unloading evidence.
A run has no bulk approval or proof upload.

Given a dispatcher made a mistake before any delivery closed
When they dissolve the run using its current revision
Then preserve event history, shipment details, credentials, proof and review.
Release the grouping only. A stale change must leave the saved run intact.

## Operational checks

Test NR-99 (mixed and repeated workspace IDs), NR-100 (no link creation or
review bypass), NR-60 (driver reassignment and removal), and the per-delivery
proof boundary in the manifest SQL and HTTP tests. Record the actor, action,
time and affected stop in private history. Never log names, credentials,
proof paths or precise coordinates. Read twelve runs and sixty candidate
shipments per page. The manifest is a delivery order, not route optimization,
payment settlement or an automated return to origin.

Tests: The Tracking team owns tests/sql/tracking-manifests.sql and the
delivery run checks in tests/tracking-session-access.test.mjs.
