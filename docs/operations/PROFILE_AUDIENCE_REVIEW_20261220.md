# Profile access and tracking review

This is a local candidate. Check the release register before applying it to a hosted environment.

## Audience decisions

| Surface | Visitor | Signed-in member |
| --- | --- | --- |
| Discovery and logistics directory | Browse managed examples. Opening a real handle offers sign-in without confirming which account exists. | Find eligible profiles. The example visibility preference applies to listings, direct reads and media. |
| Profile | Open a demo story and vehicle list. Sign in to take action. | See the information a member has published, subject to account and vehicle eligibility. A directory listing does not grant location or dispatch rights. |
| Featured transporters | Browse an example lineup. Select a card and choose **View profile**. | See the programme and sponsor placements when available. Staff manage these separately. |
| Connections | Sign-in from an example leaves the example target behind. | An authorized manager can request a connection. Real workspaces connect to real partners, example workspaces to examples. Check the workspace owner even when another person signs in. |
| Dispatch | Explore a sample network. | Inspect only vehicles shared with the selected team. A new account starts with no live dispatch data. |
| Tracking | A private link and separate code open a customer view for an authorized shipment. A bare URL provides recovery guidance. | Logistics teams retain **Tracking** in their workspace. Transporters and assigned drivers retain shipment access within their permissions. Removing customer access preserves internal shipment history. |

Keep public marketing copy and demo entry points indexable where applicable. Do not use a member's name, handle, images or vehicle details in a public search preview. Check real data at the API and media boundary. A missing link in the navigation does not enforce privacy.

## Verification and remaining work

The inventory covered 89 web page files, 43 Expo screen routes and 257 API routes. Browser checks included redirects, retired routes and unavailable records, as well as successful journeys. Observed API traffic is separate from test coverage. Many API entries received a source scan only.

- Guest and member checks covered alternate profile addresses, photos, the sign-in return, consent withdrawal, contact visibility, content reports and moderation.
- Both Chromium sizes exercised the owner and Operations tracking tasks. Support tests covered uploading, reading and losing attachment access on reassignment. The Expo browser preview covered the customer link and code, role changes, recovery and valid shipment management.
- Slow reads during sign-in keep actions blocked and allow sign-out after four seconds. The consent form waits for the account check. Invalid shipment links open recovery before the detail or correction form can send a query.
- Local database verification included account scope, directory filtering, demo phone projection, sharing and link revocation. Apply 365 through 374 in order on a restorable staging copy before a hosted rollout. Recheck old clients and cached media.
- The localization scan has no missing checked keys. Dynamic copy still needs contextual review by speakers of each language. Verify installed Android deep links, account switching, hardware Back, background location and notification delivery against the release build.

Locally, open `.local/member-review/review.html` and `.local/member-review/routes.html` for the selected captures and evidence by path. The source inventory includes the web and mobile shells. Keep screenshots from signed-in workspaces local.


## Phone layout and directory follow-up

Navigation uses **Featured**. The page names **Featured transporters** and
retains **Daily Featured on TikTok LIVE**. The signed-in programme carries
the date and schedule. The public audience tabs name the active task on
phones. Managed records carry localized badges. The marketplace switch is
under Account and stays separate from the read-only workspace tour.

A local Chrome sweep measured 55 page and viewport combinations across
320, 360, 390 and 1300 CSS pixels. None overflowed horizontally. At 360
by 780 the working area between the main header and navigation used about
83–86% of the screen, counting the map and its controls. The map itself
used about 77% on Discovery, 78% on the guest fleet view, 71% on the
single-vehicle preview and private dispatch, 65% on signed-in fleet and
61% on signed-in driver reporting. Retain the driver's location source,
update status, radius and photo action.

One company-driver session returned a terms error during repeated account
switching. The issue did not repeat in a fresh browser context. A simulated
503 then a successful retry confirmed recovery without dismissing the map.
An obsolete request cannot overwrite the active response. The isolated
company-driver rerun includes all four widths. Camera checks also covered
dense clusters, vehicle selection, account-specific location updates and
a filtered fleet link on desktop and phone. Placement uses the map controls
and nearby markers without changing coordinates.

Open `.local/audience-polish/review.html` for the 21-screen review and
`.local/play-20261220/previews/index.html` for the Android originals.
These are internal development captures. Use the approved Play-installed
build to confirm the final frames and store text before publication.
