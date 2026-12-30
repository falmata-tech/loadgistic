# Workspace size and loading checks

Record which workspace, account role, release or local revision, language and viewport were used. Include a screenshot before selection, during loading and after closing the focused view. Link the actual evidence from the release record. Keep sign-in cookies, message content, GPS, private data and tokens out of reports.

## Screen checks

Design against the space that remains after navigation, safe insets and panels take their share. [Android's adaptive guidance](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes) discusses the available window. [Apple's Maps example](https://developer.apple.com/videos/play/wwdc2021/10059/?time=335) shows how detents can keep a map visible while a sheet grows. Use these patterns where the background helps the task.

1. Compare at 304 × 574, 320 × 640, 390 × 810, 690 × 390, 1024 × 700 and 1440 × 860 CSS pixels. Rotate once with a selection open. Include a long translation, enlarged text and a software keyboard. Check keyboard focus and [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) separately from page zoom.
2. Use smaller gaps and bounded text sizes before reducing controls. Check the tappable box separately from the image. Aim for 44 CSS pixels on web and [48 dp on Android](https://developer.android.com/guide/topics/ui/accessibility/apps). Check the [web target standard](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) at edges and between neighbors. Inspect taps on the actual map and on both sides of a thin line. Verify that a pan or pinch never selects a record.
3. Capture the visible map height, horizontal page overflow and distance between the last content row and the navigation. Check the smallest layout on a phone and on a window narrowed by a desktop sidebar. A selected vehicle needs its identity, one primary action and an obvious way back. For a route inspection, check that both endpoints are visible or reachable and that the card matches that line.
4. Recheck the guest directory and example dispatch network, signed-in dispatcher's own network, fleet list, vehicle selection, owner and assigned driver, plus route editor and tracking. Include a zero-result query, a dense group, an unlocated vehicle, an old location and a denied signal. Confirm that a pending network or navigation request never leaves a hidden button accepting an unintended tap. Inspect nested account, conversation, support, tracking and staff panels with the keyboard open when shared controls change.
5. Check the Expo web render separately. For device behavior use an authorized installed build and the same transitions, plus Android Back, MapLibre gestures, location permissions, app background and return. Close task-owned browsers and emulators at the end.

For a map, measure the part visible between the shell bars. A full-sized map
can extend underneath navigation. On a 740 × 360 phone, verify that the last
workspace link and the zoom controls are reachable after rotating. Activate
one route through its map line and again from its named control. Both should
open the same selection. Recheck the toolbar after a language or text-size
change and after saved permissions arrive.

## Separate the cost of loading

The default local web preview uses Turbopack on port 3100. The production
build still uses the normal Next build command. For entry changes, run
`node scripts/measure-workspace-local.mjs --entry` after the local fixture
refresh. This also measures Sign in, Sign up, Manage Fleet, Partners and About.
Use one worker. Keep compilation time separate from document transfer,
the first useful map, paginated reads and browser interactivity. Check for
a stalled dev process before blaming the device or proposing database changes.
Only stop a process after confirming the project path and port. Compare
release performance on the exact candidate under its intended environment.

- On the local development server, run `node scripts/measure-workspace-local.mjs` with one worker and no concurrent compilation, refresh or load test. This checks two public requests per route and API, reports headers and completed body separately and records only byte and item counts. A first request may already be warm. The counts apply to the first page only.
- In a second pass trace the time from click to visible feedback, first useful item, full viewport result and successful selection. Save the count and timing of requests, unexpected repeat reads, tile readiness, HTTP errors and cancellation when switching tabs. Compare to the previous release on the same data. Verify stable counts and permissions with `node scripts/verify-demo-dispatch-providers-local.mjs`. Keep automatic paging and signed-in filters intact.
- Use the loading and navigation tests in `tests/e2e` with delayed responses. Verify a pending shell, quickly superseded clicks, browser Back, denied access, stale results and failed saves. Include `market-performance.spec.ts` to check low-end CPU and viewport fetching. Shared identity lookup is scoped to one server render. Never persist a signed-in response or reuse one workspace's result for another.
- Compare browser timings with Next compilation logs, the number of requests per transition, host memory pressure and a warm local production build or approved preview. Match deployed assets to the revision before comparing with a live site. Slow server response with a fast data endpoint needs separate investigation of rendering, initialization and network transit. A loading placeholder alone cannot reduce any of those times.
- If data reads are slow, repeat the exact authorized query against local representative data in a read-only transaction. Compare execution time and buffers for directory, public sample and signed-in workspace separately. Inspect the installed functions. Change one variable per pass. Record the original and changed plans and compare returned rows, access, order and pagination before accepting a change. Roll back the diagnostic transaction.
- Preserve all failure and retry results. Report the environment and limits of each measurement. A few individual requests cannot establish concurrent-user capacity. Keep hosted traffic experiments and migrations subject to the release rules.

## Local observations on December 25, 2026

For the short 304 × 574 CSS pixel browser window, these heights describe the visible Leaflet map with one vehicle selected. The signed-in fleet had 96 pixels of whole-page overflow before the change and none after. The 320-pixel filter check exposed a fractional overlap with the navigation. Reserve room for the entire dock and measure the sheet at rest, after the entrance animation.

| Workspace | Earlier height | Revised height |
| --- | ---: | ---: |
| Signed-in fleet | 164 px | 237 px |
| Signed-in dispatch | 261 px | 299 px |
| Guest fleet | 200 px | 245 px |
| Guest dispatch | 193 px | 250 px |

The development server compiled one vehicle page for 41 seconds. This machine was also running other development workloads. When a cold check fails, capture any failure UI and request duration first. Warm the affected paths separately before repeating the interaction. A 15-second read timeout remains relevant for real users even when a later attempt passes. Do not raise the production deadline to make a test pass.

Two sequential anonymous Dispatch reads of the hosted release with assets matching `d67c0dfe` took 12.07 and 1.53 seconds for complete HTML. Its public capacity endpoint took 1.22 and 1.16 seconds. The directory endpoint took 0.84 and 0.95 seconds. These samples include network transit. They do not measure the local candidate, rendering time or throughput. On a release preview, capture server timing and repeat cold and warm navigation before assigning the delay to a particular service.

If a cold local preview times out, keep the original failure evidence. Run
`node scripts/measure-workspace-local.mjs --warm-handlers` once to compile
the local trip, photo, tracking and account read handlers one at a time.
They must deny anonymous access. Open the same page with the test account,
check the actual results and record the warm timings separately. This option
is a development diagnostic. A release check must still include a cold visit.

Four local read-only database samples after migrations 388 and 389 took
1.63–2.31 seconds for the transporter directory, 0.35–0.57 seconds for the
public capacity page and 0.24–0.58 seconds for the test team's filtered
capacity page. These are individual SQL calls. The map may request several
pages for one viewport. Measure until the last cursor completes and check
that a zoom during the request discards the previous viewport. Inspect the
directory query first when profiling on the release preview. The local
machine was also compiling other projects during these checks.

In Chrome at 320 × 640, the example Dispatch viewport returned 87 vehicles
in seven pages. Zooming in returned 55 vehicles in four pages. A refresh
timer scheduled before the zoom immediately repeated those four requests.
Starting the interval when the viewport changes removed the repeat in the
same browser scenario. The unchanged viewport still refreshes every 15
seconds. The overview showed ten tappable markers and the closer view
showed six. No circles overlapped and no marker centers were blocked.
