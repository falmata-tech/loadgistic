# Loadgistic interaction guide

Reviewed 25 December 2026 against the local web and Expo source. Start with the person’s task. Share the way a record is recognized, inspected, changed and revisited. Let the active workspace and the record’s permissions determine what the person can see and do.

## Where the same vehicle should look familiar

| Person and screen | First glance | On selection | What belongs elsewhere |
| --- | --- | --- | --- |
| Visitor or logistics team in Discover Transporters | Transporter name, operating model and base. A vehicle has its model, number, configuration and preferred coverage. | The transporter and its vehicles. An eligible user can request a connection. Guests sign in to proceed. | No availability, phone location, current journey, driver details or dispatch permission can be inferred from a public listing. |
| Visitor on a transporter profile | Same directory marker and public fields. | Open the relevant vehicle within that fleet. Keep the transporter as the parent on return. | A profile URL never grants access to a network. |
| Logistics team in Dispatch Vehicles | Vehicle, available space, current endpoints and separate capacity and location ages where supplied. | Call when available, inspect signals or assign a shipment. Keep the vehicle selected on return. | Sharing rules belong to the transporter. Requesting a shipment does not start tracking. |
| Fleet operator in Manage Fleet | Same identity and capacity layout. Draft, Off Duty and missing reports are distinct. | Inspect a vehicle, its driver and location source, then edit permitted signals or manage the vehicle. | Change the audience from partner management. A visibility summary must never save or publish. |
| Solo owner operator or self-managed driver | Their own assignment, capacity and signal controls. | Open the relevant signal directly. | A fleet roster adds no value when there is one vehicle. |
| Assigned driver | The assigned vehicle, route and permitted updates. | Report on that vehicle. Show existing sharing rules without a grant editor. | No access to other vehicles through a search, back link or cached selection. |
| Tracking participant or link recipient | Reference, shipment stage and authorized area, source and time. | Follow progress or inspect the permitted evidence. | Keep the shipment view focused. No capacity hover, other loads, private telemetry or automatic connection action. |
| Route editor, location picker and stop markers | A stop number, area or location label. | Pick a place or adjust the relevant point. | A vehicle card would cover the editing target. |

The web map uses `MapMarkerPreview` for individual Discovery, Dispatch and Fleet markers. A cluster gets its category and count. The same control measurements guide the pins and previews. A selected marker already has details. Hover and keyboard focus leave selection untouched. Escape dismisses the preview. A phone tap opens the existing compact selection. No data fetch is needed on hover. The Expo app uses its own native map and tap behavior.

## Driver Home and shipment handoff

The driver's first question is “What am I carrying, and what needs my attention?”
Use the same Home map for an assigned driver, a self-managed driver and an
owner driving their own vehicle. Fleet-wide administration stays in Fleet.

- Show the vehicle, its last reported available space when known, and its
  location source on one marker. A stale position and a fresh capacity
  estimate can coexist. Keep their timestamps independent.
- Reserve a touch target between the map key and zoom for active Tracking.
  One shipment opens by reference and status. More than one opens a picker
  with the status and endpoints for each load. Keep the driver's route on
  the map until they choose a shipment. Closing the picker preserves the map.
- Home shows current assignments even outside the scheduled window. The
  Tracking record holds the agreed route, next step and proof actions.
  Never replace the capacity route or calculate available space from a
  shipment status. A load may share the vehicle with other shipments.
- Use a compact row of stops in reading order. Attach each directional arrow
  to the next place when wrapping. Preferred routes allow either direction.
  Preserve international place names, repeated stops and accessible full names.
  Avoid sideways scrolling, even on a narrow phone.
- Test with no assignment, one, six, an issue, lost access and an outage.
  Check the route back to Home, 320 px width and landscape with the map key,
  location refresh and zoom still usable.

## Signals and available space on the screen

On a small map at country zoom, show one count per area for each type of
availability. Preserve separate groups for preferred coverage and owned
vehicles. On zoom, expose smaller groups and individual vehicles. If the
positions coincide, keep a list available. Never change a reported location
to make a marker easier to tap. Check each visible marker at its center after
the last page of results arrives, including after rotation or a panel resize.

Keep hover short. Show the vehicle, space, current endpoints and one freshness or confirmation line when available. Show location age and the other routes on selection. Current uses solid cobalt. Planned uses long deep blue dashes. Preferred routes use thicker, more frequent slate dashes. Preferred areas have their own boundary. Keep the reported circle at its actual permitted scale through zoom and refresh. Hide it when isolating a route and restore it on return. The single planned route has no number. Numbers on ordered stops and group counts have a different purpose.

Focus one selected signal at a time. Use the same identity for the stroke, review and permitted action. Keep a labeled choice for overlapping paths. Check the map after the detail panel takes its final width. Keep short legs long enough on screen to read their dash pattern. Restore the original selection and camera when leaving inspection. When a screen is short, move the summary beside the map if width permits. Use a compact bottom sheet on narrow screens and allow deliberate expansion for long content.

Keep the active shell visible during a transition. Show the placeholder at the destination, remove it on failure or superseding navigation and keep the active tab consistent with the committed URL. Repeat the [workspace size and loading checks](RESPONSIVE_PERFORMANCE.md) for shared changes.

