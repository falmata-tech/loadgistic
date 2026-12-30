---
id: BASE-FE-001
title: Frontend interaction and presentation base
related_ids: [BASE-BE-001, BASE-DEP-001]
problem: Users need a consistent, accessible, mobile-first interface over authorized server behavior.
behavior: Server-rendered pages and progressively enhanced forms expose only actions available to the current role and record scope.
contracts: [PageViewModel, MutationForm, FlashResult, AuthenticatedNavigation]
observability: [route_status, mutation_result, server_error_log]
rollout: Validate responsive and role-based E2E paths before releasing changed screens.
---

# Frontend base specification

## Principles

- Use Next.js App Router server components by default.
- Keep mobile-first flows short and preserve usable HTML without client-side state.
- Render actual record data or verified inputs; never invent metrics.
- Use ETB or Quote Requested and never add USD marketplace framing.
- Hide actions the user cannot perform, while retaining server-side authorization as the authority.
- Pair member-facing task titles and commands with familiar icons and short labels.
- Keep primary touch targets at least 44 CSS pixels on narrow viewports.
- Retain prose only for material rules, privacy, consequences, or necessary freight terminology.

## Base scenarios

### Scenario: visitors find the workspace for their role

Given a signed-out visitor opens a public page\
When they use the site navigation\
Then For Logistics Providers opens transporter discovery and the example Dispatch Vehicles view\
And For Transporters opens the public transporter workspace preview\
And Track a shipment remains available in the secondary navigation, under More on a phone\
And shared tracking links and signed-in role navigation use their existing destinations.

### Scenario: authorized form mutation

Given an authenticated user can perform a documented command\
When the user submits the matching form\
Then the route handler invokes the application service\
And the user sees a success or safe domain error message.

### Scenario: narrow viewport

Given a supported page is viewed at a mobile viewport\
When navigation and primary actions render\
Then the primary workflow remains visible and operable without horizontal scrolling.

### Scenario: detail navigation remains reversible

Given an authenticated member opens a truck, capacity, Tracking, or provider-profile detail\
When the detail page renders\
Then a Back control returns to the most recent in-workspace page when one is known\
And a direct deep link uses the Truck Market, Fleet, Tracking, or public transporter microsite as its fallback\
And the control remains available on desktop and mobile without replacing primary navigation.

## Contract details

`PageViewModel` contains only authorized, display-safe fields. `MutationForm` maps one user intent to one server command. `FlashResult` exposes a non-sensitive success or error message. `AuthenticatedNavigation` derives links from the current role.

## Required verification

- `tests/e2e/smoke.spec.ts`
- Feature-specific browser scenarios for changed workflows
- `npm run typecheck`
- `npm run build`

## Signed-out transporter workspace

The **For Transporters** destination at `/for-transporters` shows a read-only
workspace preview for Multi Fleet Operators, Single Owner Operators and
Self-Managed Drivers. Visitors can select the account type, inspect vehicles,
drivers and GPS assignments where applicable, and open route and location
signals using the shared Capacity map. The partner panel shows separately
what is connected and which connections can see each example vehicle. One
exclusive recipient and several ordinary shares are distinct saved states.

Preview assets are a public illustration and use no production accounts,
contacts, grants or location history. Important actions enter the existing
sign-in flow or open the signed-in transporter's workspace. The preview opens on the fleet map, with one roster beside it on desktop
and a chooser on request on phones. It makes no fleet, capacity or connection
requests. **For Logistics Providers** opens demo Discovery and Dispatch. Existing customer
Tracking links and manual ID and code entry are available independently.

**Find logistics providers** is a list and search under **For Transporters**.
A visitor can look up a managed demo logistics provider by business name,
@username or public business phone. The profile has a stable public URL and
displays the business city and owner-published information. The protected
Add to Network action retains the exact intended provider through sign-in
for an eligible transporter. Signed-in members see eligible published accounts and can hide examples
without changing saved connections. See FEAT-CON-001 for the publication
and relationship boundaries.
