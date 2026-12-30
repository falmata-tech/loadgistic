# What a transporter can learn before accepting a logistics partner

**Local review, December 23, 2026.** A transporter needs to answer three questions. Is this the right business? Can we work together? Which vehicles will I share? Each is a separate decision. This review covers the development tree. Check deployed revisions separately.

## What appears in Discovery

| Who is looking | What they can find | What happens next |
| --- | --- | --- |
| Visitor | Published, eligible, managed examples only. Search by name, @username, city, service or words in a published route description. | Inspect an example. Sign in to use a real account. No real callback numbers or automatic partner requests. |
| Member | Active logistics teams with a current eligible owner and business handle. A basic result has the business name and @username. A marked sample also has its example badge. | Search or browse without knowing an exact username. The saved preference to hide examples takes precedence. |
| Transporter owner | A verified business may receive a request even when it has only a basic listing. A connection requires acceptance. | Add to Network, then choose individual vehicles. An active partnership by itself conveys no private location, capacity or tracking rights. |
| Company driver | Can inspect listings within their account access. | No management action just because the directory is visible. |
| Logistics team owner | The business identity appears automatically. A catalogue office city and three current approvals enable publication of optional profile information. | Manage profile → Edit profile → Save draft or Publish details. Hide details keeps the name and @username and preserves existing relationships. |
| Logistics team looking for transporters | Eligible transporter identities can appear even if the operator has no visible vehicles. Incomplete individual profiles can fall back to the handle. | Equipment has a separate visibility and authority check. A vehicle needs a preferred area or route to have its own Discovery pin. Private dispatch and GPS data stay separate. |

**Why a member might see no phone number.** The owner can publish a business phone separately from their sign-in information. Demo phone numbers are suppressed. A hidden phone, city or draft service description must never match a search. Basic results have no manager or document data. The older known-account lookup can show limited reviewed information for an eligible published business. A proof file, review note and private account identifier have no place on a public profile.

**Compatibility.** The website and updated mobile client request basic cards for members. Older installed clients expect a populated city or three badge records. They continue receiving the compatible published-card subset. The four-argument legacy reader has guest visibility. The API identifies the member using the authenticated session. A URL parameter alone cannot establish membership.

## How verification works

1. A business owner supplies their national ID, business licence and proof of business location in Account. The business name and username can appear before these are submitted. A teammate cannot use their own identity in place of the owner's.
2. A reviewer with Trust permission reviews the private submissions. The review supports approval, corrections, rejection, expiry and history. Approving a business licence requires a rationale.
3. The current evidence for each requirement must be approved. A replaced file stays in the history. A reviewer cannot make an old licence count by approving it after a newer pending or rejected upload.
4. Current approvals gate network use in both directions. Publishing optional details is independent. A lapse suppresses those details, stops new authorizations and leaves historical relationships intact. Existing agreed shipment handling requires its own authorization check.
5. Transporter identity documents are encouraged. Vehicle authority and operating-model restrictions are separate. Do not apply the logistics business rule to a self-managed driver.

**Evidence.** A local rollback test reproduced approval of an obsolete licence in two cases. Three approvals were incorrectly counted. After migration 379 the old decision is blocked, two current approvals remain and network access stays disabled. This finding does not establish that a hosted account was affected. See `tests/sql/business-document-supersession.sql`, `business-directory-privacy.sql` and `public-logistics-directory.sql`.

## Follow-up implementation in local development

The initial audit below led to migrations 384–387. These changes are local. Verify the deployed revision and database before using a screenshot to describe a release.

| User goal | Where to do it | What to check |
| --- | --- | --- |
| Describe the business | Account → Directory profile → Services and coverage | Choose brokerage, forwarding or third-party logistics, the vehicle configurations needed, up to eight service areas and eight directed routes. Save a draft before publishing. Contact information is optional. |
| Find a team | Transporters → Discover logistics providers → Filters | A match can have any selected service and any selected vehicle type. It must satisfy each selected group. A city can be an area or a route endpoint. A route needs both endpoints in order on the same saved route. |
| Check a known account | Manage partners → Find a known account | Select a business and open its canonical profile. Back returns to the previous lookup. The acting role and verification determine which actions are available. |
| Renew evidence | Business documents → a dated, approved document → Renew | Submit a replacement expiring later. The old approval remains valid until expiry or acceptance of the replacement. A pending renewal never extends an expiry. A reviewer can distinguish similarly named documents by business and handle. |