## Driver map controls

Keep availability and the update time readable above the map. Float one group of signal controls near the upper edge. Put the map key and zoom at opposite lower corners. Reserve room for the whole vehicle marker when fitting a route. A caption can move under an icon, or disappear when the translated label or larger text would clip. The underlying target stays at least 44 CSS pixels on web. Keep the full translated action name available to assistive technology.

On driver Home, review capacity, the plan, location, preferred coverage, a current trip photo or sharing from that strip when permitted. A request for a photo belongs on Photo. An arrival that needs review belongs on Plan. Open a single task, dismiss it back to the same selection and keep urgent warnings visible. A restricted driver can change duty and location, inspect shared preferences and access photo controls according to existing permissions. Fleet routes are read-only in the driver's review.

Use the vehicle selection on the fleet map to open management, inspect signals or assign work. Keep driver assignment and location-source administration attached to that vehicle. Changing who can dispatch it belongs to sharing. Dispatchers work from connected vehicles. They do not manage an employee’s permissions.

For layout changes, test a 320px phone, a standard portrait phone, a short landscape view, tablet breakpoints and desktop. Check actual clickable bounds, names, zoom, map key, attribution, dialogs, focus return and clipped text in all four languages. Distinguish a multi-line record row from a single oversized action.

## Controls worth sharing across workflows

| Area | Common pattern | Important exception or next step |
| --- | --- | --- |
| Visiting and signing in | Place **Sign in** and **Sign up** beside the language picker. Keep the audience introduction and task tabs clear. Use **Sign out** in the account menu. Each account form has one link to the other form. Hide guest actions during verified setup. | A private tracking link keeps its own code flow. Verify support and invite returns separately, including when a user has multiple workspaces. |
| Navigation and Back | One visible return to the parent record or task. Preserve the query, filters, page, scroll, selection and camera as applicable. | Highest priority on Expo is coordinating shell Back with nested account and shipment tasks. Test unsaved edits, deep links and Android Back before removing either control. |
| Lists and selectors | Put the recognizable name or number first, context second, then status. Give the whole row one target with consistent hover and keyboard focus. | A selected item stays selected when another row has focus. A waiting support case stays passive until claimed. Keep the list available for off-map records. |
| Search, filters and forms | Use the same search, clear, apply and reset behavior. Keep a draft until Apply. Choose known places and records from canonical results. | Discover filters service coverage and reviewed facts. Dispatch filters shared signals. Separate a current journey, future estimate and two-way preference. Never copy sensitive filters into public search. |
| Partner access | Start at the recipient, choose a vehicle, then review both identifiers before a change. Keep the selected recipient across navigation. | Only an authorized owner may change grants. Recheck eligibility when saving. A connection and a vehicle grant are separate. |
| Document checks | The same expandable row for a group, a dated verification and authority. Keep title, decision and chevron visible. Show dates below. | A badge with no details stays static. File access and staff review actions are separate permission checks. |
| Dialogs and sheets | One bounded question or edit, a reachable close control, keyboard focus inside and a return to the trigger. Show facts before editing. | A maintained draft uses a record dialog. A disposable editor can unmount. Use a nested page for a multi-step task. Camera access, policy consent and destructive actions have separate lifecycles. |
| Tracking and evidence | Put shipment reference, vehicle and current stage at the top. Use the same timeline and evidence controls across participant views. | Show the vehicle model alongside the number on assignment when the authorized vehicle data is available. Keep ownership, driver reporting, approval and recipient access distinct. |
| Support, staff and admin | Reuse row feedback, status vocabulary, pagination, case header and document layout. Return to the same queue and page. | An administrator’s decision needs an audit trail. A chat reply and a case decision need different confirmations. |
| Loading and failures | Retain the shell. Use a local skeleton on first load, keep the same account’s results during refresh, and offer Try again on a failed read. | Clear records on workspace change or denied access. After an uncertain write, read the saved state first. Retrying a read must never repeat a grant, invitation or shipment action. |
| Copy and accessibility | Localize fixed labels and keep business names, references and handles verbatim. Use icons with text or an accessible name. Keep keyboard and touch targets operable. | Test narrow widths, names that wrap and all four languages. Do not rely on a color, a hover, or a disabled-looking action to convey permission. |

## Follow-up order

1. **One way back.** Exercise the account, shipment, invitation and support routes on an installed app. Record what a tap on Back does before changing the shell.
2. **One selection pattern.** Reuse search, active filter counts, reset and empty results across Fleet, partner selection and Dispatch. Preserve their different query contracts. The account roster still merits a large-fleet paging check.
3. **One identity across the handoff.** Keep the same vehicle name and number from Dispatch to the assignment form, and the same reference from a tracking queue to a support case.
4. **One set of dialog checks.** Exercise each custom sheet with the keyboard open, a slow response, a failed save and an interrupted session. Reuse a shell only when focus, dismissal and draft retention agree.

See the [signed-in workflow review](UI_SIGNED_IN_REVIEW.md) and [public and Expo review](UI_PUBLIC_AND_APP_REVIEW.md). Page counts include redirects. Source coverage identifies review targets. Browser and installed-device checks are separate evidence.
