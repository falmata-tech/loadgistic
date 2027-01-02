---
id: FEAT-NOT-001
title: Chat and driver handover alerts with visible-message read receipts
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-SUP-001, FEAT-TRQ-001, FEAT-TRK-001, FEAT-MOB-001, FEAT-IAM-001, FEAT-LNG-001, FEAT-SEC-001, FEAT-ENT-001]
problem: Customers and staff miss incoming chats, assignments and replies, while fetching a transcript is not evidence that someone viewed it.
behavior: Existing provider Support and visitor transport conversations expose authorized unread counts and explicit Seen receipts. Contextual alerts distinguish assignment, actual assigned-agent opening, new waiting work, new unread messages and ended/resolved state. Sound and system delivery are opt-in; unavailable notification delivery never breaks chat or fabricates Seen/online state.
contracts: [ChatReadAcknowledgement, ChatReadState, ChatAlertSnapshot, ChatAlertDelivery, DriverHandoverAlert, BrowserAlertDelivery, NativePushInstallation, NativePushBinding, NativePushOutbox]
observability: [authorized_acknowledgement, unread_count, denied_chat_read, alert_delivery_failure]
rollout: Implement and verify locally with RLS/private service-only commands and preserved history. Obtain actual web/native visual review before full release gates. Require exact reviewed hosted migration and matched clients. Background phone/browser push is separately selected and configured; foreground polling is never claimed to deliver to closed apps.
---

# Chat alerts and read receipts

## December 27 · isolate notification failures

Given a successful Updates baseline and permission for browser alerts,
when a new unread Tracking interruption appears in the actor's authorized feed,
then an open web or Expo web client can alert once with generic text.
The click destination is the existing authenticated Tracking session.
Opening that alert does not record Seen. Replays and older pages stay quiet.
Clear the banner on case removal or permission withdrawal and respect an
identity's browser opt-out across tabs. Native event kinds remain unchanged.

Given a signed-in user with a selected active workspace, when the phone or web
app requests its task feed, then return at most one current task for each
actionable category. Reuse the authorized incoming shipment inbox, latest
actionable partner request and current driver's photo projection. Omit hidden examples as
the source permits, inaccessible requests and empty categories. Never return
cargo, stops, names, contact details, proof or other workspaces' records.
A task clears with the underlying request. No click acknowledges or accepts
it. Refresh independently of the existing chat and handover loops.
The private GET endpoints are `/api/notifications/tasks` and
`/api/mobile/notifications/tasks`. They accept no actor, workspace or vehicle
selection from the client. They echo the authenticated actor and effective
workspace IDs so stale clients can discard a different account response.
A stale membership cannot fall back to another role.
For a current-trip photo request, apply the same assignment rule as FEAT-CSP-001.
An active driver can respond even when the fleet has disabled capacity edits
and Tracking. Check the current trip and live workspace grant, then recheck
`cargo_photo_driver_assignment` for the authenticated driver and vehicle.
Inspection rights alone never qualify the fleet owner. Reassignment, loss of
the grant, fulfillment or a route change removes the task on the next refresh.
Capture and upload independently verify the assignment again.
Refresh once a minute while active. After a timeout, permit one early
foreground retry. Apply migration 396 before deploying the task feed.
The service-only `pending_partner_task` returns at most one request ID
and timestamp for the current recipient with management rights. Exclude
hidden examples and unavailable accounts before limiting the result.
The same request leads the first Partners page, even when newer accepted
connections or outgoing requests fill multiple pages. Preserve accepted-only
ordering and membership revision checks. Exercise both roles and service-only
permissions with `tests/sql/pending-partner-task.sql`. On rollback revert
the application first. The additive read function and Partners ordering can
remain in place without rewriting requests or changing email delivery.

Given several leased push deliveries or receipts, when one context is
malformed, then the valid rows still reach the provider with matching tickets.
An invalid row cannot redirect a push or change another delivery's status.
Keep the same bounded retry and current-recipient checks.

Given a committed shipment completion, when immediate notification work fails,
then the driver still sees completion. Never promise email to an account-free
customer. If a send result cannot be recorded, report a safe worker failure
without recording the opposite outcome or blocking unrelated leased rows.

