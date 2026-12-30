# Signed-in web interaction review

December 25, 2026

The source inventory covered the 37 page files under `src/app/app`, 18 under
`src/app/admin` and four under `src/app/support`. It also followed shared entry
points through the market, transporter profiles, provider search and workspace
selection. Counts include redirects and retired routes. Component filenames
below are relative to `src/components`. Each URL maps to its `page.tsx` under
`src/app`, with `/` implemented in `(market)`.

## What each role needs

| Task and entry points | Existing implementation and reuse boundary |
| --- | --- |
| Driver or driving owner checks duty, space, location, routes and photos at `/app/home` | `provider-home.tsx` selects the assignment. `driver-capacity-home.tsx` has a restricted company driver path. `capacity-form.tsx` serves authorized editors and fleet records. Both use `CapacityLocationMap` and `CapacityEditDialog`. A route or location tap must open only the permitted task. Keep sharing read-only here. |
| Owner manages vehicles, drivers, GPS and retired vehicles at `/app/home/vehicles`, `/app/fleet/[id]`, `/app/fleet/new` and `/app/fleet/drivers/new` | `provider-fleet-workspace.tsx` owns roster filters, list, map and assignment tasks. `fleet-dispatch-map.tsx` projects the owner's `/api/fleet/map` records into `PublicCapacityMap`. Keep vehicles without a fix reachable in List. Preserve the selected vehicle and roster filters when opening details, documents, source or sharing. |
| Logistics team discovers transporters at `/?view=directory` and inspects `/@handle` or `/providers/[handle]`. Transporter discovery also uses `/app/home/market` | `transporter-directory-map.tsx` and `transporter-directory-card.tsx` use directory records, group drivers and fleets separately and show preferred coverage. `map-vehicle-summary.tsx` is a shared button for compact selected records. A temporary preview should contain only the permitted directory facts. Keep private capacity and driver contact out. |
| Logistics team dispatches at `/?view=private` and opens a vehicle profile | `public-capacity-feed.tsx` reads the active workspace's capacity feed. The guest and example paths use `/api/public/capacity`. `public-capacity-map-leaflet.tsx` also serves Fleet. Match the pin's current space in its preview. The list uses `src/lib/dispatch-row-trip.ts` to show a matching future trip separately. Preserve the selected route for **Assign shipment**. |
| Both audiences manage connections at `/app/network`. Transporters find teams at `/for-transporters/logistics-providers` and its `[handle]` profile | `account-network.tsx` manages connections. `business-directory.tsx` also handles known accounts. `vehicle-sharing-board.tsx` follows the selected partner or vehicle and restores focus on return. A highlighted row selects a vehicle. Grant, revoke and disconnect require their own actions. |
| Transporter starts or updates agreed work at `/app/provider-shipments`, `/new` and `/[id]` under that path | `provider-shipment-form.tsx` owns **Start Tracking**. History links carry the reference and page. Detail tasks use `RecordTaskDialog`, `TrackingActivity` and `TrackingLocationMap`. Keep updates, appeals and customer access inside the authorized shipment. |
| Logistics team or personal recipient follows work at `/app/business/tracking`, `/app/business/tracking/[id]`, `/app/tracking` and `/app/tracking/[sessionId]` | `tracking-session-manager.tsx` handles session selection and requests. Shared shipments have their own detail route. Preserve the origin, workspace and permitted actions. The tracking map shows reported shipment facts. Its route and passive markers do not need vehicle availability or dispatch actions. |
| Member checks identity, team, documents and security at `/app/more`, `/app/company-page`, `/app/verification` and `/app/business/account` | `ProviderProfileWorkspace`, `SubjectDocuments`, `BusinessAccount` and `BusinessDocuments` separate profile, vehicle, person and business evidence. Reuse disclosure controls for saved facts. Preserve distinct upload eligibility, approval scope and write recovery. `/app/menu`, `/workspaces` and `/app/practice` handle role navigation, workspace choice and practice. |
| Member asks for help at `/app/support`. Staff work cases at `/support`, `/support/[id]` and `/admin/support` | `SupportThread` and `SupportWriteForm` handle conversation work. The queue uses `SupportRefresh`, `StatusPill` and `Pagination`. Only the link opens an assigned chat. A waiting chat can have a separate claim action. Keep the draft and return to the same queue page. |
| Operations and Trust staff triage at `/admin`, `/admin/attention`, `/admin/operations`, `/admin/operations/[view]/[id]`, `/admin/reviews`, `/admin/reviews/content` and `/admin/reviews/tracking` | `PageHeader`, `WorkspaceFilterForm`, `WorkspaceTaskDialog`, `RecordTaskDialog` and `Pagination` already cover search, inspection and bounded decisions. Keep Open separate from changing a record. Respect each permission, including Trust access to private evidence. |
| Administrator manages devices and privacy at `/admin/devices` and `/admin/privacy`, and reads `/admin/demo` | The device and privacy pages use `DisclosureSummary` for supporting details. Keep provisioning and case decisions explicit. The example activity page is informational. |