The area filter uses catalogue localities. It cannot infer service to every town between two endpoints. A request for a vehicle configuration describes a business need. It does not establish available cargo, space, rates or a booking. Signed-out access stays limited to eligible examples. Member identity-only rows cannot match hidden profile details. Private reviewer identities remain in their own scope.

## Original findings and follow-up ideas

| Priority | User question | What exists | Smallest useful improvement |
| --- | --- | --- | --- |
| Addressed locally | Does this business need a vehicle like mine? | A business name, optional bio and free-text service coverage. Broker, forwarder and 3PL search aliases. | Allow owners to choose multiple services and commonly requested vehicle configurations from the existing catalogue. Keep the service declaration separate from evidence checks. |
| Addressed locally | Do they work where I drive? | A literal text match on published city, coverage and introduction. It does not know the direction of a business lane. | Add optional origin, destination and areas served using place IDs. Allow more than one lane. Keep general service areas distinct from a particular shipment or an active vehicle route. |
| Pilot feedback | What goods do they move? | Owners can explain it in the bio. | Offer a short list of common cargo and handling needs. Let the owner skip it. Avoid publishing customer names, rates, shipment volumes or real-time loads. |
| Pilot feedback | Why can’t I send this team a request? | Owners see an action when permitted. Otherwise, a short status explains that a request is unavailable without exposing a rejection, document type or reviewer note. | Check whether the status is clear to the first partner team. Do not suggest that verification guarantees payment. |
| Pilot feedback | Where do I look for partners? | Both search paths now lead to the same profile. Compare which entry people use during the pilot. | Keep one entry for discovery, with the authorized review summary on the profile. Retain the legacy route for older clients until usage is measured. |
| Addressed locally | How do staff renew or identify the right evidence? | A current approval can block advance replacement. Some staff search paths use the document title. | Support early renewal without silently replacing a valid proof. Pass the exact review identifier from queues. Show business name, handle and office city together in the review dialog. |

Keep logistics provider discovery list-first. A service area often spans many cities. Putting a pin at the head office could imply there is cargo waiting there. Map-first is useful for trucks and service coverage. A list remains essential for records without a location and for comparing names and dates.

## Operational review

| Workflow | Finding | Remaining risk or decision |
| --- | --- | --- |
| Dispatch search | 14 upcoming trips matched a local filter. For 13 the current percentage differed. Three looked below the requested threshold. Web and mobile now read the matched planned leg in the list. Map pins retain current space. | Keep the trip label next to the estimate. An advance booking is not proof of a loaded vehicle. |
| Fleet and driver assignment | The local snapshot had 152 active Live vehicles. 143 passed the vehicle visibility check. Two drafts were excluded. No driver had multiple active assignments. | An eligible vehicle can still lack a pin. Keep the roster available and distinguish a missing position from a route. |
| Sharing | The snapshot had six accepted connections and seven non-revoked grants. Four grants were effective. The others required current authority and business eligibility. | No live exclusive example was present. The two-recipient SQL test proved that conflicting grants block exclusivity, the excluded team loses access and revocation removes the vehicle. Repeat with two open clients before relying on automatic screen updates. |
| Tracking from dispatch | A handoff carries a permitted vehicle and route. Tracking accepts one intermediate city. | When a route has more stops, the user has to choose. Show the limit before leaving Dispatch and preserve the source route. |
| Tracking and customer access | Status-only and location tracking are separate. The shipment owner can issue a link. Authorized participants can end customer access without cancelling the shipment. | No saved customer link in the inspected snapshot was currently valid. Recheck a fresh link on a separate device and verify owner versus external access timestamps. |
| Photos and location | The current cargo capture is scoped to the route and camera challenge. Older uploads can lack verification. Loading and unloading have separate evidence checks. | Distinguish fresh camera capture from proximity verification. Never expose exact photo coordinates as part of a trust badge. |
| Alerts and GPS | Device, permission, retry, sharing and continuity checks exist. Web alerts depend on an active page. Native push and in-app messages have different destinations. | Before relying on alerts, verify a physical device, screen lock, loss of connectivity, recovery and receipt. Browser notification permission alone cannot promise delivery with the browser closed. |
| Support and Trust | The attention page previously missed the tracking review queue. Authorized reviewers now see a link for pending reviews and holds. A failed queue check suppresses the all-clear. | A document title or waiting-chat link can still open several results. Carry the exact record on these handoffs. |
| Accounts, links and help | Restored mobile routes to fleet management and support, including paged conversations. A failed connection status read offers a retry. | A selected vehicle's driver-access anchor still needs an equivalent app destination. Never silently discard the vehicle. |
| SEO and testing enrollment | Directory profile pages are excluded from indexing. Localized marketing pages and social metadata remain separate. The Android request form sends mail. | Play enrollment requires a human decision. A successful form submission is not an invitation. |
| Language and resilience | Discovery labels, profile controls and failure feedback were updated. Browser timeouts had shown technical text on the account page. | Have native speakers review Amharic, Afaan Oromo and Somali before large campaigns. Translation coverage tests cannot judge natural phrasing. |