Use the existing worker counters and managed operations failure codes.
Roll out with matched web clients and workers. The push and mail worker
changes use the existing subscriptions and delivery permissions.
Roll back the application changes if
necessary without replaying a committed shipment or resetting leases.

## October 18 business customer push compatibility — implemented locally

FEAT-ENT-001 retires visitor Brokerage push and adds verified business customer
members to their own software Support notification audience. Native registration
and every deferred delivery must accept a current provider/driver identity or a
current active business membership. A stored SHIPPER role, saved selection,
invitation or expired membership is not authority. This is the same person's
private software Support context and does not subscribe them to teammates' chats.

Given a verified business owner or teammate has an active authenticated session
and opts in on a supported native build\
Then their private installation may register for their own software Support\
And changing presentation workspace alone does not revoke that own-person binding.

Given the last eligible business membership is removed or archived, the identity
is suspended/erased, or the exact Auth session expires or is removed\
Then the next registration and deferred-send recheck deny the binding\
And platform ADMIN/SUPPORT and retired guest Brokerage never gain native access.

Preserve installation-secret checks, token transfer, the ten-device bound,
outbox leases, unread/read authority, generic lock-screen content and logout.
Migration166 and rollback-only `tests/sql/business-native-push.sql` pass the
isolated clone, and the exact reviewed source is installed in the local preview.
The active installation receipt is retained in the ignored October18 review
folder. An Expo ticket, local SQL or browser preview does not prove physical
closed-phone delivery. Hosted installation and physical device testing remain
separate gates.

The December 6 audit adds the verified personal Tracking owner to this existing
Support alert workflow. A current SHIPPER or RECEIVER can register through their
own Auth session when Tracking captures that account as the shipment owner and
its owner grant remains active. The device can receive an eligible unread
event for that person's own Support conversation. Other conversations, inactive
account records, old Auth sessions and removed shipment grants leave a delivery
ineligible. Workspace-only access still follows its membership checks.

Migration 342 and `tests/sql/personal-tracking-support-push.sql` verify this with
synthetic owners, captured shipments, the exact local outbox lease and its
cancellation. They do not send to Expo or Firebase. Existing workspace and
provider push regressions continue to cover role, session and recipient bounds.

## Scope and delivery decision

The initial foundation covers existing provider-to-Support and visitor-to-Brokerage
chats; staff management remains web-only. No direct customer-to-transporter inquiry,
public Help restoration, message email, new main navigation or Realtime publication
is introduced. The owner selected closed-app Android notifications on October 8
using Expo Push Service and Firebase Cloud Messaging. Firebase public config and
the explicitly delegated FCM V1 upload to falmatad/loadgistic are verified.
Private outbox/registration/dispatch and native opt-in are implemented locally;
hosted rollout, a matched native build and physical closed-phone tests remain
pending. Foreground/browser alerts remain.
The October 8 extension includes browser Notifications while the site is running
and saved driver handover updates; neither is a closed-phone push claim.

### Selected extension: closed-app Android push (local, not distributed)

Given a customer opts in on a compiled Loadgistic Android app
When an authorized incoming chat reply, assignment/join or driver handover is
committed while that app is backgrounded or normally closed
Then a server delivery path must send a generic notification through Expo/FCM
without requiring a running app poll. Do not expose message bodies, names,
email/phone, route or proof data on the lock screen. Tapping opens the existing
authorized conversation/Tracking destination after current access checks;
it does not create Seen, acknowledgement, join or completed status itself.

Installation tokens must be private, bound to the authenticated member or exact
unexpired guest conversation capability, reauthorized before send and removable
on logout/permission withdrawal. Staff/admin stay web-only. Deduplicate committed
events; use a durable bounded outbox, retry/backoff, Expo ticket/receipt checks and
DeviceNotRegistered cleanup. Permission refusal or provider failure preserves
chat and in-app updates. Never send old history merely because a device registers.
Define expiry, reassignment/revocation and worker concurrency tests before code.

