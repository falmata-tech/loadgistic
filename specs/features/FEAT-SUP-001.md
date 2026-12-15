---
id: FEAT-SUP-001
title: Transport-provider support inbox
related_ids: [BASE-FE-001, BASE-BE-001, FEAT-IAM-001, FEAT-ADM-001, FEAT-GST-001, BASE-DEP-001]
problem: Members need simple in-app help while platform owners need bounded assignment, scoped support-agent access, and accountable resolution without per-agent fees or a second operational platform.
behavior: Loadgistic presents signed-in Support as a simple New chat, Continue chat, and Past chats workflow; stores authoritative conversations, messages and private optional reply attachments; lets either participant end an owned chat; routes one open conversation to the least-loaded available support agent within an explicit limit; and keeps support authority separate from platform administration. New member conversations and replies require TRANSPORTER or DRIVER, including company and self-managed drivers. FEAT-GST-001 retains historical guest conversations for authorized read-only guest access and staff closure; no new public chat is accepted.
contracts: [SupportConversation, SupportMessage, SupportCategory, SupportAgentState, SupportQueueAssignment, SupportAccessPolicy, SupportAudit]
observability: [support_conversation_created, support_message_sent, support_conversation_assigned, support_conversation_claimed, support_conversation_closed, support_agent_availability_changed, support_assignment_capacity_reached, denied_support_access]
rollout: Use actor-scoped Supabase PostgreSQL commands in local development, Preview, and Production with visibility-aware bounded refreshes and message/query windows; durable database records remain authoritative so authorized Realtime notifications can be enabled without changing ownership, and managed failure never falls back to SQLite.
---

## November 17 account-only Support

Given an active registered shipper, broker workspace member or Transport Provider, when they send a message through web or Expo, then open or resume their own conversation. The account can receive a reply alert, open its attachments, close the chat and revisit history. A new conversation started in a business workspace requires that current membership. After losing workspace access, the person can contact Support about their own account. Workspace messages and attachments remain protected.

Given eligible available Support staff, when a conversation enters the queue, then assign the agent with the lowest open-chat count, regardless of how many chats are open. Break ties by oldest assignment, then agent ID. When all eligible staff are unavailable, keep the conversation waiting. Staff access follows assignment. Admins oversee the queue and agent settings. On rollout, any existing waiting member chats are offered to available agents in arrival order.

Given a signed-out visitor, when they open a saved help URL, present a recovery code or use an old cookie, then disclose no messages, attachments or updates and allow no mutation. Staff retain authorized access to historical records. Keep assignment and message events, deploy server permissions before clients and keep historical guest recovery closed on rollback. Linked contracts include FEAT-IAM-001 and BASE-BE-001.

# Transport Provider support inbox

### Private attachment delivery and uncertain uploads

Member and retained historical staff attachment readers recheck the same actor,
conversation and attachment after Storage responds. Reassignment, lost access,
replacement or a failed authorization read cannot release previously fetched
bytes. Historical staff reply uploads preserve their private object if the
database commit response is lost. Only an explicit database rollback permits
cleanup of the new object, and the application does not retry that write.

### Scenario: every retained message remains reachable

Given an authorized member or staff actor opens a conversation with more than 50 messages\
When Older messages is selected\
Then a bounded preceding window is shown in chronological order with a Latest messages action\
And a conversation-scoped message cursor orders equal timestamps by message ID\
And new replies do not shift or duplicate the historical window\
And historical reads do not mark unseen current messages as read or refresh back to the latest window\
And missing, malformed, or cross-conversation cursors fail without disclosing another conversation\
And every request repeats current authorization, including closed conversations.

Implementation: additive service-only history RPCs, a 50-message window, shared
history navigation on member/staff pages, and bounded public-chat history state.
Verify with `tests/support-history.test.mjs`, rollback SQL
`tests/sql/support-history.sql` and `tests/e2e/support-history.spec.ts`.
This history checkpoint adds no push transport or retention-policy change.
Member reply attachments are specified separately below.

### Scenario: authenticated member requests help

Given an active signed-in Fleet Transporter, owner-operator, self-managed Driver or company Driver has no open support conversation\
When the member selects a short help category and starts a conversation\
Then one open conversation owned by that user is created\
And the first message is stored with a bounded body\
And the conversation is assigned to the least-loaded available agent when capacity exists\
And the redirect immediately renders that stored message inside the member's active chat\
And no shipment, tracking, verification, location, or payment record is copied into chat automatically.