## Engineering verification

Use local synthetic users. In guest and member sessions test both searches, direct handles, pagination, hiding examples, document replacement, publication and withdrawal. Test a company driver separately from an owner. Verify both that a private field is absent and that searching for it cannot locate the record. Compare the direct API payload with the rendered item. Use a separate anonymous request context after authenticated tests.

The local source inventory separates route files, handlers, methods, screens, specs and SQL checks. Some handlers are deliberate redirects or retired responses. Counting them is not evidence that every interaction worked. The visual review and test receipts describe the observed subset. This is not a capacity benchmark, a hosted security assessment or an installed Android release sign-off.

## Pilot walkthrough and implementation map

Use a disposable logistics owner, a fleet owner, and a company driver in the same example environment. Use another browser profile for the guest. Record the workspace and actor with each action. Reload the other actor's view after a change. A success message alone cannot establish who can read the result.

| Walkthrough | Expected behavior | Server or database check |
| --- | --- | --- |
| Open Transporters → Discover logistics providers as a guest. Inspect a result and follow Add to Network. | Examples have a badge. The account page opens before any request is sent. Direct URLs for real profiles reveal no business information. | `/api/public/logistics-directory` and the profile route use the same audience. Try `includeBasic=1` without a session. It cannot expand that audience. |
| Sign in as a transporter and search by part of a business name, then by its handle. Repeat in Manage partners → Find a known account. | A basic listing is findable both ways. Hiding examples removes them from the browse results, searches and direct links. Private draft terms, names and numbers must never locate a basic card. | `/api/business-directory`, `provider_business_directory_v3`, `logistics_directory_page` and the account lookup RPCs. Check the totals as well as the items. See migrations 380–381. |
| As a business owner open Account → Workspace details → Manage profile. Save a draft, publish when eligible, inspect it and hide details again. | Before publication and after withdrawal, members can still find the name and handle. A saved business phone can be omitted. No login email or private number is substituted. | `/api/business-workspaces/[workspaceId]/public-profile` checks the active membership and revision. A stale edit must not silently overwrite a newer one. |
| Submit the three proofs and check the same business from a transporter account as reviews are completed. | A partial set does not enable access. A previous approval of a superseded document cannot complete the set. Private evidence stays in review. | `/api/business-workspaces/[workspaceId]/documents`, `business_network_active`, `business-network-verification-required.sql` and `business-document-supersession.sql`. |
| Send one connection request as a transporter owner. Reopen the profile and compare with a company driver. Accept it from the business workspace. | Only an authorized actor can send a request. A pending request must stay pending on refresh. Acceptance alone does not put the fleet on the dispatch map. | `/api/public/logistics-directory/connection` checks verification and the example boundary again on write. Pair locking prevents duplicate current relationships. |
| Share one authorized vehicle, then withdraw sharing. Check both the map and direct vehicle access after each action. | The team sees only currently authorized signals. Sharing the vehicle with the team leaves the discovery pin and preferred coverage independent. | `/api/business-workspaces/[workspaceId]/capacity`, `business-capacity-sharing.sql`, `example-private-network.sql` and `capacity-viewport.sql`. Migration 382 checks the exact active owner relationship before classifying the pair. |
| Open a shipment on a small phone. Check the route, open the middle stop, then return to the shipment list. | Stop numbers correspond to the visible route card. Full place names stay available on demand. A completed shipment does not claim a current live position. | `/api/tracking/sessions/[sessionId]`, `tracking-route-map.sql` and `web-tracking-source-marker.test.mjs`. |