SDK-compatible expo-notifications and an Android channel are needed in a new
native build. The existing APK cannot gain a native dependency by refreshing
Metro. The Firebase Android package must be com.loadgistic.app; the EAS target is
falmatad/loadgistic, project a2d7e0a9-2fe4-4188-804e-40d8c3486ac7. Private FCM
service-account credentials go directly into EAS, never the repository/app/logs.
The owner may delegate the upload of an exact local file to this exact FCM target;
validate in memory and inspect the existing association before any replacement.
Public google-services.json must match the package/project before native config.
Do not enable Firebase Auth/Firestore or alter another app to obtain push.
Normal closed-app delivery, denied permission, logout/revocation, notification tap
and real saved unread state require physical-device evidence; mocked transport,
Expo acceptance tickets and browser preview do not prove phone delivery. Android
force-stop/system restrictions are not a supported delivery guarantee.

Given the installed Android client starts or receives a notification tap
Then its destination validation must be dependency-free shared domain code,
without importing the server's registration schema or server-only packages.
Reject extra fields, invalid identifiers, unknown events and incompatible
event/destination combinations before checking current access. A successful
web preview (which substitutes the browser adapter) is not native bundle proof.
Verify the real Android bundle and installed startup before UI acceptance.

Given a generic notification arrives as the app leaves the foreground
When Android's lifecycle callbacks and the JavaScript app state settle at
different times
Then the handler must allow system presentation while backgrounded/inactive
and use the existing in-app feed while active. Never unconditionally discard
running-app notifications, invent a badge count, or mark a message Seen.

### Native registration, logout and delivery contracts

Given Android emits its current device token while that token is being fetched\
When the notification listener observes the same token\
Then it does not recursively fetch another device token or register again\
And conversion to an Expo token consumes the supplied native token.

Given a genuinely different token arrives during registration or conversion\
Then coalesce pending work to the newest token, with one registration in flight\
And duplicate events do not renew the binding or repeatedly remove an absent guest scope\
And permission, opt-in, current actor/session and durable revocation checks remain mandatory.

Given an account changes, logs out, or a conversion times out\
Then a late result cannot register the former actor, overwrite a newer token cache,
or report notifications enabled for an obsolete attempt\
And a failed registration remains unavailable until a normal authorized retry succeeds.

The actual-hook registration regressions model synchronous and asynchronous
events from the installed Android SDK, token rotation, backend-in-flight actor
changes, timeout and durable cleanup. Check idle request counts and normal opt-in
on the installed matched runtime as well. Passing component tests does not prove
system-tray delivery, receipt success or authorized tap navigation. No rate-limit,
server permission, SQL or provider configuration change is part of this repair.

Given an active provider or exact unexpired transport-chat guest opts in
Then bind a private installation ID and high-entropy installation secret to its
Expo token and current authority. Member bindings require the verified Auth
session; guest bindings require the saved request digest and server expiry.
Never trust a body actor/request/digest/session/expiry. Browser DB roles and
staff/admin mobile identities cannot create/read/send/revoke these private rows.
An existing installation cannot be changed with a different secret. Re-registering
the same authority preserves its start time; scope/session changes cancel old
outbox work and start a new baseline. One device token belongs to one installation;
token possession can replace an obsolete installation, cancelling former scope.
No token/secret/digest is returned by an API or included in logs/system data.

Given permission is withdrawn, a member logs out, a guest starts a new request,
an actor is disabled, a session/capability expires, or a driver loses shipment access
Then cancel unsent delivery for that authority. Registration cannot grant chat,
shipment, exact location or proof access. A notification tap validates its known
screen/IDs and restored current authority; it cannot navigate to arbitrary URLs.
Offline revocation cannot contact the server immediately: retained generic system
alerts convey no private details, and destination authorization remains mandatory.
Keep opt-out available during sender/network unavailability. Retry a tap's temporary
connection failure without claiming lost access; recheck the current identity after
its request finishes. Never open a previously authorized destination after logout.

Given a committed incoming reply, assignment, real join, end/resolution or handover
When existing registered recipient bindings match that event
Then atomically enqueue a deduplicated event containing only kind/ID/version/sequence
And never enqueue for a sender's own message, staff-only note or old pre-registration
history. Queue failure rolls back the source command rather than reporting a false
successful save; sender/provider transport is outside the user command transaction.