Given a member's new-chat request loses its response, times out, conflicts or
returns an unusable acknowledgment, the app keeps the drafted message and
requires an authorized Support read before another Send. A failed read keeps
that checkpoint. A successful read shows an existing active conversation when
one was created; otherwise the same draft becomes available for a deliberate
retry. An acknowledged creation opens only its validated conversation ID.
The native component regression and actual Expo interrupted-response replay
record write counts separately from the read and visible navigation outcomes.

### Scenario: ask for GPS setup from the fleet

Given an active Transport Provider opens GPS devices on web or Expo
When they choose Ask Support to add GPS
Then Support opens a new request with GPS device setup selected
And the member enters their own message before it is sent
And staff see GPS device setup as the conversation topic in their queue
And if the member already has an active conversation, Support shows it instead
of silently creating another request.

### Scenario: ask for help from an authorized Tracking record

Given a registered member can read a shipment or Tracking session in their current scope\
When they choose Ask Support about this shipment and send their own message\
Then Support records the selected shipment reference with the conversation and sets the Shipment & tracking topic\
And the member or assigned Support agent sees its reference and current status without sharing a code, route, location, proof or access link\
And only staff whose Operations permission is current can open the shipment record\
And forged, revoked or cross-workspace contexts cannot be attached\
And the assigned Transport Provider can ask about a Tracking interruption on a broker-created shipment through their own Support scope\
And help for an owned personal Tracking record stays in the customer's personal Support scope even if a business workspace is selected\
And an existing open conversation stays available instead of silently changing its context.

Given a staff member may close a conversation\
When they close it with a short customer-facing outcome or next step\
Then the closed transcript shows that note after refreshing, with the actor and time\
And a customer who ends their own chat retains access to its read-only messages\
And a historical conversation without a note still shows its saved closed state.

Migration 328 adds private case context and keeps the existing queue, message history and lifecycle contracts. Apply the migration before the new web/native clients. Rolling back the clients preserves the context and closure notes. The new RPCs deny browser execution. Verify FEAT-SEC-001 NR-10 and FEAT-SUP-001 with `tests/sql/support-tracking-context.sql` and `tests/e2e/support-tracking-context.spec.ts`.

### Scenario: support agents receive bounded work

Given multiple available customer-service agents and queued conversations\
When automatic assignment runs\
Then each new conversation goes to the eligible agent with the fewest open chats\
And closing a conversation reduces that agent’s workload\
And making an agent available drains waiting conversations in FIFO order\
And equal-load agents are selected by the oldest assignment time\
And assignment, claim, availability, and closure remain visible in the support audit trail.

### Scenario: customer and agent reads are scoped

Given a support conversation exists\
When its customer, assigned support agent, or administrator opens it\
Then the latest bounded message window, safe participant identity and explicitly linked case context are returned\
And an unrelated customer or unassigned support agent receives no conversation\
And no account phone, password, tracking code, exact location, or private document is projected.

### Scenario: member conversations remain easy to find

Given a member has an active conversation and any number of closed conversations\
When the member opens Support or pages through conversation history\
Then the active conversation is fetched independently of the bounded history page\
And it cannot be hidden by a newer closed conversation or pagination\
And Support first shows one clear Continue chat action plus a separate bounded Past chats list\
And an owner may end the active chat so New chat becomes available immediately\
And when no active chat exists, New chat remains visible even when closed history exists\
And each history row shows status, update time, message count, and a short latest-message preview\
And selecting an owned closed conversation opens its read-only message history\
And the back action restores the past-chat page after opening a thread or paging its messages\
And on mobile, Back to past chats restores the selected history page while the new-chat shortcut opens Support home\
And web draft text and selected reply files remain available after a confirmed rejection\
And an unconfirmed send requires an authorized read of the current chat before resuming the draft\
And the member can open the authorized conversation in a separate tab while the original draft remains available\
And the interface reports a send as confirmed only after an acknowledged response for that send\
And another member's conversation remains inaccessible.

### Scenario: administrators distinguish an empty filter from an empty inbox

Given an administrator opens a conversation queue filter\
When the selected queue is empty\
Then the empty state distinguishes an empty queue from an empty Support inbox using the counts for the other filters.

### Scenario: support authority is not administration

