# Loadgistic notification coverage

Local source review, December 27. Use this with [FEAT-NOT-001](../../specs/features/FEAT-NOT-001.md) and the [Tracking access rules](../../specs/features/FEAT-TRK-001.md). A status shown inside a workspace requires the user to visit it. Updates refers to the signed-in bell. Browser alerts require consent and an open page. Native push requires a registered, supported installation, permission and enabled delivery.

## Who receives each event

| Event and eligible reader | In the app | Open browser | Android push | Email |
| --- | --- | --- | --- | --- |
| Account confirmation, sign-in code or address change for the account holder | Auth screens | — | — | Supabase Auth |
| Fleet driver or logistics team invitation for the named recipient | Invitation workflow | — | — | Claimed invitation with a sign-in destination |
| Support assignment, agent joining, unread reply or closure for the customer | Updates and conversation | Yes | Yes | — |
| Waiting or assigned Support work for authorized staff | Queue and Updates | Yes | — | — |
| Approved unloading for the currently assigned driver | Updates and Tracking | Yes | Yes | — |
| Completed shipment for a registered customer with an eligible delivery record | Tracking | — | — | Completion record with account link |
| Review available capacity after loading for the authorized publisher | Updates and capacity | Yes | Yes, on supported installations | No immediate email |
| Missing or stale capacity, expired plan or incomplete directory coverage for the responsible transporter | Updates | Yes | — | Eligible capacity reminders only, by separate opt-in |
| Tracking interruption under review for current authorized owners and assigned driver | Updates and Tracking | New cases | — | — |
| Incoming shipment request for the eligible transporter or assigned driver with Tracking permission | Updates and Tracking | New requests | — | — |
| Incoming partner request for the transporter owner or selected logistics team manager | Updates and Partners | New requests | — | — |
| New cargo photo request for the driver assigned to the current trip | Updates and capacity | New requests | — | — |
| Partner or shipment decisions | Partners or Tracking | — | — | — |
| Document review, rejection or renewal | Verification workspace and applicable staff queue | — | — | — |
| Routine location, status and trip changes | Relevant map or Tracking record | — | — | — |
| Share a customer Tracking link with a third party | Authorized sender generates the link and separate code | — | — | Sender chooses how to share |

A dash means no dedicated automatic delivery was identified for that event. Some retained email paths support older records. New link-only sessions do not create guest email subscriptions. A partner connection does not grant access to a customer's tracking alerts.

## What the request badge means

Updates gives one entry per pending category. Multiple requests of the same kind count once. Web and mobile read their own authenticated `notifications/tasks` endpoint while active, once a minute per mounted feed. A foreground timeout allows one earlier retry. A newly opened browser starts quietly. New requests can produce generic alerts in a visible tab after permission is granted. The link opens the authorized workspace and leaves the request pending. The entry goes away when no matching task remains on refresh.

The server uses the most recent eligible shipment from the current inbox of up to 50, the latest actionable incoming partner request across all pages, and the latest open photo request for the vehicle the actor drives. Partners places the matching request first, ahead of newer accepted connections and outbound requests. The accepted-only list is unchanged. Hidden examples, unavailable accounts and requests the actor cannot manage do not qualify. The response excludes the requesting team, cargo, vehicle details, route and proof. See `src/lib/task-alert-server.ts` and migrations 231, 303, 338, 343 and 396.

Photo requests follow [FEAT-CSP-001](../../specs/features/FEAT-CSP-001.md). A driver can take a current-trip photo even if capacity editing and Tracking are disabled. For pending requests the server checks the live grant and current trip, then revalidates the actor's active assignment using the same lookup as upload. A fleet owner who can inspect a vehicle only receives the prompt when assigned to drive it. Reassignment, fulfillment and loss of access clear the prompt on refresh. Camera capture and upload still run their own checks.

## Before publishing

1. Check the actual destination with an authorized test account. Repeat after signing out, removing the assignment or revoking the grant. A system notification must never create access, mark a message Seen or approve a handover.
2. For chat, interruptions and incoming requests, start with existing history, enable browser alerts explicitly, create one new event, follow the banner and confirm a repeated poll stays quiet. Switch workspaces, revoke permission and confirm that the bell still works for the active account only.
3. Verify the installed Android app separately with the intended testing account. Check registration, background status, the destination after tapping, permission withdrawal, token rotation and sign-out. Check both the provider ticket and receipt. Neither proves a banner appeared on the device.
4. Use local Mailpit first. Verify the invitation or completion recipient, language, link and saved result. Keep the approval and its email queue separate if the mail service fails. A missing response to a recorded send can still allow a later retry.
5. Check the scheduled function and worker summaries. The schedule in `netlify/functions/native-push.mjs` runs every minute. It dispatches access email retry every other minute and managed operations every 15 minutes. Push and continuity each have an enablement flag. This review did not inspect hosted settings.

## Implementation and remaining work

- `src/lib/native-push-worker.js` isolates invalid tokens, context mismatches and invalid receipt IDs by claim. Other messages retain their matching tickets. The database rechecks current eligibility and applies bounded retries. See migrations 128, 166, 250 and 342.
- `src/lib/email-delivery.js` records a single send outcome per leased row. A failed write reports `SHIPMENT_EMAIL_RECORD_FAILED` after the other recipients have been processed. The provider status route returns the committed result without waiting for SMTP.
- `src/lib/handover-alert-server.ts` and migrations 250 and 273 govern capacity alerts and separately opted-in reminders. Migration 321 scopes interruption receipts. Email reminders exclude directory-only issues and check inactivity, prior sends and consent before delivery.
- Shipment and partner decisions and document corrections still need a scoped list of recent decisions and a way to acknowledge them. Avoid polling the full verification center, which can include historical review records and documents. Background delivery for requests or new events would need an outbox migration, an installation capability check, recipient and assignment checks immediately before delivery, and supported destinations on installed clients. Never send routine location updates, exact coordinates, proof or cargo details to a lock screen.
- Server test evidence includes `tests/native-push.test.mjs`, `tests/tracking-approval-notification.test.mjs`, `tests/tracking-sharing-email.test.mjs` and `tests/task-alert-server.test.mjs`. These use isolated ports. The rollback-only integration check in `tests/sql/pending-partner-task.sql` covers page boundaries, example visibility, scope and grants. No external message was sent during this review.
