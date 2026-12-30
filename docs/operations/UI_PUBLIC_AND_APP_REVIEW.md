# Public web and Expo workflow review

Reviewed 25 December 2026. This is a source review of the local candidate. The route inventory includes 14 Expo marketplace entries, 28 Expo workspace entries and 28 Next.js pages outside `/app`, `/admin` and `/support`. Counts include redirects, aliases and routes that require a session. The review follows selected tasks through their shared components and navigation. It does not establish visual parity, device behavior or live account access for every entry.

Expo paths below start at `apps/mobile/src`. Web paths start at `src`. Public web coverage focuses on entry, setup and recovery outside the maps.

## Changes in this candidate

| Person and task | Finding and change | Check |
| --- | --- | --- |
| Guest logistics team opening Dispatch on Expo | The header and More could start different account flows. Both now use `/account?from=capacity` in the private view of `/`. This preserves the team-specific guidance and signup choice in `screens/account.tsx`. | Compare both links with a normal guest page and a signed-in account awaiting setup in `components/navigation-shell.tsx`. |
| Guest opening a transporter, shared vehicle or logistics provider | A generic Sign in could bypass the page's return destination. The web logistics profile now follows the transporter gate's existing `PublicHeader` behavior. Expo uses `components/profile-sign-in.tsx` to hide generic actions while the gate has focus. The existing page action keeps the profile or vehicle destination. | Check `/providers/[handle]`, `/for-transporters/logistics-providers/[handle]`, `screens/transporter.tsx` and `screens/logistics-provider.tsx`. Leaving the gate restores navigation. Examples and failed reads retain normal guest navigation. Example connections must omit the example target. |

Focused unit checks passed in Expo's `provider-home-entry` and `public-card-presentation` suites and the web `web-personal-identity`, `provider-owner-presentation` and `web-workspace-navigation` suites. The changes leave authentication, authorization and return rules intact.

## Remaining findings

| Person and task | Source evidence | Recommended follow-up |
| --- | --- | --- |
| Transporter, driver or logistics team editing an account or shipment | Expo's `components/navigation-shell.tsx` can show route Back alongside the task Back in `screens/account-settings.tsx`, `business-account.tsx`, `shipment-detail.tsx` and `shipment-manage.tsx`. Route Back uses history. Task Back can close one panel or wait for a save. | Give the focused task control of Back. Compare the header, task control and Android Back with an unsaved edit, a pending save and a direct link. Check draft retention before combining the handlers. |
| Member returning to a support conversation | `screens/support-chat.tsx` has a history-aware Back to past chats, shell Back and a closed-thread link to Support home. Only the history link explicitly carries the page number. | Keep starting a new chat distinct from returning to history. Verify that opening page two, reading a closed thread and going back restores page two. |
| Guest verifying an email or choosing a workspace | Web `/login` and `/signup` use “Six-digit code” and “Continue”. Expo `screens/account.tsx` uses “Sign-in code” and “Sign in” even during signup. Both clients list logistics first before verification and transporter first when the verified choice is shown. | Share verification labels and choice ordering across both states. Keep the existing invite and setup redirects. Check changing email and resuming a business invitation. |
| Verified driver or new workspace owner completing setup | Web `/apply` hides guest sign-in. `/username`, `/join-fleet` and `/workspaces` check identity separately, then use a default `PublicHeader`. Its `lib/auth.ts` lookup can return no user for an inactive or limited account. | Test an invited driver and a verified account awaiting setup for conflicting “Signed in as” and “Sign in” cues. Use the verified setup state for the header if reproduced. |
| Invited partner opening a connection request | `components/partner-invite-landing.tsx` and Expo `screens/partner-invite.tsx` use `from=partner-invite`. The generic Sign in in navigation omits this context. | Check that both paths restore a pending invitation after email verification and workspace choice. Keep invitation tokens out of navigation URLs. |
| Logistics member finding partners | Web `components/site-navigation.ts` shows Manage partners for business customers. Expo `navigation/destinations.ts` and `screens/network.tsx` exclude receiver workspaces and require capacity or team permission. Web `app/app/network/page.tsx` checks some actions separately. | Compare receiver, tracking-only and team-only memberships. Establish which roles may browse partners before aligning navigation. Visibility alone cannot establish authorization. |
| Guest seeking support or tracking a shipment | On web `/help` and `/track`, the header goes to `/login`. Body actions carry `from=support` or `from=tracking`. In `lib/auth-flow.js` the support destination varies by role and tracking depends on role or permission. | Left unchanged because general account access and task return can serve different purposes. Distinguish the support action by name and test eligible, limited and staff accounts before merging destinations. |
| Recipient opening an incomplete tracking link | Web `/track` offers recovery and account tracking. Expo `screens/visitor-shipment.tsx` reuses the recovery in `visitor-tracking.tsx` with “Open Loadgistic”. Valid private links use their own code flow. | Align instructions for requesting a new link and code. Keep guest unlock independent of account sign-in and check expired links on both clients. |

## Shared Expo controls

- `components/action-link.tsx` and `components/workspace-task.tsx` now use `WorkspaceActionContent` for icon spacing, title, optional detail and chevron. The outer control keeps its link or button semantics. Support chat has a minimum 44-unit return target.
- The initial read failures for Network, business accounts, workspace selection and transporter profiles now offer **Try again** and respect the pending request. After an uncertain write, **Refresh** still checks the saved state before another submission can be made.
- The 320px Expo browser pass checked the header and More paths into Dispatch sign-in and the single contextual sign-in on a gated logistics profile. The corresponding web gate kept its profile destination as well.

For a device pass, start with nested Back behavior and profile focus restoration. Repeat with large text, a longer translation, a direct link and a change of workspace. Record the destination and retained task state as well as the visible controls.