Given a staff user has only the Support responsibility\
When they request billing, Operations, customer account administration or Brokerage\
Then access is denied unless an administrator separately enabled that responsibility\
And adding Featured does not revoke any independently assigned permission.

### Scenario: message and lifecycle mutations remain strict

Given an open support conversation\
When the owning customer or assigned agent sends a non-empty message\
Then the body is length bounded, rate limited, stored once, and updates unread state\
And the owning member, assigned agent, or administrator may close it\
And closed conversations reject new messages\
And denied mutations write no success audit.

### Scenario: administrator triages support work

Given support conversations exist in Waiting, Open, and Closed states\
When an administrator opens Customer Support\
Then status tabs filter a bounded server page of safe conversation summaries\
And each row shows the customer workspace, topic, latest message preview, update time, assigned agent, and state\
And agent availability and permissions remain managed separately from the conversation queue.

### Scenario: waiting work can be claimed

Given no eligible agent was available when a member opened a conversation\
When an available support agent claims the oldest waiting conversation\
Then assignment is atomic\
And another agent cannot claim the same conversation\
And the member sees the assigned agent name after refresh.

Given a waiting conversation cannot yet be opened by the current staff actor\
When its queue row is rendered\
Then the conversation identity is plain content rather than a link to `#` or another dead destination\
And only an authorized Claim action is presented\
And an Open action appears only when the actor can actually open the conversation detail.

Given a Waiting row uses plain identity content instead of an Open link\
When the queue is viewed on a phone or desktop\
Then its avatar and customer identity retain the same aligned layout as linked
conversation rows, with initials centered inside the avatar.

Given several member conversations are waiting, including equal creation times
or a later queue page\
When a staff member opens Waiting\
Then Claim is offered only for the exact oldest conversation accepted by the
current database command, while the agent is available and below their shared
staff availability\
And displayed row order alone is not treated as authority to claim\
And the database repeats these checks when the action is submitted.

October14 WEB-MOB-032: local144 adds authoritative `can_claim` and aligns equal-time
ordering with the unchanged command. Fresh backup/restore, SQL regression and
exact rollback pass. The installed local function retains permissions, shared
workload checks and command-time revalidation; the matching UI passes four actual
component checks and both genuine desktop/phone workflows in
`tests/e2e/support-waiting-claim.spec.ts`: paused/full agents, tied FIFO, later pages,
forged later claims, one persisted first claim/event/audit, the next eligible row
and revoked permission. Exact synthetic cleanup passes. Receipt:
`.local/internal-workflows-20261014/support-fifo-actual-runner.json`.
No client-side first-row guess or direct-table authorization substitute is used;
owner visual acceptance and hosted rollout remain separate.

### Scenario: compact refresh preserves performance

Given a customer or agent keeps one conversation open\
When the page is visible\
Then it refreshes at a bounded interval\
And pauses refresh while hidden\
And each response contains at most 50 recent messages\
And queue and history lists use server pagination and supporting indexes.

### Scenario: managed Support is actor scoped and durable

Given local development, Preview, or Production uses the managed runtime\
When a member, assigned Support actor, or administrator reads or changes Support state\
Then the active application route uses the dedicated Support port and Supabase PostgreSQL\
And PostgreSQL repeats active-role, ownership, assignment, Support-permission, availability, open-state, message-limit, and terminal-state checks\
And member history, staff queues, conversations, messages, and team lists are bounded independently\
And assignment or requeue decisions are atomic across member and Assisted matching conversations\
And browser roles cannot execute the service-only actor commands directly\
And managed failure never falls back to SQLite.

## Contract ownership

### Scenario: team creation authorizes before external identity creation

Given a caller requests creation of a Support team member\
When the caller is missing, inactive, not an administrator, or cannot be verified against current persisted authority\
Then no Supabase Auth identity is created or deleted\
And authorization failure is returned before any external mutation\
And the database command independently repeats the administrator check on successful requests.

- Pages: `/app/support`, `/support`, `/support/[id]`, `/admin/support`
- Application services: dedicated managed Support application port
- Inbound adapters: `/api/support/*` and `/api/admin/support-agents`
- Persistence adapter: actor-scoped Supabase PostgreSQL commands extending migration `008`
- Tests: managed Support contract and live Supabase verifier, domain authorization/routing, E2E customer/agent flow, and desktop/mobile UI audit

