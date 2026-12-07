# Guided pilot review — December 6, 2026

## Recommendation and scope

Proceed toward a guided pilot with one brokerage or enterprise team and a small
named group of transporters. Begin with roughly 5–10 active drivers, confirm a
complete real shipment together, then expand toward the first 100 participants.
Loadgistic has enough implemented, locally exercised value to learn from this
pilot: transporter discovery, private vehicle grants, current/future capacity,
route filtering, driver updates, fleet management, agreed shipment Tracking,
fresh loading/unloading proof, owner approval and customer tracking links.
It is a useful MVP. Another broad visual pass cannot establish adoption,
real-world reporting discipline or resilience on actual operators' phones.

This is a conditional pilot recommendation, not a claim that thousands of
concurrent users, every device, all translations or every possible workflow has
been qualified. No real participant usability study or production load test was
performed. Earlier whole-platform route inventories and role journeys remain
recorded in the December 6 review reports. This round began with shipment
Tracking and now includes the owner's broader request to remove unrelated
stacked tasks. The [task-layout review](TASK_LAYOUT_REVIEW_2026-12-06.md)
records the full source inventory, changed screens and actual qualification.

## Tracking usability repair

The former detail page stacked the route map, operational form, shipment facts,
all events/proof, agreement, sharing, review and support sections. On a phone the
provider record inspected was about3,000 pixels high. The new overview keeps
the shipment reference, cargo, current state, next responsible action and a
bounded map prominent. Secondary jobs open focused record tasks, rather than
continuing below the map:

- **Shipment details:** cargo, vehicle/driver, dates, owner and appropriate
  agreement, activity, Support or management actions.
- **Tracking update:** only the provider's allowed next stage, with assigned-driver
  camera/location controls. Current location is a related nested task.
- **Shipment progress:** chronological updates and authorized proof.
- **Customer links:** shipment-owner link creation, saved links and revocation;
  provider agreement-only access does not acquire these rights.
- **Completion record:** existing provider email state, review and permitted
  dispute after the operational work is closed.

Owner approval stays on the overview, with the latest authorized unloading
proof beside it. Waiting, problem recovery, reporting holds and pending
connections retain their own operational meaning. Healthy reporting state is
compact; incidents are not hidden to shorten the page. Browser and native use
the same task names where their existing capabilities agree. Native does not
invent provider review/dispute data that its current response does not contain.

Close/Back keeps the same record, returns focus to the launcher and retains
staged photos, form drafts and unknown-save checkpoints. Pending writes block
an accidental exit. A closed nested agreement manager pauses reads and cannot
submit until reopened. A readback is distinct from retrying a write.

The recorded delivery also exposed a provider page remaining on Unloading after
the owner had approved completion. A matching authorized notification, return
to the record or explicit Refresh Tracking now refreshes that exact projection.
It does not retry a mutation, poll a new endpoint or refresh over staged proof,
an uncertain save, an open task or a pending write.

## Evidence and limitations

Local receipts and synthetic QA recordings are under
`.local/launch-pilot-confidence-20261206/`. The recordings are actual Chrome UI
actions; camera proof uses a fictional browser media source. They are neither
marketing footage nor installed Android acceptance. Credentials and codes are
not displayed. Interrupted diagnostic clips are retained separately and are
not presented as successful journeys.

Actual desktop and 320px owner workflows verify selected-record isolation,
loaded route tiles, Details/Activity/history/link navigation, focus return and
Oromo layout. Provider role checks cover fleet owner and assigned driver,
map-control overlap, focused tasks and camera/uncertain-save recovery. The
full delivery replay covers loading/unloading proof, owner approval, completion
notification in local Mailpit, published review and exact temporary-fixture
cleanup. See the final evidence receipts for run outcomes and source identity.

The fresh live public map and sign-in replays passed at desktop and phone widths.
The public health response was healthy with known warnings for community map
tiles, at-least-once email and files not virus scanned. This is evidence about
the deployed public version; it does not qualify private workflows of the held
local candidate. One cold public navigation exceeded the first short audit
wait; the bounded warmed replay passed. Keep this observation visible rather
than calling it an application fix.

## Release and first-pilot operations

1. Reconcile the exact source, migrations and refreshed examples before the
   coordinated web/mobile release. The current changes remain local under the
   owner's release hold. Do not equate passing local checks with publication.
2. Qualify the exact next installed Android build, including this task layout,
   fresh-camera capture, system Back, permissions, background phone reporting,
   notification receipt/tap and app links. Expo web cannot prove OS behavior.
   Android version code 15 has already been used; allocate a higher unused code.
3. Preserve the three approved business-owner documents for brokerage/enterprise
   activation. Name a staff reviewer and walk the pilot through review,
   transporter acceptance, vehicle sharing and first driver update. Transporter
   identity/business/location evidence stays encouraged; the additional-Live-
   vehicle authority safeguard remains.
4. Confirm transactional and beta-request mail after the held web deployment.
   Auth sender sign-in was already checked against the owner's real inbox;
   Mailpit confirms local generation, not external delivery or inbox placement.
5. Give operators a named Support contact and a manual communication fallback
   for weak coverage or an uncertain update. The app does not promise full
   offline operation. Status-only Tracking is an explicit agreement choice.
6. Review actual request latency/errors, concurrent activity, storage, database
   growth and email quotas before expanding toward thousands. Two small local
   authorized page reads are not a load test. Measure before spending on a
   larger infrastructure tier.

Community OpenStreetMap tiles have no service SLA. Keep attribution, valid
request identification and caching; do not prefetch/bulk-download them. Plan a
budgeted tile alternative as real usage grows. Prefer a professional sender
when pilot email volume and deliverability justify it. Physical GPS and OEM
battery behavior need their own real-device/tracker evidence. These are staged
operational investments, not a reason to invent a new platform before a small
supported pilot.

Sources: [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/),
[Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod),
[Gmail sender guidance](https://support.google.com/mail/answer/81126?hl=en).