## What we tested locally

The source inventory covers 87 web pages, 42 mobile routes, 258 server handlers and 42 feature specifications. Of the handlers, 256 serve API paths. The other two serve help and social previews. A route in the inventory may be a compatibility redirect or a retired endpoint.

- The project quality check passed, including all 2,294 tests, the source and workflow checks and web type checking.
- The mobile type check and 96 focused tests passed for business workspaces, provider home and dispatch rows.
- The local review gallery contains 49 screenshots and the latest results for 133 database scenarios. The database checks ran in rollback transactions over successive local schema versions. Affected suites ran again after the corresponding migration. The gallery keeps the elapsed time and outcome per scenario.
- The browser rerun passed all four owner and company driver journeys across desktop and phone. The phone search field loaded cleanly when the screenshot tool left its caret styling alone. The desktop check waits for the selected tab after navigation, since the new URL can arrive while the loading state is still visible.

| Check | Observed outcome |
| --- | --- |
| Member versus guest | The signed-in lookup returned 29 logistics teams. Fifteen had only basic listings. Their lookup records contained business identifiers, name, handle, kind and example status. No manager, document fields, city or phone were returned for those records. The matching profile screen showed only the identity and applicable actions. A guest request with the same option still returned only published examples. |
| Owner and reviewer | A temporary owner submitted three proofs. The first two approvals kept dispatch locked. The third unlocked it. In a separate owner walkthrough a draft could be saved, published, inspected and hidden again on the website and Expo browser preview. The phone layout was checked at 320 pixels. The temporary businesses were removed. |
| Discovery and return | On both phone and desktop the fleet owner could inspect a team and the company driver could browse without acquiring owner actions. Known-account search retained the entered handle after the initial page load. Going back and opening vehicle sharing returned to the intended partner tab. |
| Current and future capacity | The list used the matching planned trip. The map continued to represent present availability. Numbered shipment stops kept names accessible on small screens without placing overlapping labels across the route. |
| Sharing and search at volume | The viewport regression created more than 1,000 candidates, located the older matching vehicle and checked the wrong recipient. It completed in 336 seconds on the development machine after earlier timeouts. This includes fixture generation and rollback. |

### Why the database changed

Migrations 378–381 cover service matching, superseded documents and the two directory reads. Migration 382 limits the partner check to active relationships with the owner of the selected vehicle. Migration 383 looks up the selected vehicle before running the eligibility checks for each matching capacity report. Both preserve the authorization checks.

In one repeatable-read comparison, the old and new capacity query returned the same 88 complete rows in the same order. Elapsed time fell from 8.78 to 2.64 seconds locally. That single database comparison gives a direction for further profiling. Measure end-to-end response times with concurrent member searches before expanding the pilot.

### Decision before broader onboarding

Run a supervised pilot with one logistics team and a small group of transporters. Require a staff member to perform a real review in the intended environment and two participants to prove the sharing and withdrawal cycle before relying on live dispatch. Keep manual phone coordination available during the pilot. Confirm the installed Android build, alert delivery, background location and access expiry separately. The inventory and screenshots are engineering evidence for the local build.