Team-creation repair evidence: `tests/team-authorization.test.mjs` verifies
persisted active administrator authority and its position before external Auth
creation. Existing SQL denial remains mandatory; no new schema or provider is
introduced. Do not roll back to late authorization while team creation is enabled.

## Private member reply attachments (verified locally)

Given an active member owns an open Support conversation, or current assigned
Support staff with Support permission or an administrator can reply\
When they send a required non-empty message with one optional JPEG, PNG, WebP
or PDF of at most the configured four-MiB ceiling\
Then the server checks current conversation permission before any Storage write\
And the file passes existing private quarantine/inspection checks\
And the message and its attachment become visible atomically after upload\
And permission, assignment, open-state and rate limits are rechecked at commit.

Given an attached message exists in recent or older history, including a closed chat\
When a current permitted participant follows its download link\
Then the server reauthorizes the conversation and exact attachment on every read\
And serves the file as a no-store, nosniff download\
And another member, unassigned/reassigned/inactive staff or anonymous visitor
cannot read the bytes or private Storage path\
And message projections contain only the attachment ID and safe display metadata.

Given Storage, inspection or message attachment fails or a response is ambiguous\
When cleanup runs\
Then an already attached file is never deleted speculatively\
And reserved unfinished uploads remain registered until failed/stale cleanup\
And unacknowledged Storage writes retain a one-hour grace period before cleanup\
And cleanup claims at most 20 unattached objects with retryable deletion state\
And metadata is removed only after object deletion succeeds\
And closed chat history retains attached files; no retention policy is changed.

Contracts: additive migration 089, service-only reservation/commit/read/cleanup
RPCs and private `support-attachment/member-support/` objects. Browser table/RPC
access remains denied. Message audits contain no file path/name/body. Rollout
requires 089 before UI/worker publication; UI rollback retains metadata and
cleanup. Future conversation/account deletion must explicitly drain files first.
No new vendor, bucket or push transport. Tests: `tests/support-attachments.test.mjs`,
`tests/sql/support-attachments.sql`, `tests/e2e/support-attachments.spec.ts`.

Local evidence: five input/cleanup tests, rollback SQL authorization/lifecycle
checks, and desktop/phone browser uploads and byte-verified downloads passed.
Invalid signatures create no message and retain retryable grace-period metadata
until cleanup succeeds; assigned staff,
reassignment denial, cross-conversation/member/anonymous denial and closed older
history were exercised against local Auth/PostgreSQL/Storage. Six screenshots
are retained under `artifacts/support-attachments-2026-09-14/`; owner visual
approval and hosted rollout are not claimed. Final gates: BUILD_VERIFICATION.

## Incremental polling (verified locally; hosted rollout separate)

Given a visible current conversation or staff queue is polling\
When its authorized state has not changed\
Then a lightweight revision request returns HTTP 304 without transcript or page refresh\
And current membership, assignment, permission or guest digest is checked before the revision comparison\
And a changed message, assignment, closure or queue state triggers a bounded fresh projection\
And read receipts alone do not cause repeated full transcript refreshes\
And requests do not overlap, hidden tabs and older history pause, and failures back off\
And a failed or denied request never reports a successful unchanged state or clears a draft.

The selected F05 transport is incremental polling, as permitted by the audit;
no Realtime channel or new provider is required. Migration 094 introduces a
service-only conversation revision port. Rollout requires it before clients;
rollback restores polling without changing messages or attachments. SQL denial,
conditional HTTP, visibility/backoff and browser draft tests remain required.

## Private transport request inbox

FEAT-TRQ-001 provides the separate Brokerage queue for administrators and
explicitly permitted, assigned Transport agents. It retains private phone
follow-up and referral notes separately from provider Support conversations,
assignment limits and email delivery. Visitor live conversations follow that
spec; retiring public general Support does not retire Brokerage messaging.

Brokerage permissions and transport request ownership are independent of Support;
see FEAT-TRQ-001. Staff shells must receive their persisted permissions, and a
brokerage-only login opens Brokerage rather than an unauthorized Support page.

### Scenario: staff setup remains usable on phones

Given an administrator opens Add member on a phone\
When they select Support or Brokerage and scroll the form\
Then Create member stays above fixed navigation and is reachable with a normal tap.

### Scenario: retained-guest assignment waits for client readiness