Given a delivery worker claims due work
Then claim at most 40 rows with SKIP LOCKED and a unique two-minute lease; recheck
current recipient authority, sequence/approval and assignment before send.
Suppress already Seen/acknowledged events, stale assignments and revoked scope.
The production-only Netlify schedule runs once per minute with the dispatcher
disabled until its explicit rollout flag is enabled. A closed app never polls.
Bound provider connections/timeouts, five send attempts with exponential retry,
one-day event retention and receipt checks from fifteen minutes after submission.
Stop tokens reported DeviceNotRegistered, preserve unread source records and
record only bounded outcome codes/counts. Expired/stale leases cannot finish work.
At-least-once network delivery may retry an ambiguously accepted send; stable
Android tags/collapse IDs replace duplicate event banners. Provider acceptance
and receipt success do not themselves prove user-observed notification delivery.

### Scenario: Seen means displayed, not merely fetched

Given a currently authorized participant opens a current chat
When incoming messages are actually visible while the chat and app/tab are focused
Then the client acknowledges through the highest visible message's bounded sequence
And the database validates that sequence belongs to this exact conversation
And its monotonic receipt advances only after an authorized successful command
And the other participant sees Seen only from that saved cursor
And requests, prefetch, queues, hidden/closed chats, background apps and merely
downloaded older history do not create a receipt or an agent-joined claim.

Legacy Support read timestamps are retained but do not prove the new receipt.
Preserve message IDs, bodies, sender identity, files and the existing historical
order. New messages use serialized conversation order so equal timestamps or
concurrent request start times cannot reorder the read cursor. UUID history links
remain valid and resolve to the same retained message.
Empty chats can record a real opening without acknowledging an invented message.

### Scenario: explicit read is bounded and secure

Given a forged actor, expired guest capability, inactive member, wrong team,
unrelated conversation, foreign/nonexistent sequence or stale assignment
When they request receipts, alerts or an acknowledgement
Then current persisted authority rejects the request without message/contact data
And acknowledgement cannot jump past the current transcript or move backwards
And duplicate/reordered acknowledgements are idempotent
And assignment/read/message races preserve truthful cursors and existing history.

Browser roles receive no direct table, trigger or definer-command access. Guest
authority remains the existing exact signed conversation capability; staff authority
comes from verified current identity and independent Support/Brokerage permissions.

### Scenario: assignment and actual joining are distinct

Given a request is assigned to an active team member
When the customer receives the authorized assignment state
Then it can alert them that a team member is assigned
And a separate joined state is recorded only when that assigned staff member opens
the current chat visibly
And reassignment revokes the old agent and requires the new agent to join
And joined/Seen does not promise the staff member remains online or will reply soon.

### Scenario: unread messages are separate from unanswered work

Given a new incoming message is saved
When its authorized recipient has not acknowledged seeing it
Then the chat and contextual alert control show an unread count
And an outgoing reply does not automatically acknowledge hidden incoming messages
And reading without replying clears unread while awaiting-reply work can remain
And a new assignee has their own unread position for this assignment
And the previous team receipt remains truthful for the customer without clearing
the new worker’s unread count or joined state
And browser/mobile read state agrees after refresh and history navigation.

### Scenario: team and customer alerts stay relevant

Given the participant is using the app/site, including a signed-in provider
browsing the public Marketplace
When new waiting work, an assignment, a new unread reply, a real join or a relevant
chat-ended/resolved change arrives
Then a contextual alert opens the authorized chat or its own team's waiting queue
And initial login/reload does not ring repeatedly for old work
And duplicate polling, retries and receipt changes do not create duplicate sounds
And inactive/stale/cross-team recipients receive no private notification details
And a large waiting backlog cannot crowd the current worker’s unread/assigned
work out of the bounded feed; totals still cover the whole authorized scope
And message event time reflects actual messages, not only assignment/status dates
And lock-screen/system copy contains no message, phone, email or route by default.

### Scenario: notification permission or transport fails

Given sound/system delivery is disabled, denied, unsupported or temporarily failing
When a chat event arrives
Then unread state and in-app alerts still work
And permission is requested only through a deliberate user control
And messages, drafts, assignment, ending and read acknowledgement keep working
And no background/closed-app guarantee is claimed without installed/tested push.

## Verification and operations

## October 8 extension: saved handover and browser delivery

Given unloading has proof and the verified shipment owner approves it
When the existing guarded command commits completion
Then the currently authorized assigned driver receives a retained update on web
and mobile that unloading was approved and Tracking is completed
And there is no invented second completion action or false approval for a staff
release/cancellation
And a staff-approved handover is explicitly attributed to team review
And notification failure cannot roll back completion or resume location tracking.

