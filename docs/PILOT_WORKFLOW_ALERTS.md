# Pilot workflows and alerts

December 1, 2026

- **Capacity offers.** A broker can see when a Partial estimate was last reported
  and why the truck matched the search. The selected Phone or GPS report keeps
  its own time. A new trip requires its own estimate. Updating a sharing setting keeps
  the timestamp of the existing estimate. **I confirmed the available space** explicitly renews it.
- **Loading.** A Tracking-only driver in a fleet leaves a review for a current
  fleet owner. When the assigned driver can update Capacity, their own vehicle
  receives the review. A self-managed driver or owner who drives their own truck
  uses their own controls. The review survives opening the alert or editing an
  unrelated field. The private map asks partners to confirm availability until the current recipient
  confirms the latest review or the transporter goes Off Duty. An old open form
  cannot overwrite a new review or a review moved to someone else.
- **Spot and recurring freight.** Saved lanes restore route or area, vehicle type,
  transporter and market view under current workspace authority. They run a new
  search. One-off dates, device coordinates and selected truck IDs stay out of a
  recurring lane. A space percentage helps shortlist a truck. An extra-stop
  preference means the transporter is willing to discuss that job. The current
  Tracking contract provides proof for the shipment as a whole.
- **Staff work.** Needs attention reads existing overdue review, waiting Support,
  failed invitation and due or held privacy cases through the current staff
  permissions. More info and Reject require a note from Trust. Customers and
  Operations permission together let staff trace a broker or shipper account to
  active workspace Tracking and its transporter.

## When to send an alert

| Event | Channel | Reason |
| --- | --- | --- |
| Capacity review after Loading | Updates, opted-in browser and opted-in Android | The person operating the truck can act immediately. |
| Unloading approved or Support replies | Existing Updates and optional device alerts | The driver or account holder needs a clear decision and a direct link. |
| Waiting Support, overdue review, failed invitation | Needs attention for the assigned responsibility | Staff can dispatch work together from a live queue. |
| Sign-in codes, account deletion confirmation, and explicit team or driver invitations | Existing email | The recipient needs to verify control of an address or gain access before they can act. |
| Tracking access and the completed shipment record | Existing email | The customer may follow the shipment outside Loadgistic and needs the final record. |
| Location pings, ordinary status changes, route edits, and saved-lane results | Saved state in the relevant screen | Frequent activity belongs on the screen where people work with it. |

For a later pilot, the most valuable extra alerts would be a new Tracking
request for the selected transporter and a shipment issue that requires the
broker to act. Keep those in Updates first and measure whether a recipient
misses the handoff. A document request can use the saved Trust note inside
the account. If pilot users miss a blocker after leaving the app, use one
email for the unresolved action, with a sign-in link and a short description.
Stop when the item is resolved. Use the staff queue to surface failed delivery.

## Rollout and recovery

Apply migrations 250 and 251 before enabling their web and native clients.
The Android delivery route uses the existing Expo and Firebase project. [Expo notification setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)
The new Android client announces support for Capacity reviews on registration.
The original handover response remains available to older clients. Browser
alerts use the current permission and require an open Loadgistic tab.

Loading proof and the review task commit in the same database transaction.
A newer Loading event replaces the older task for the vehicle and invalidates
an older confirmation or queued push. The dispatch worker rechecks the current
assignment and permission before it sends. The Android notification opens the
vehicle only after an authorized task read.

Observe the exact review, publication timestamp, pending outbox count and
provider receipt without logging tokens or recipient addresses. For a delivery
outage, keep using the in-app task. For an application rollback, retain saved
lanes and tasks and roll the client back to its compatible endpoint. Revert
database behavior with a reviewed follow-up migration so saved data is retained.

## Local verification

- Database scenarios passed for self-managed drivers and Tracking-only fleet
  drivers, a change of authority before dispatch, exact confirmation, Off Duty,
  saved-lane isolation, staff scope, and required review notes.
- With Chrome notification permission granted, the real service worker
  delivered a controlled review event and removed its notification when the
  user disabled browser alerts.
- A broker saved a private lane from phone-width Chrome and reopened it in
  Expo. The two route filters and the private map view were restored. An
  administrator opened Needs attention from the Overview, and the staff
  screen fit desktop and phone widths.
- The connected workflow passed with a transporter, broker owner and broker
  staff member. It exercised connection approval, per-vehicle Capacity sharing,
  search and saved filters, attached Tracking, and staff access and denial in
  Chrome and Expo. The disposable records were removed after the test.
- On the Android emulator, a self-managed driver accepted the system permission
  prompt, registered for notifications, opened the in-app Loading reminder,
  and reconfirmed 40% free. The saved estimate gained a new time and the task
  cleared. The emulator session was closed. The live Expo test below covers
  Android delivery and the tap from the system tray.
- The existing shipment-completion email arrived in the local test inbox.
  Capacity review creates no routine email.

### December 2 Android verification

The test app registered one dedicated emulator and Loading queued one Capacity
review for its disposable driver. An on-device notification appeared in Android's
system tray. Tapping it from the background opened the exact authorized truck,
showed 40% available, and displayed the review action. In a separate run with
Updates already open, the sheet remained visible over the truck until dismissed.

The mobile regression tests verify recovery of the last tap on resume, a fresh
authorization check after session refresh, and removal of Capacity notifications
when member notification access is revoked. The mobile suite passed all 468 tests.

After explicit approval, one committed Loading event for a fresh disposable
driver produced one live reminder through Expo. Expo returned a delivered receipt.
The notification appeared in Android's system tray with Loadgistic in the
background, and tapping opened the exact test truck with its 40% review visible.
The disposable accounts, truck, shipment, installation and queue were removed.
The dedicated emulator and its two test previews were shut down.

## Transporter visibility reminders

A transporter who lists a published profile in All Transporters sees **Add a base city** if the directory cannot place its marker. A single truck that already has a usable preferred-corridor marker needs no base-city reminder. Unlisted accounts stay quiet.

For a published truck explicitly shared with an eligible enterprise or licensed broker, Updates asks the current capacity publisher to act when the current driver has no capacity report yet, when the planned route is missing, when that route ends, or when a Partial estimate is missing or more than 12 hours old. The route and the estimate have separate clocks. A current Loading review takes priority. Self-managed drivers and owners can act themselves. A fleet driver handles the truck if authorized to publish its capacity. Otherwise its current owner handles it. Ending sharing, going Off Duty, or correcting the issue clears the corresponding reminder.

The inbox works in the web and mobile apps. A permitted browser can also display a newly appearing reminder while Loadgistic is open. These maintenance prompts stay in the foreground on Android. Existing background notifications for operational Loading and Tracking keep their delivery rules.

**Email me when shared capacity needs attention while I’m away** is off until a provider selects it in Updates. The existing managed email worker may send one plain reminder after seven days away if a shared-truck issue has been unresolved for at least a day. It requires a confirmed address and rechecks consent, current authority and the unresolved issue before delivery. Directory completion, ordinary location changes, demo accounts and unsubscribed users never trigger this email. One absence produces at most one successfully recorded email, with a minimum 30 days between emails. A lease limits concurrent attempts and the worker makes at most three attempts per absence. Logs contain counts and bounded errors. The email links to the signed-in workspace and contains no vehicle, contact, location or shipment data.

Migration 273 adds the private preference and delivery lease. Deploy it before the updated clients and email worker. A client that does not announce support continues to receive its original inbox response. To roll back delivery, use the previous managed worker and retain preferences for recovery. The SQL regression uses temporary actors and rolls back. The optional Mailpit test uses a loopback-only address and provider configuration.