Given an administrator opens a retained guest conversation while client scripts
are still loading\
When its assignment form first appears\
Then both the assignee selection and Save assignment are disabled until handlers
attach\
And the first enabled selection is sent with the observed prior assignee and
persists through the existing authorized assignment command\
And background refresh does not replace an unsaved selection or silently adopt a
new concurrency value.

Evidence: `tests/support-staff-readiness.test.mjs` exercises the actual component
before/after effects and its submit handler. The real delayed-script assignment
workflow is in `tests/e2e/support-staff-readiness.spec.ts`; it uses only an exact
synthetic retained conversation and staff identity. Local focused verification
is distinct from owner visual approval and hosted rollout.

Featured is a separate default-off team responsibility (FEAT-FTR-001, migration
106). Admin creation/edit forms persist it and log the grant/revocation. A
Featured-only member signs in to Featured, with no Support/Brokerage or other
administrative access. Negative SQL and real browser grant/revoke checks are in
`tests/sql/featured-team-permission.sql` and
`tests/e2e/featured-team-permission.spec.ts`.


### Provider-only live support — owner policy, 2026-09-24 (supersedes public chat)

Given a public visitor (including a returning browser with an old chat session)
When they browse or request assistance
Then Arrange transport opens the separate Brokerage conversation under
FEAT-TRQ-001, while no general Help launcher or internal Support switch is offered.
Public general Support creation and guest Support replies are denied before uploads/email, including
stale clients and direct API/database commands. Existing private transcripts and
attachments remain accessible with their original authorization; no history is deleted.
Staff may finish/close existing records without accepting new guest messages.

Given an active transport company user, company driver or self-managed owner-driver
When they open dashboard Support
Then existing live conversations, attachments, staff assignment and history work.
New member conversations/replies require TRANSPORTER or DRIVER; staff retain their
existing scoped permissions. SHIPPER/RECEIVER and anonymous users cannot bypass
this through member endpoints. Database commands enforce the same actor scope.

Migration 108 changes commands only, preserving tables, records, assignments and
ACLs. Apply locally first; retain protected function definitions for reviewed rollback.
Full gates and hosted changes follow owner visual approval and release authorization.


### Scenario: providers can find support with limited plan access

Given an active transport provider has no current plan or limited billing access
When they open their dashboard on a phone or desktop
Then Support remains available in navigation and the More menu
And they can start or continue the same authorized support conversation
And this does not unlock paid capacity, fleet or shipment actions.
Tests: `tests/e2e/provider-support.spec.ts` enters Support from limited dashboard navigation.


## Chat alert/read-receipt extension — October 7 (planned locally)

FEAT-NOT-001 controls existing-chat unread alerts, explicit visible-message Seen
cursors and actual assigned-agent joining. Fetching, prefetch/history or a hidden
screen is not a new read receipt; old Support timestamps remain historical only.
Keep Support/Brokerage scopes, guest capabilities, private files and staff-web-only
access unchanged. Sound/system delivery is opt-in; closed-app push is not implied
by polling. Local implementation/permission/device evidence and owner visual
approval are required before publication.

### Scenario: a visible web reply becomes Seen after a covering dialog closes

Given a focused member Support chat has an intersecting reply covered by a
consent or Updates dialog, and its saved cursor has not reached that reply\
When the dialog closes without a new intersection, scroll or focus event\
And the existing bounded receipt poll returns an authorized HTTP200 or304\
Then the client rechecks current geometry and occlusion and acknowledges only
the actually displayed sequence with its current assignment frame\
And a still-covered reply, hidden or unfocused page, or HTTP403 response never
advances Seen\
And no extra polling, optimistic acknowledgement or unconditional mark-read is
introduced. FEAT-NOT-001 / ADR-077 remain the receipt authority contract.

October14 regression: the actual public-provider Updates/consent flow reached a
visible reply but failed to save Seen before the repair. The no-event component
case fails before and passes after; four actual-component cases plus nine
receipt-policy tests pass, including occluded/hidden/unfocused/403 negatives.
The exact public browser flow now passes real consent, no-private-body Updates,
visible-message Seen and revoked-permission reload, with checked fixture cleanup.
Evidence: `.local/internal-chat-audit-20261014/web-visibility-component-red-green.json`
and `.local/internal-chat-audit-20261014/public-receipts-only/sanitized-receipt.json`.
This is verified locally; production promotion remains separate.
