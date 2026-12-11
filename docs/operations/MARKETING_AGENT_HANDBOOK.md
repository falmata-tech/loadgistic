# Loadgistic handoff for the dedicated marketing agent

Baseline refreshed December 10, 2026. The published website uses `81a4b086` (Netlify deploy `6b1ac3d4ffda0dd0e856c1e4`, ready and locked) and the Discover Transporters and Dispatch Vehicles labels below. Android 1.4.1/code 17 is available on Internal; selected Closed Alpha testers in Ethiopia and the United States still receive 1.4.0/code 16. A corrective code 18 batch is being prepared and is not yet released. Check [release progress](../PROGRESS.md) and the actual Play-installed version before filming. Capacity and marketplace data simulators are stopped; existing examples remain illustrative, and phone/GPS simulation is separate. Use this handbook as a walkthrough and shot list. The running screen and its saved result are the source for the final script.

**For the marketing agent.** Read this guide for product, access and capture context. The owner’s campaign brief supplies the actual assignment, desired deliverables and distribution. Learn the audience’s work in the app before writing a script. Use the walkthroughs to reproduce the relevant scene in the correct role, then show the owner what the scene can support.

## Current Google Play media — December 10

The [listing manifest](../../resources/marketing/google-play/listing-en-US.json)
is the source for the submitted discovery, fleet-management, private-capacity
and dispatch narrative. The branded network graphic is an illustration; the
four phone screenshots show real Android UI. Google Play Console confirms the
listing update published December 10; tester-facing propagation remains unconfirmed.
The four selected screenshots retain their code 16 capture provenance. Internal17
is a separate app release; keep Closed 16 and any future18 distinct in filming
notes. See the [listing readback](PLAY_LISTING_REVIEW_20261210.md).


### Returning-phone recovery — corrective code 18 is not yet released

Play 17 identity and one private notification delivery/tray/tap check passed.
Fresh QA17 background GPS, current-route cargo and Loading/Unloading camera
checks passed, with owner handover approval correctly left separate. A real
returning-phone login on Play 17 could not reconnect after an earlier device
replacement. It is an ordinary-user recovery defect, not a QA-only problem;
do not advertise Play 17 background reporting as fully accepted.

The corrective batch prepares a focused **Connect this phone** confirmation and
short blue recovery banner with retry, plus a narrow database history fix.
Automatic/background startup cannot silently replace another phone. Source,
permission, consent, privacy and Tracking rules remain. Do not film this local
recovery flow as live until the exact API/database and installed code 18 release
are qualified. No code 18 version bump, completed build, CI or upload is claimed.

Keep the published descriptions and four accurate screenshots, with new parity
review where screens change; do not relabel old captures. Intended delivery is
qualified web/API/database first, Internal 18 update/re-login/reconnect checks,
then the same bundle to Closed Alpha. Preserve Ethiopia/US, the roster and
continuous Closed enrollment. Emulator tests do not establish physical reception,
battery life or OEM behavior. The example-only marketing staff role stays deferred.


## Product story

**Plan freight with your transporters. Keep your customers informed.**

Loadgistic helps licensed freight brokers and enterprise shipping teams discover transport providers, build a private network, see which partner vehicles have space on the routes they need, and follow shipments once the parties agree on the work. Fleet operators and independent drivers share updates with the partners they choose. At each handoff, show who acts, what the next person learns, and what stays private.

| Audience | Their work | A concrete outcome to show |
| --- | --- | --- |
| Licensed freight broker | Find a vehicle for a customer shipment or make better use of a regular corridor. | Find a trusted partner’s vehicle with reported space, confirm fit, and start Tracking for the agreed shipment. |
| Enterprise shipping team | Coordinate repeat shipments with several transport providers and keep colleagues informed. | Build a private network, give team members the access they need, and monitor shipment progress together. |
| Fleet operator | Manage vehicles, assign drivers, and set who can see what. | Assign one driver to a vehicle, confirm readiness, share that vehicle with a partner, and review shipment progress. |
| Independent driver | Manage their own vehicle, advertise the routes they serve, and update partners from their phone. | Report space for a journey, publish a preferred corridor, and update an accepted shipment. |
| Employed fleet driver | Drive the vehicle the fleet assigned and update the work they are allowed to handle. | Open the assigned vehicle, share the selected location source, and record loading or unloading for the assigned shipment. |
| Recipient or customer | Follow one shipment the owner shared. | Verify access and see permitted progress without seeing the dispatch network. |

Private collaboration is the story. Use **Transport Network**, **Discover Transporters**, **Dispatch Vehicles**, **Tracking**, and **Vehicle capacity profile** where the app uses them. In general copy use **vehicle**, **fleet operator**, **independent driver**, **transport provider**, and **shipment owner**. Keep specific configuration names such as **Medium Box Truck** and **Heavy Rigid Stake Body Truck** when describing a vehicle. Use “self-managed driver” or “owner-operator” when an internal distinction matters. Keep campaign stories region-neutral unless the brief calls for a local campaign. City names from the actual map can remain in a real demo. Use full weekday and month on date overlays, a 12-hour clock with clear AM or PM, and the displayed time zone when relevant. Review English, Afaan Oromo, Amharic, and Somali text in the actual layout.

Loadgistic provides discovery, permissioned capacity information, and tracking. Space is the transporter’s estimate, not a fit or booking guarantee. Tracking follows an agreement. Public capacity is an example preview. The live product does not run a public load board, match or sell loads automatically, collect freight payment, hold escrow, handle claims or insure shipments. Verify rollout evidence before advertising native push, background phone tracking, physical trackers or any connected external service. A document badge covers that specific current reviewed evidence.

## Get a filming workspace