Given an active driver requests their updates
When the feed is fetched or a notification is dismissed
Then only their currently authorized assigned shipments are projected, without
owner email, route, proof or location
And fetching does not mark an update seen
And opening its alert explicitly acknowledges that exact saved approval
And duplicate acknowledgements are idempotent; foreign/unapproved/stale targets,
inactive drivers and staff/mobile accounts are denied by current server authority.

Given a staff member, provider or guest deliberately enables browser alerts
When Notifications permission is granted and the site remains running
Then relevant new chat and handover changes can use system notifications even
while another tab has focus, with generic private copy and safe authorized links
And duplicate delivery across tabs is suppressed when the browser supports locks
And denied permission or service-worker/audio failure leaves in-app updates usable
And alert dismissal/click never acknowledges chat messages or fabricates Seen
And permission changes and sign-out stop delivery and clear that identity's alerts.

This is browser Notifications delivery from an open site, not Web Push to a closed
browser. Native foreground updates are included; closed-phone delivery, FCM/APNs
credentials and physical-device evidence remain a separately configured rollout.
No service-worker fetch handler, offline cache, Realtime publication or admin mobile
screen is introduced. Migration 126 adds only private driver approval acknowledgements
and bounded service commands; 117's approval command/history remain immutable.

Plan: focused SQL authorization/cursor/race regressions; shared alert/read-policy
tests; actual local two-browser and Expo/web customer/staff workflows; unread
receipt, hidden/background/history, dedupe/retry and file/history preservation.
NR-01/02/03/08/09/10/13 apply. Record evidence in TRACEABILITY and
MOBILE_IMPLEMENTATION; exact provider/device delivery and publication remain pending.
The existing-chat foundation is implemented and focused-tested locally.

Tests: chat/workflow author owns `tests/chat-read-alerts.test.mjs`,
`tests/mobile-support.test.mjs`, `tests/provider-access-health.test.mjs`,
`tests/sql/chat-read-receipts.sql` and the actual local Support/Brokerage browser
round trip in `scripts/verify-chat-roundtrips-local.mjs` (`--support-only`,
`--brokerage-only`, `--receipts-only`, `--public-receipts-only`), concurrent command checks in
`scripts/verify-chat-read-concurrency-local.mjs`, and the five-language narrow
preview/audio check `scripts/verify-chat-alert-layouts-local.mjs`. These require real local commands and
saved-state inspection; transport-failure injection must be identified separately.

Primary platform guidance: [browser notification permission and mobile service-worker
delivery](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API/Using_the_Notifications_API),
[audio user-gesture restrictions](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay),
[Expo SDK 57 notifications](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/).
These boundaries guide delivery; they do not establish completed push setup.

October 8 acceptance is owned by `tests/handover-browser-alerts.test.mjs`,
`tests/sql/driver-handover-alerts.sql` and
`scripts/verify-driver-browser-alerts-local.mjs`. The browser delivery check uses
an isolated current Chromium headless context with automation-granted permission, actual
service-worker notification records and exact disposable local fixtures. It is
not evidence of a physical phone notification or an OS banner seen by the owner.
## Capacity review notifications and email

Given a committed Loading event for a published vehicle, the current Capacity
publisher sees a task in Updates even with browser or Android permission off.
An opted-in browser with Loadgistic open can deliver the task through its worker.
New Android installations opt into the Capacity event when they register. The
existing Expo and Firebase path rechecks the task and recipient before sending.
The message contains generic copy and opens the authorized vehicle. Opening it
leaves the task available until Capacity is confirmed or withdrawn.

Use email for verified account access, explicit invitations and Tracking access,
and the completed shipment record. These messages reach people who may be away
from the app. Keep routine driver status, Capacity reviews, staff queue changes,
and location updates in Updates. Do not send a second copy of existing invitations.

## Partner agreements in Updates

Clients requesting agreement tasks receive the latest actionable incoming
offer and open work-hours review for an eligible manager, scoped to the
current account. Exclude withdrawn, expired, out-of-scope and hidden
example relationships. Resolve the current partner permissions again on
open. The alert carries no GPS fix, tracking code or staff note.
Clients using the earlier task request retain the original response.
Verify task selection in tests/sql/agreement-continuity.sql and the HTTP
boundary in tests/task-alert-server.test.mjs.