## Priorities for consistent feedback

1. **Identify the right vehicle and evidence.** A Fleet draft, Off Duty vehicle or missing report needs a distinct state. A cluster shows a count. An individual hover or keyboard focus must leave the camera, selection and active filters unchanged. The expanded document group, individual review and dated authority badge now use `DisclosureSummary` in `truck-document-summary.tsx`, `verification-badges.tsx` and `truck-authority.tsx`. Review dates expand inline. An authority claim with no dates stays static. Public details expose no private file link.
2. **Make real row actions predictable.** Fleet's `.choices` pairs hover with keyboard focus. Compare `.choice[aria-pressed]` in Vehicle sharing, the Dispatch list button, `a.tracking-row`, `button[data-tracking-session]` and the shared-shipment `a.list-row`. Preserve persistent selection when the pointer leaves. In Support, `a.support-conversation-main` opens a case while a waiting `div.support-conversation-main` cannot. Avoid suggesting an entire multi-action administrative record is clickable.
3. **Keep interactions proportional to the task.** Use a disclosure for short facts and `TrackingDetailDialog` for an explicit preview. `WorkspaceTaskDialog` closes a bounded editor. `RecordTaskDialog` keeps a record's child mounted by default, which matters for pending writes and drafts. Preserve those lifecycles. A phone tap or keyboard activation must reach every action without hover.

## Secondary paths and recovery

- `/app` routes to Home. `/app/fleet` forwards to the roster. `/app/capacity-review/[vehicleId]` and `/app/capacity-update/[vehicleId]` check the record and actor before opening a vehicle or Home.
- `/app/business/capacity` and `/app/shared-capacity` forward filters to Dispatch. `/app/providers` and `/app/providers/[handle]` forward to the directory or profile. The old `/app/capacity` and `/app/loads` families return to the market. `/app/shipments`, its new page and detail page return to transporter Tracking.
- `/admin/applications`, `/admin/ratings`, `/admin/verifications`, `/admin/settings` and `/admin/billing` redirect. `/admin/capacity-network`, `/admin/support/transport-requests`, `/support/assisted` and its detail page return missing-page responses.
- `app-shell.tsx` and `site-navigation.ts` derive destinations from role and capabilities. Loading boundaries cover app, Home, administration and Support. `src/app/error.tsx` and `src/app/not-found.tsx` use `PageRecovery`. For scoped failures, check `CapacityWorkspaceRetry`, the workspace switch prompt and loss of selected records on permission denial separately from transient retries.

## Evidence limits

The role inventory comes from source review. For the document changes, 91
focused tests passed across provider and admin presentation, vehicle authority,
document summaries and driver eligibility. Four local Chrome checks passed
using existing records at 1360 pixels and with touch emulation at 320 pixels.
They covered the public example Dispatch and transporter profile, plus a
signed-in Fleet owner's vehicle documents. Checks included keyboard and touch
activation, 44-pixel targets, chevron state, row overlap, overflow and the
absence of private file links in Dispatch. Fleet rows also passed the narrow
layout checks in Amharic, Afaan Oromoo and Somali.

These checks did not exercise staff decisions, sharing changes, shipment
requests, document submission, installed Android or hosted operations.