| Surface | Entry | Use it for |
| --- | --- | --- |
| Public production | [Loadgistic](https://loadgistic.com/) | Current public copy, opted-in directory, public transporter profiles, signed-out example network, About and Featured. Use anonymous browsing for general capture. |
| Local web | [Port 3100](http://127.0.0.1:3100/) | Full editable role journeys, desktop and phone-width web, synthetic Admin and Staff. |
| Local Expo browser preview | [Port 8084](http://localhost:8084/) | Mobile UI navigation, shape, localization and scripted scenes. Uses the same local API. |
| Installed Android | Task-owned emulator or authorized test phone | Actual native gestures, app links, permissions, notifications, photo and source switching. Close the emulator you started after the checks and capture. |
| Local inbox | [Mailpit](http://127.0.0.1:55324/) | One-time codes for the exact synthetic login or scenario. Keep out of recordings and saved browser state. |
| Local database UI | [Supabase Studio](http://127.0.0.1:55323/) if running | Inspect the disposable database when a visual scenario needs investigation. The normal UI is the first way to create a valid record. |

Start in the Loadgistic checkout. Use Node 22 for web and Node 24 in `apps/mobile`. If the local services already exist, reuse them and start web with `npm run dev`. For a fresh disposable environment, follow the full Supabase setup and use `npm run supabase:local:configure` only on the task’s local stack. That command imports fixtures and may replace data. For a second machine use its own local stack or the approved isolated development branch. Its `localhost` addresses refer to that machine. Expo needs the web API running first. In `apps/mobile`, use `npm run preview:web`. See [local setup](../LOCAL_SETUP.md) and [Android testing](ANDROID_DEVICE_TESTING.md).

Before editing records, confirm the actual web API target, schema and fixture inventory. A browser on localhost can still be configured against a remote backend. Use a clean browser profile per role, named by role and environment. For multiple actors keep Buyer, Provider, Driver and Recipient windows separate. Start recording after sign-in. Pause capture around Mailpit, invitations, proof files, settings, identity screens, and clipboard activity. Save scripts and scenario notes without session state, cookies, sign-in codes, browser storage, tokens or real documents.

### Local role roster and login

In the published pilot source, Discover lets visitors hide or show example profiles
on their current device. When signed in, the same control updates **Hide example
accounts** in Account and carries the choice across Discover, Dispatch, Featured,
and partner lists. Leave examples visible when rehearsing a populated fixture.
Active Tracking and existing connections keep their saved state. Confirm the
control in the actual capture target before recording it.

Open `/login` or **Sign in**, enter the selected fixture’s local email, request the code, open the matching new message in Mailpit, then enter that code in the app. The code is newly issued each time. Use normal email sign-in. The optional local fixture-password path is behind an explicit development flag and is unnecessary for filming. The maintained setup also supports alternate alias mappings. If a listed address fails, verify the local fixture mapping or create a scoped synthetic account rather than retrying different real identities.

| Local synthetic identity | Start and useful scenes |
| --- | --- |
| `network-broker@loadgistic.local` | Populated brokerage. Dispatch Vehicles, Manage partners, Sheger F0102 and Fikru O05 on the prepared fixture, route-specific photos, Tracking and team. |
| `network-enterprise@loadgistic.local` | Populated enterprise. Sheger F0106 and F0108 on the prepared fixture, separate visibility, business account and enterprise Tracking. |
| `transporter@loadgistic.local` | Fleet owner. Home, Manage vehicles, Drivers, assignments, private sharing, Tracking and company page. |
| `driver@loadgistic.local` | Independent operating fixture. Home, My capacity, selected vehicle, own provider profile, preferred coverage and Tracking. Check the signed-in operating model for the angle you film. |
| `company-driver@loadgistic.local`, `company-driver-2@loadgistic.local` | Fleet driver fixtures. Check current assignments and permissions before choosing primary and restricted cases. |
| `admin@loadgistic.local` | Local full platform `ADMIN`. Select Platform overview, or open `/admin`. Use for operator-only orientation and synthetic approvals. This is the full administrative surface sometimes called super admin. The platform has one `ADMIN` role and separately permissioned `SUPPORT` staff. |
| `support@loadgistic.local` | Local platform staff `SUPPORT`. Use `/support`, then the queue the account can open. Start with this account before creating specialized local staff. |
| Fresh local aliases | Create an empty broker or enterprise workspace, a new independent provider, a fleet invitee, a scoped workspace admin/member, or recipient through the normal flow. Use a unique fictional address such as `capture-empty-enterprise-01@example.test` on the verified local mail setup. |

For another delegated staff view, use the local full admin, go to Team and create a dedicated synthetic staff account with the smallest permission set for the shot. For workspace admin/member views invite a synthetic address from the relevant local business, accept the invitation from that address and use its own session. Test a denial alongside a successful outcome. An enterprise staff user and a platform Staff user have different roles. The actor and workspace displayed in the app must match the script.

### Live access, owner email and Supabase

Use the protected demo roster only through the approved operator handoff. [Owner-controlled demo emails](DEMO_ACCOUNT_EMAILS.md) documents the roster and the distinction between hosted aliases and local fixtures. Request a specific production demo alias and scope from the owner when a live signed-in screen is necessary. If the owner has authorized that exact identity and provided an active mailbox session, request a new login code for that alias and use only the matching message to finish sign-in. Keep mailbox navigation and codes off-camera. Creating a hosted role account, changing verification or assigning access is a separate hosted change. Follow the exact account and data scope in [production authority](../PRODUCTION_AUTHORITY.md). Use a local Mailpit alias for normal account creation and privileged demonstrations. Access to an open inbox is not role assignment or approval to reuse a different alias.

Studio and Supabase operations belong in a verified disposable local project or an explicitly approved isolated development branch. Use the managed fixture writers for fresh scenarios and UI workflows for consistent relationships. A read-only inspection can confirm ownership, grants, effective status and freshness. Never paste a hosted project password, service-role key, owner mailbox credential, Super Admin credential, OTP or cookie into a prompt, handoff, source file, recording or capture output. Production Admin sessions, service credentials and any production mutation stay in the owner’s scoped release procedure. Ask engineering for a bounded example-data packet if live seed needs a repair.

## Feature and screen walkthroughs

Web paths below are route references. Prefer visible controls so the recording also exercises selection, return links, and permission checks. The same mobile workflows can open a sheet or full-screen detail instead of the side panel. Where screen paths or actions differ by account, confirm the current visible control. Bracketed identifiers come from the synthetic record you opened.

**Held local layout update, December 6.** Capture one task at a time. A public
transporter profile now leads with identity, published facts and its vehicle
map. Use **About**, **Account documents** and **Cover video** for their focused
views; close the video before returning to the map. Inside a fleet's profile,
the vehicle list precedes its preferred coverage. The discovery card retains
the provider research facts. These views do not expose private dispatch signals.
On business **Account**, use **Team** for members and invitations, and **Your
account** for personal preferences. Required business verification stays on
the workspace overview. **Submitted documents** opens history separately from
uploading a document; demonstrate saved review state rather than a staged file.
Native fleet editing and privacy actions also open focused tasks. Staff account
records provide separate Fleet, Tracking, Documents, Support and business
membership tasks according to permission. Keep the visible return control in
recordings so the viewer sees which provider, workspace or record they return
to. Verify publication before describing these local changes as live.

### 1. Public discovery and product entry

The public desktop Discover tab opens with **Discover transporters and their vehicles. Build your private dispatch network.** Its supporting text is: “Explore fleet operators, independent drivers and owner-operators—their vehicles, service areas and reviewed documents. Connect to see the capacity, availability, routes and locations they share with you—so you can choose the right vehicle for each load and keep your customers moving.” Discovery introduces potential partners and their published service coverage; private dispatch helps an authorized business work with the operational information those partners choose to share.

The public Dispatch preview opens with **Dispatch the right vehicle for your customers**. Its supporting text is: “See what your private dispatch network could look like. Explore vehicle space, routes and reported locations on this example map, then sign in to connect your transporters and build yours.” Use the existing **Sign in** entry or selected-vehicle **Dispatch Vehicle** action; do not add a second competing signup call to action.

About tells the same deeper story on web and Android through three audience tabs. Brokers and enterprises move from finding partners through business verification, private team dispatch and current versus future space estimates, then agreed Tracking, customer links and shipment-specific Support. Independent drivers and owner-operators describe their coverage, choose customers and sharing, keep current space/photos separate from one future reserved estimate, control phone or compatible GPS location precision, and report shipment progress and fresh handover proof. Fleet operators organize a roster or map, assign drivers and permissions, set operation and vehicle coverage, manage selected or exclusive customer sharing, and coordinate vehicle signals and shipment handover. Optional profile-document reviews build trust; additional vehicles require the separate ownership or operating-authority review. Business networks require current approved owner ID, business licence and location proof.

About has no inline install buttons. Installation is a navigation task: use the desktop rail or the phone **More** menu for **Get it on Google Play**. Keep future-route space framed as an estimate, confirm load details with the transporter, and describe reviewed documents as information for assessing a provider. Compatible GPS setup is assisted; browser availability does not promise native background tracking or notification behavior.

| Workflow | Follow it on screen | Capture and qualification |
| --- | --- | --- |
| Discover a fleet | Transport Network → **Discover Transporters** at `/?view=directory` → Search or Filters → fleet pin or result → fleet card → vehicle → preferred corridor → transporter profile `/@handle` → return. | On web, Filters opens over the current map and list. Open the provider beside the map on desktop and inside the focused detail on phone. The fleet marker stays at the published base, and a selected vehicle shows its preferred corridor. Fleets and independent drivers use distinct markers or clusters. For a signed-in web visit to Dispatch, browser Back returns to the directory's last map position, search, and applied filters. |
| Discover an independent driver | Search by finished profile name, @handle, city or published vehicle type → driver marker → driver card → vehicle where available. | The driver and their vehicle have separate pins. The driver is anchored to the base town and a revealed vehicle can use a preferred corridor's midpoint. Fleet employees appear in their assigned vehicle context. |
| Filter services | Set provider type, base city, reviewed account documents, fleet size, connected brokers or completed deliveries. Try preferred service coverage and vehicle types offered. Apply the draft to update the map. In an empty result, clear the search separately from the service filters. | Filters describe the provider or its published service coverage. For origin and destination, both must match one published preferred service corridor or area. Capacity percentages, current routes, and live location belong in dispatch. |
| Inspect a provider | Eligible providers appear automatically in the published pilot source. From a published full profile, open `/@handle` and view chosen contact details, verification facts, coverage, vehicles and shipment stars. For a basic listing, show the handle and town when available. | Example actions can lead to signup. Display a real contact channel only when the provider chose to publish it and capture rights are appropriate. Reviews may have written feedback in the workflow. Public provider profiles show rolling stars from the latest ten eligible reviews. |
| Preview dispatch | Open `/?view=private` while signed out. With a signed-in account, use **Explore example vehicles** from a workspace for the read-only preview. Choose an example vehicle, inspect its location and routes, and open an available trip photo. Use **Sign in** at the top or **Dispatch Vehicle** on the selected example vehicle to enter the business workflow. | Example space, trips, and photos are illustrative. Sample actions lead to the user's own workspace. |
| Other public pages | `/featured`, `/about`, `/install`, `/privacy`, `/terms`, `/delete-account`, and `/track`. | Featured is a scheduled programme with eligible providers and identified sponsor placements. Say a TikTok stream is live only if the screen actually confirms that status. Use About for company details and policy pages for help footage. Public SEO and share previews support discovery, not private workspace access. |
| Android beta | **Get it on Google Play** opens `/install?view=android-testing` in the web shell. | The program invites up to 100 testers to help improve shipment tracking and transport coordination on Android. Applicants use their Google Play Gmail address. Show the request confirmation and explain that selected testers receive an invitation by email. The beta page also offers **Continue in browser** to open the web home: discovery, vehicle and partner management, dispatch and shipment Tracking follow the same account, verification and connection rules there. The separate **Install from your browser** action is a browser-install shortcut. Do not present web access as background-phone-location or native-push parity. |

The public deletion page starts with email verification and the permanent-deletion warning. Open **What happens after I request deletion?** for the complete scope and review policy. Use a synthetic example when demonstrating the confirmation steps.

On `/track`, recipients enter the shipment’s tracking ID and code. The separate sign-in link is for people opening their own shipment workspace. New vehicle location reports use the phone or a connected GPS device. Historic manual reports can remain in location history with their dates. The public dispatch preview uses example vehicles.

Open **Filters** over the map and current results. Select multiple vehicle types offered to find providers with any of them. Select multiple reviewed documents when the same provider needs to have all of them. Apply the filters and open a matching provider. Use an example fleet whose listed vehicles and reviewed documents support the combination you intend to show. Its **Example profile** label appears beside its `@username`.

Use **Add to Network** on the transporter card or full profile to open the connection workflow. **Dispatch Vehicle** is the signed-out invitation to explore the workflow. In private capacity, signed-in planners can call the authorized driver or transport provider and choose **Start Tracking**. Open it from the vehicle to enter shipment cities or from a trip to bring over its exact route. Discovery only uses the published contact and leads to connection or vehicle-access guidance when the provider has yet to share.

Open a cluster to zoom when the map can separate nearby records. When the markers will continue to overlap, the chooser opens immediately. Where there is room, separated markers also give each record its own target on the map. Example fleet vehicle markers are spaced along their published preferred corridors. A published preferred route or area gives a vehicle a public map marker. Vehicles without published coverage remain in the provider's list, and visitors can still connect with the provider. The public map shows service coverage. Use the provider's connection action to explain access to private dispatch signals such as live location and work routes.

### 2. Sign-up, approvals and workspace selection

1. From the public Dispatch preview, choose **Sign in** and then **Sign up** if needed. **Add to Network** also opens sign-in. For a real provider, continue through email verification and business setup to that provider in Manage partners. Choose freight planning, the correct brokerage or enterprise account, and one business `@username`. Use `/workspaces` to demonstrate switching verified memberships. Choose a fictional, unused local handle. Owners and invited team members enter under the business handle.
2. Show first-time **Dispatch Vehicles**. Brokerage and enterprise shipper owners must submit their own National ID, the business licence and business location proof. Open **Business documents**, show all three review statuses, and upload fictional local evidence for each. A pending, rejected, expired or outdated record does not activate the network. After all three current approvals, check review status and enter Dispatch. The owner adds a missing private first name in Account details and returns to the same document task; this does not create a second personal @username. Keep the selected business identity visible. Use the recorded decision and next action when a reviewer needs more information.
3. Start with the transporter signup. An independent driver manages their own vehicle and provider identity. Use an existing reviewed fleet operator account to show managing a roster and team. Public signup opens a transporter account. Transporter ID, business licence and location reviews are encouraged but optional. Existing verification of qualifying vehicle authority still controls whether an additional vehicle can go Live. Fleet employees join from their invitation, for example `/join-fleet`, and use the fleet’s assignment. Show them accepting an invite and opening their own Home. Never record the invitation secret itself.
4. In **Account**, rehearse details, sign-in/security, selecting a workspace, optional published contact, language and Support as appropriate. Separate the signed-in email from the public contact details. On mobile demonstrate **More → Account** when the destination is not in the bottom navigation. Keep deletion and policy flows in separate help pieces and use a disposable identity for any destructive case.

### 3. Build and manage a business transport network

| Workflow | Follow it on screen | Capture and qualification |
| --- | --- | --- |
| Add a new transporter | In an eligible brokerage or enterprise, select a provider in Discover Transporters → **Add to Network** → review and send the request. In another browser the provider opens **Manage partners** → accepts. The business opens **Manage partners** to see the accepted connection. | Accepted partners leave the discovery results for that workspace. A different eligible workspace can still discover them. Use the prepared synthetic relationship or a fresh local role pair. |
| Invite a known partner | An eligible broker, enterprise, or transporter owner opens **Manage partners**. Enter the recipient's email, create a link and use **Share link** or **Copy link**. Open the link as the invited account. A transporter accepts a business invitation. A business submits its connection request from a transporter invitation, then the transporter accepts the request. | Trusted example accounts cannot issue partner invitations. For this demonstration, create an isolated, ordinary synthetic local pair under the test procedure; do not relabel curated examples or bypass the permission check. Keep the full invite URL and email code out of footage. If the recipient manages two business workspaces, the confirmation names the one that sent the request. **Switch workspace** opens that workspace's Manage partners after selection. Show the accepted connection and then a separate vehicle grant. Verify the exact deployed version before filming a public claim about this flow. |
| Share a vehicle | Provider accepts the relationship → **Manage partners** → Vehicle sharing → select partner and specific vehicle → save. Buyer opens **Manage partners → Shared vehicles** or filters its dispatch map to that partner. | A relationship can have zero shared vehicles. The provider can choose **Share only with this workspace** for one vehicle. The eligible recipient sees **Exclusive to your workspace** in private Dispatch. Demonstrate ordinary and exclusive sharing separately. Show a second workspace seeing an empty state or access denial. Revocation removes the grant without ending agreed Tracking. |
| Manage partners | Open **Manage partners** from navigation at `/app/network` on web or `/network` in the app. Review accepted partners and incoming or outgoing requests, then open shared vehicles or Tracking where permitted. | Show partner-level work in Manage partners and vehicle-level work in Dispatch Vehicles. Use the labeled return from a partner's vehicle or shipment to the appropriate workspace. |
| Business team | `/app/business/account`, mobile `/business-account`. Open team → invite workspace admin or member → accept in a separate context → verify role and permissions. | Show only actions the invited role has. Changing workspace does not transfer another workspace’s capacity, shipment history or permissions. |

### 4. Dispatch and capacity signals

1. Open **Dispatch Vehicles** for a populated buyer. Use Vehicle filters to set the partner, route, and availability. In the journey filters, choose a date and set the hour, minutes, and AM or PM for **Depart after** or **Arrive by**. Apply the filters to return to the map. Include a successful search and a realistic no-match. A search should explain why the vehicle matched where the interface has that evidence. Use list and map only when they help answer the task. Keep current and future offers visually separate.

For a brokerage repeating a search, apply the route, provider, capacity or proof filters, then use **Saved lanes** and **Save this search**. Select the saved name to run it again with current data. Journey dates, device position, and a selected vehicle belong to the current search. For a clean demonstration, remove the lane created for recording after capturing the reopen flow.
2. Select one vehicle. Capture the header with vehicle number, configuration and driver, then **Current Location**, **Current route**, **Planned route**, **Preferred routes** in that order when available. The private **Vehicle capacity profile** only opens to a workspace with an eligible vehicle grant. The published transporter profile is a separate public page. Take a clean map plate and focused detail plates for animation.
3. **Current Location** communicates what source last reported and when, plus an approximate radius and named vicinity where a catalog match exists. An older report can show a generic approximate area. Phone and GPS selectors establish independent evidence. Do not move a marker as if it has centimeter precision. Capture source, vicinity, radius and freshness together. Regional catalog labels are nearby places, not a street-address lookup.
4. **Current route** shows the actual estimated available space on the trip underway. The upcoming plan shows its route, planned travel date when supplied, and the transporter's estimate of reserved space. The workspace shows at most one current route and one upcoming plan. The managing provider can resolve older extra plans in the route editor. Preferred coverage can use the same cities and remains independent of these trips. Ordered city stops illustrate the path. Road geometry needs its own verified evidence.
5. Request a new photo from the current route, then switch to its assigned driver. Open the camera, take a photo, review it and save it. Return to the buyer to show the received photo and its status. **Near reported location** means the photo device’s approximate position matched the vehicle’s reported area. **Location not checked** still shows a photo taken through the camera flow. Older and operator-authored example images show their receipt without the new check. The buyer never receives the photo device’s coordinates. Confirm cargo fit with the transporter.

### 5. Fleet operator, independent driver and employed driver workflows

| Workflow | Web and mobile entry | Follow it and capture |
| --- | --- | --- |
| Fleet Home and register a vehicle | Web `/app/home`, then **Manage vehicles** at `/app/home/vehicles` and add vehicle. Expo Home `/account?tab=vehicles` or `/fleet`. | Open the list, start a Draft, select configuration, plate and allowed relationship, save, and open the vehicle record. Use the public-facing `LG-VEH-…` identity where shown. Search by vehicle number, plate, model or assigned driver. Filter Live or Draft, or select **Reported space only** to see vehicles with a saved Empty or Partial report. Return to the same part of the fleet after reviewing a vehicle. Draft, assigned, reviewed and Live are distinct states. One vehicle can go Live unreviewed. Additional Live vehicles need the exact qualifying authority evidence. |
| Driver assignment and delegated access | Web Manage vehicles → Drivers (`/app/home/vehicles?view=drivers`). Mobile Fleet → Drivers. | Invite an existing login or new driver through the actual invitation flow. Assign a vehicle, set separate Capacity and Tracking permissions, and save. Sign in as the driver to show their visible vehicle and actions. Use an unassigned or restricted synthetic user to record the empty and permission-denied experience. |
| Vehicle details and verification | Web `/app/fleet/[id]`, inspect Details, Documents and Location source. Mobile Fleet record, Documents `/documents`. | Explain vehicle details, current assignment, publication state and document labels. Select the exact subject and document type before attaching a fictional file. On web, changing the selection clears the staged document. Submit, review locally as Trust staff or Admin, and return as owner to read the saved decision in Request history. Include a pending or expired case for how-to videos. |
| Choose Phone or GPS | From the vehicle’s Location source panel and driver’s My capacity controls. Mobile `/manage-capacity?vehicleId=[id]` where applicable. | Show source selection, first saved update, privacy radius, availability or stale status. GPS setup goes through a registered device and approved assignment/service. Phone reporting requires the current assigned driver and permissions. Use a known simulator for staged motion and label it in the footage. A new source applies to new reports. Historical Manual records are retained. |
| Publish a capacity update | Web **My capacity** or `/app/capacity-update/[vehicleId]`. Mobile Home `/account?tab=capacity` → Manage capacity. | Show On Duty or Off Duty and Empty, Partial or Full where appropriate. Choose work-route stops and a dated journey, estimated space, load preferences and optional allowed pickup/drop patterns. Add or edit the upcoming plan and its estimated reserved space. Open the capacity photo from the current route. Loading and unloading evidence belongs to the shipment in Tracking. Confirm publication to the intended audience, then view it from the allowed buyer account. Location evidence and audience checks can affect publication. |
| Set regular coverage | Provider profile/coverage editor via `/app/company-page`; mobile `/regular-service` or the related provider profile editor. | Set multiple preferred corridors where the form supports it, and scope a fleet corridor to all or selected vehicles. Check selection on the public directory. Preserve separate current and planned work routes. |
| Edit provider profile | Web `/app/company-page`; mobile owner Account → `/profile`. | Update public description, branding/media, base, contact publication and published portfolio within the normal forms. Inspect as a visitor. Do not treat private profile fields or documents as public assets. |
| Run an independent driver day | Home → open a saved **Current capacity**, preferred coverage, or **Location** signal → **Edit** → save → reopen the signal on the map. Open **Tracking** for shipment updates and proof. | Use an independent provider who is also the current driver. **Who can see it?** explains the private audience. The approximate location area uses the same translucent blue outline and fill as Dispatch Vehicles. Use **Network** for partner permissions and **Manage vehicles** from the desktop navigation or mobile More menu when the role supports it. |
| Run an employed driver day | Driver Home → open the assigned vehicle’s permitted signal → review → edit or confirm duty → **Tracking** → exact assigned shipment. | Show the saved result that the fleet manager or business can see. The fleet account retains publication, profile and team management. A driver without Capacity publishing authority uses **Duty status** and can have separate Tracking permission. |

After a Loading or similar relevant event, follow the **Review available space** task if present. Capture the task reaching the fleet manager when the driver cannot edit Capacity, or reaching the independent driver directly. The transporter confirms the new estimate. The app does not calculate remaining space from the shipment status alone.

Current-capacity editing on mobile keeps one **Save current capacity** action below
the scrolling form in both Driver Home and the fleet vehicle workspace. Changing
only the percentage should not require scrolling through an unchanged route to
find Save. Opening the planned-route task hides that current-capacity action;
returning preserves the current draft. An uncertain save still requires checking
the saved report before another submission. Installed Android checks on local
candidate `051ce659` confirm that Save stays above the numeric keyboard in both
driver and fleet editing, including longer Oromo labels. Invalid zero-percent
Partial estimates are rejected; valid edits reach the provider and broker with
future reservation estimates unchanged. The driver also recovered a draft after
a real local service outage without refilling it or automatically resending.
This is local qualification, not a published mobile change. The
`3344680d` checkpoint also repairs repeated native push registration. Its automated
checks and canonical Android JavaScript export pass. Installed registration ON,
90 seconds of quiet idle traffic and a controlled one-token push are confirmed:
Expo accepted and delivered it, and the actual OS tray tap opened the correct
Completed shipment. This is separate from default outbox-worker delivery, which
was not exercised. An earlier background cadence check failed; repaired source
`9bf66456` now passes737 native tests, types, lint, translations and canonical
export. Its installed Android emulator R3 run records two genuine post-Home location events about
12 minutes apart, successfully retrying an early throttle at the next normal
sample. Present location updates as periodic, not an exact10-minute guarantee.
Unchanged camera, automatic Completed and tray/tap evidence is reused by exact
input comparison; this does not prove general outbox delivery or Play-installed
bytes. Four actual Android9:16 screenshots are captured as proposed store
replacements; listing publication remains separate. Signed
release packaging, full release CI and Play availability remain separate gates.

The current local Android review also found that an open provider shipment
could keep its waiting state after the owner approved unloading, and that a
compact map could use more space than its measured viewport allowed. The
candidate now rechecks the authorized shipment when it returns to the foreground
and uses bounded map padding after layout. Keep drafts and in-progress actions
intact during this handoff. These two fixes are pinned locally in `433f0aba`:
six refresh and twenty camera checks pass, including idle completion, appeal-draft
retention and three viewport cases. Installed compact-map fitting and manual-pan
persistence pass. Installed `3344680d` also shows the owner's approval changing
the provider record to Completed automatically, with location duty and the native
tracking service stopped. The primary agent reviewed the photos, Completed map
and tray. Confirm the packaged release before a public release claim; do not use
an old waiting screen to illustrate a completed shipment.

### 6. Tracking from agreement to handover

Local candidate update (not live evidence): the shipment owner creates customer
links. The transporter and driver use **Tracking activity** to see link creation,
sharing started, link openings and owner-side opening timestamps; the owner sees
provider/driver openings. This is a last-90-days access history, not a read
receipt, proof of recipient identity or confirmation that a shared link was
delivered. Customer links never grant proof access or workspace membership.
Do not film a provider sending a customer link to an already attached owner.


Tracking is a separate shared record. Film the following from buyer, transporter, driver, and recipient contexts with the same synthetic shipment reference. On web the buyer uses `/app/business/tracking` and `[id]`. The provider uses `/app/provider-shipments`, `new` and `[id]`. In mobile use **Tracking**, `/business-tracking` for business or `/shipments` for provider, with the shipment detail reached from the real list. `/track` and `/track/[id]` are public entry points into verified recipient access.

To reopen an older provider shipment, use the page controls or search for its
exact Loadgistic reference. When GPS interruption review is available for a
fixture, open **Contact Support** from its case and show the attached case
reference separately from the editable message.

| Scene | What happens | What to say |
| --- | --- | --- |
| Start from a real context | From a shared current or planned trip, choose **Start Tracking request**. Review the editable cities and selected vehicle, enter the cargo and date, choose **Continue to request**, then send the request to the vehicle shown. A longer trip allows one passing city in Tracking. Buyers and providers can also start Tracking for independently agreed work from their Tracking workspace. | “Start Tracking once the work is agreed.” The transporter reviews the request before it connects. |
| Other party reviews | Transporter or shipment owner reviews the request, confirms the correct vehicle and scope, and accepts or declines as available. | “Both sides know what is being agreed.” Status-only tracking is a real choice. Location is optional within the agreed scope. A pending request is not accepted. |
| Location and reporting terms | If the specific build exposes the agreed offline threshold or loss-of-signal terms, select the matching synthetic scenario and show both parties’ decisions and the saved agreement. | Use the actual selected value and scope. A location gap is a signal for review. Avoid promising automatic fraud proof, suspension, law-enforcement dispatch or guaranteed connection. Check hosted schema and release evidence before including terms-dependent claims. |
| Driver records progress | Open the shipment as its assigned driver. The compact overview shows its reference, Current/Next state and map. Open **Tracking update** to record pickup, loading, travel or unloading; **Current location** inside that task holds privacy-radius and location retry controls. Use the in-app camera at Loading and Unloading, review the photo, then save the step. Point the test camera at a fictional load or arranged local test scene. If a browser save cannot be confirmed, use its saved-state check before trying again. Closing/reopening retains the staged photo and checkpoint, but saving still checks its age, assignment and current step. For a delay, show the last saved step and the next recommended step. | “The driver photographs the load and records the milestone.” Status-only tracking works without location permission. Authorized viewers can see that the photo was taken in the app. The photo does not verify a pickup or delivery address. |
| Broker or shipper opens a shipment | Tracking → select the saved session → **Shipment progress**, **Customer links**, **Review the provider**, or Support as permissions allow. | The selected record fills the workspace. Back restores the collection. Start a new request from the collection or the exact Dispatch route, then return to the new record. |
| Buyer reviews and handover | Business opens the saved timeline, reviews permitted proof, approves unloading/handover or uses the issue path. A completed shipment moves to history. Show review stars and optional comments privately, then public aggregate stars if eligible. | “Review the handover and keep a record of what happened.” Use a prepared completed shipment for ratings. A review signal is not a guarantee about a future load. |
| Review viewing activity | Open **Tracking activity** from the shipment. Show **Opened by an external party**, **Opened by load owner**, **Opened by transporter**, or **Opened by assigned driver** as the entitled side permits. | History uses server timestamps, including seconds, for the last 90 days. It records openings and sharing started, not delivery or proof that someone read the page. Do not invent historical viewing events. |
| Recipient follows | Use the scoped link and verification flow the sender provided. Complete the actual prompt away from camera, then show route/status or permitted shared progress. | “Share progress with the people who need it.” The link and separate code authorize one shipment and have expiry/revocation; they do not identify the person who opened them. Use a synthetic recipient that the owner authorized. |

On the current local web candidate, the provider record no longer presents every
section below its map. Open **Shipment details** for cargo, vehicle/driver,
dates, owner or eligible Add partner, **Tracking agreement**, **Tracking
activity**, Support and permitted shipment corrections. Open **Shipment
progress** for dated events and proof; closing a proof returns to the same
history. A closed record's **Completion record** contains **Email updates** and
the review/dispute state. Email Sent/Pending/Delivery failed does not describe
the load's progress. An unloading record keeps its waiting state visible and
provides the eligible **Ask the team to review** task. Overview breadcrumbs and
Close return one level with the record still selected. Use the installed build's
actual layout when filming; a locally verified layout is not proof it is live.

The local owner overview now puts the latest unloading proof beside **Approve
unloading**. Use **Shipment details** for dates, **Tracking agreement**,
**Tracking activity** and Support; use **Shipment progress** for the full dated
history and other permitted proof. **Customer links** is the owner's sharing
task. Close/Back restores the same shipment and drafts. In the business shared
collection, staff see their authorized projection rather than owner controls.
Native follows these same task groups with a fixed return header; inspect the
actual installed version before recording a native release claim.

The local candidate also restores foreground Phone reports for fleet-managed
drivers who cannot edit capacity. Their Available Home view updates only while
visible with Phone selected and the current assignment intact; opening a signal
or editor pauses automatic reporting. Updates preserve the fleet owner's space
estimate and planned work. This web behavior is locally qualified and awaits
publication; it does not promise browser background location collection.

A fleet-managed driver who cannot edit planned work can still inspect the saved
planned route from the map. The focused review shows estimated reserved space,
provided journey dates and ordered stops, with Close as the only action. This
web repair and matching native R7 review are locally qualified, including actual
installed 320dp Android review and return to the same custom map position. Final
signed/Play-installed acceptance and publication are separate. A reserved
percentage is an estimate, not loaded cargo.

For the browser phone-location task, permission or reporting
failures show their recovery instruction beside **Retry location** inside
**Current location**. Show the saved approximate radius and actual reporting
state; an unsuccessful or throttled retry is not a newly saved location. This
repair is in the published web source; native background reporting still needs
its own installed-app acceptance.

In the provider's Tracking workspace, open an older shipment by paging through history or searching its exact Tracking reference. If testing a negotiated GPS interruption scenario, open Support from the exact case. Keep the case reference attached to the conversation when the user writes their own message.

Also rehearse Tracking with a passed-through stop, two agreements on one vehicle if the fixtures permit, a declined/revoked case, and no-location mode. Capacity can contain multiple route stops and pickup/drop preferences. A standard tracking record has its own smaller stop/proof model. Avoid inventing a per-stop proof capability from capacity’s longer list. Do not use a deep link from a real customer’s inbox.

On the local native guest Dispatch preview, opening **Vehicle filters** hides
only the promotional introduction so the map stays visible above the sheet.
Closing or applying filters restores that introduction. The same map remains
mounted. Browser and installed 320dp Android debug-runtime qualification pass
on the local R6 candidate, including Close/Apply restoration and preservation
of the map position. Code 16 is Play-installed on Internal and its guest map and
filter layout were checked; the build is available to selected Closed testers.

Guest entry uses **Tracking ID** plus **Tracking code**. Use the privately issued
opaque ID and its code; a public `LGT-…` shipment reference is not that ID and
grants no access. Opening the owner's shared link asks only for the code.
The agreed terminology is restored locally in `9206255e`. Actual web journeys
and installed Android English/Oromo entry checks pass, including code-only
entry from a shared link. Existing keyboard/footer/Go behavior and access rules
are preserved. This wording is in the published web source and Play-installed
Internal build. Do not use the earlier
**Tracking link** label in new copy.

The earlier local `40979fce`
repair addresses an incorrect access-ended notice on a fresh link and
keeps **Open tracking** above the keyboard with one action footer and keyboard
Go submission. Focused web and short-phone Expo checks, 742 native tests, types,
lint, translations and canonical export pass. Installed Android on `40979fce`
also passes fresh-link entry, English/Oromo keyboard clearance, invalid-code
draft retention and corrected Go access to the exact shipment. Evidence is
sealed, normal guest/device cleanup is complete, and the temporary capture link
is revoked without changing earlier links or shipment history. This is local
installed-emulator qualification, not a published or Play-installed release
claim. Use the proposed screenshot manifest for the captured store replacements
and verify the exact signed release before claiming tester availability.

For the coordinated 1.4.0 release, confirm the installed app version before
recording photo evidence. Android 1.3.2 cannot complete the new capture-challenge
workflow after the backend upgrade. During a Play review gap, use the tested web
camera flow; do not imply that refreshing the old app enables it. Pilot drivers
must install the available Closed 1.4.0 release before live operations. Internal
allowlisting does not automatically enroll or update a Closed tester. This
compatibility finding follows the old client and new server source; it is not a
claim that every old-client workflow was retested on an installed device.

### 7. Trust, Support and internal operations

These surfaces are for understanding how the product is operated. Film operator UI for internal training from local synthetic data. For an external ad, show the customer’s verification badge, document status, or Support outcome unless internal access is part of a separately approved piece.

| Surface | Go to | Workflow and boundary |
| --- | --- | --- |
| Platform overview and Accounts | `/admin` → Accounts → `/admin/operations` | Search synthetic people, workspace @handles, vehicles, drivers, Capacity, Preferred routes and Tracking. Open the exact record and show what the permission allows. Filters and back links matter more than aggregate counts. |
| Work queue | `/admin/attention` | Open Needs attention, follow a documented fixture into its actual owning queue, and return. Do not make up an automatic decision from a queue label. |
| Trust and content | `/admin/reviews`, `/admin/verifications`, `/admin/reviews/content`, `/admin/ratings` | Review identity/business/vehicle evidence, a request for more information, moderation or rating dispute when available. Capture the staff view and resulting customer status in separate clips. Private files require the current record permission. |
| Operations and recovery | `/admin/operations?view=TRUCKS`, `?view=DRIVERS`, `?view=TRACKING`, `?view=CAPACITY`, `?view=ROUTES` | Inspect an assignment, signal, or shipment issue. Exercise a permitted, reasoned recovery on a synthetic record. The inventory Back action restores the staff member's search and page. A staff user can have one permission without another and private map access remains scoped. |
| Staff team | `/admin/support?tab=team` | Create local Staff, set permissions such as Customers, Operations, Trust, Support or Featured, and sign in as that user to verify the visible tools. Use the full local admin for alternate assignments and escalation. |
| Customer Support | Web `/app/support`, phone Support via More or `/support`; staff `/support`, admin `/admin/support` | Open a synthetic shipment in signed-in Tracking and choose **Ask Support about this shipment**. The case shows its reference and status. Show the agent’s reply and the closing note the member sees. The staff shortcut to the shipment requires Operations access. Use a synthetic attachment only when needed. Support also helps with account and GPS setup questions. |
| Devices and example activity | `/admin/devices`, `/admin/demo` | GPS device registration/assignment follows the exact provider and device authority. Example activity is a read surface for synthetic system status. Never display identifier values, gateway tokens or internal dashboard logs in campaign footage. |
| Featured and sponsors | `/admin/featured`; public `/featured` | Inspect the programme lineup, publishing controls, status and sponsor placement. Use a cleared fictional preview. Distinguish an on-site lineup from a confirmed external broadcast. |
| Privacy, account safety and historical screens | `/admin/privacy`, customer Account and `/delete-account`; confirm other paths from the current nav. | Explain what the user can request and the record-specific admin scope. Old applications, billing, transport-request and capacity-network URLs can be compatibility or historical surfaces. Prove the action still exists before filming it as a new feature. |
| Personal account details | Signed-in Account on web, then **Edit details** or **Edit your details** | Use a synthetic member and keep the login email and account phone off campaign screens. On narrow screens, Account sections wrap into view. Show the save finishing before closing the editor. An interrupted save can be checked against the same member's saved record before editing continues. |
| Alerts | Account and actual transaction screens; compare local Mailpit, app inbox/drawer and Android permissions where available. | Capture the trigger, the one intended recipient, and the action it opens. Candidate alerts include invitations, Tracking decisions, updates, photo requests, Support and Capacity reminders. Describe a channel only when the scenario delivers it. Do not assume all events send email or push. |

## Fresh data and example ownership

1. Pick a coherent story with one workspace, provider, vehicle, driver, route and shipment. Prefer the prepared local examples and use unmistakably fictional names for new scenarios. Choose one dated current route and at most one upcoming planned route with realistic stops and estimates. Cargo-space photos belong to the current route only; shipment Loading/Unloading proof remains separate. Keep public service corridors independent of the work routes.
2. On the existing isolated local stack run `npm run db:examples:check` to rehearse, then `npm run db:examples:refresh` for the supported local refresh. Reopen the affected record in the user-facing UI and confirm dates, source, status, geometry, capacity and audiences. Use the [example refresh runbook](EXAMPLE_NETWORK_REFRESH.md) and [authored scenario fixture](../../resources/fixtures/example-network-operations.json). Refreshes preserve privacy and existing ownership; they are not a reason to reset the database.
3. Confirm operator-managed status through the server-owned fixture markers and exact account/vehicle binding. A familiar business name, plus-address, “demo” in a label, public listing, video appearance or access to an account does not establish permission to edit it. A Play reviewer workspace is a separate private role scenario. If a record is missing from the approved inventory or has moved from one owner to another, select a known local fixture and ask engineering to review the binding. The handbook does not assert that every hosted account is synthetic or marked.
4. When the story needs a new account, start with the normal flow in the local workspace. Use local Admin/Trust only for that fixture’s approval, or use the guarded fixture import for scenarios with several actors. A future **marketing fixture operator** could create sandbox-only example accounts, tag only records it created, and submit synthetic evidence without Super Admin access. Treat that as a proposed capability. Keep tagging server-owned, with audited actor, target and provenance, and preserve real-account, private-file and production-operation boundaries.
5. Keep synthetic screenshot data internally consistent with the saved state. Use the app clocks and permitted location source. Document intentional examples such as no grants, expired evidence, no photo and Off Duty. Approved GPS/phone simulation may change example positions during a take. Use a predictable isolated fixture and preserve that provenance. The seven nonlocation simulator lanes remain off; do not restart them for a recording.

## Capture and motion design

**For each piece, deliver** a one-line audience and goal, one feature claim with evidence, a short script or voiceover, a shot list with actor and starting state, clean screenshot/video assets, and proposed crops for landscape and vertical. Record the app version or commit, environment, viewport/device, locale, fixture marker, visible path, action and saved outcome. Keep the project’s [UI patterns](../PRODUCT_MASTER_PROMPT.md#product-boundaries-and-presentation) and actual brand colors.

| Format | Suggested structure |
| --- | --- |
| Product overview, 45–75 seconds | A regular route plus a new job → discover provider → connect and share a vehicle → inspect the route and space → follow the agreed shipment. End with **Sign in** on the public Dispatch preview or the signup action shown in the chosen workflow. |
| Broker ad, 15–30 seconds | One lane, one partner, one clear better decision. Start with “Need room on a route you run?” Show search → vehicle → current space and departure → contact/Tracking at the appropriate step. |
| Enterprise explainer | Empty workspace to a private partner network, show two colleagues with different responsibilities and one shared shipment timeline. |
| Fleet onboarding | Draft vehicle → assignment → source and permissions → publish to one partner → buyer sees the shared vehicle. |
| Independent driver short | My capacity → choose a route and report space → preview approximate position → shipment milestone from the phone. |
| Quick guide | One task, one starting state, one action, one result. Use the actual label on screen as the caption. Separate permission and exception variants from the happy path. |

Capture clean holds before and after each action. Record at stable native scale with a cursor or touch cue only when it helps. Keep one primary focus per shot. Use maps as orientation, then isolate the relevant card or route. Use purposeful focus moves, restrained zooms, readable text, recognizable route colors and accessible timing. Preserve the action, the result and a way back. A screen recreation can improve legibility and reframe a panel. Keep visible fields, labels, states, and permissions faithful. Mark conceptual additions as illustrative and keep them out of claims about the current product. Prepare master exports for 16:9 and 9:16, with captions and readable mobile safe areas. Use cleared photos, proof illustrations, maps with attribution, and rights-cleared music or voice.

Capture no raw credentials, codes, invites, customer phone numbers, private file URLs, real proof, precise private coordinates, tracker serials, Supabase console credentials, browser extensions, or inbox UI. Check each export frame by frame around transitions, error messages and browser bars. Keep raw takes in the task’s ignored local assets directory. Use the actual screen and current workflow tests to guide any repeatable browser capture. For downloadable Play listing screenshots use the exact installed Android candidate, actual device pixels and the [store asset contract](../../resources/marketing/google-play/listing-en-US.json). Product artwork is in [the app’s marketing asset folder](../../public/marketing/). Check the usage rights and provenance of each asset before reusing it in a campaign.

## Verify and maintain this handbook

When workspace creation, document submission or starting Support cannot confirm
the saved result, use the screen's refresh/check action before repeating the
write. The draft stays available while the app checks for the saved record.
Changing a document category clears its old attachment and details; select new
evidence for the new category. These recovery states are useful for training
pieces, but do not describe them as new transport services.

The business document uploader names the selected business and its `@username`.
The December 6 local candidate requires all three current business reviews for
brokers and enterprise shippers, while transporter document reviews remain
optional. This policy is not a claim that the held candidate is already live.
Existing agreed Tracking and Support stay accessible while documents are updated.
Keep that identity visible when explaining which workspace is being verified.

For an unconfirmed capacity save, show the check before another attempt. Web
**Refresh** closes the editor and reloads the saved workspace; reopen **Current
capacity** to review it. Mobile shows the latest report and permits **Continue
editing** only when its original report is unchanged. A newer report needs a
fresh review before editing. A planned-route editor also requires refresh after
an uncertain save and removes old route controls after a confirmed access denial.
Do not present an interrupted submission as a successful save.

An unknown web link opens a short localized recovery page with Open workspace
and Support. A failed page also offers Try again. Open workspace uses the
ordinary sign-in entry, which resolves an existing session to its permitted
workspace. Neither recovery screen reveals private record details. Phone web's
More navigation remains a bottom sheet, with contained keyboard focus and a
visible Close control. Check translated captures using the language selector.

- Before each shoot, verify the exact commit or published version and the role’s account state. Finish each journey back through the correct role and verify the saved result. Record one denial or empty case to prove the scope. Examine the real screen at desktop and phone sizes. Use native testing when the story depends on Android behavior.
- Update this handbook in the same change whenever feature steps, role access, routes, labels, public claims, notification behavior, example data or capture prerequisites change. Revise the affected storyboard and fixture steps together. Note source and hosted evidence separately, and label future concepts as planned. Do not re-record everything for an unrelated code change.
- Engineering records the affected section, exact source/target, new fixture proof and verified screens in the change review. Marketing uses that evidence to decide which existing pieces need replacement. Agency and AI handoffs should point to this file and provide only scoped, separately managed access.

Primary references are the [product brief](../PRODUCT_MASTER_PROMPT.md), [authorization matrix](../AUTHORIZATION_MATRIX.md), [feature and tests index](../../specs/TRACEABILITY.md), [directory and network regression](../../tests/e2e/private-capacity-entry.spec.ts), [business parity regression](../../tests/e2e/business-runtime-parity.spec.ts), [mobile destination map](../../apps/mobile/src/navigation/destinations.ts), [operations audit](../PLATFORM_OPERATIONS_AUDIT_2026-12-01.md), [Support operations](../SUPPORT_OPERATIONS.md), [Android lab](ANDROID_DEVICE_TESTING.md), and [Featured runbook](FEATURED_PROGRAMME.md).

### Fleet map and signal inspection — December 6 local candidate

Provider **Manage partners → Shippers & brokers** is a read-only directory of
eligible businesses and reviewed document summaries. It does not send a
connection request. A broker or enterprise discovers a transporter and initiates
the eligible connection; a provider can respond to an incoming request or use
the scoped invitation workflow. An unassigned fleet driver's directory view
does not grant fleet, vehicle-sharing or connection-management authority.

Connections are shown eight per page, with active relationships before past
requests. A bookmarked page can be reopened. Vehicle-sharing recipient choices
include accepted partners beyond the first page. Do not infer a network's full
size from the number of visible cards. If opening a legacy shipment's Tracking
agreement fails temporarily, **Try again** retries its same scoped session; a
transporter still cannot create shipment-owner customer links.

A fleet owner opens Vehicles in List first and can switch to Map without losing
roster filters. Selecting a vehicle keeps that map mounted. Call driver, Manage
vehicle and Start Tracking belong to the selected vehicle. Map lines and the
labeled signal controls open the same focused detail: Current Location, Current
route, the one Planned route, or Preferred route/area. Several preferred signals
use a chooser rather than repeating whole itineraries in the vehicle overview.
Manage vehicle is the deliberate entry into editing; Starting Tracking checks
the exact eligible vehicle and leaves shipment places for the user to choose.

Use current-route cargo-space photos only. A future percentage is an estimate
of reserved space, not proof that cargo is loaded. Starting the planned route
requires a new current-space confirmation. Continue current route changes its
existing timing; it does not complete a shipment or silently promote a plan.
Fleet-level preferred coverage currently authors Routes. A vehicle/driver can
have a preferred Route or Area, alongside effective inherited fleet routes.

These additions are verified in the local candidate. Do not describe them as
released until the release record identifies the deployed web version and the
installed Android artifact. Use the latest populated local records for captures;
retain the single page-level example disclosure and the actual photo timestamps.

The December9 restricted Driver Home early-click repair is included in the
published web source `81a4b086`: Duty status and Location wait for hydration,
then open their existing saved review and location editor. Desktop and 320px
phone browser qualification is recorded in release progress. This web repair
does not establish native background-location behavior or change consent.
