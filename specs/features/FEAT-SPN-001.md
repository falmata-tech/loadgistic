---
id: FEAT-SPN-001
title: Sponsor placements retirement
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-ADM-001, FEAT-FTR-001, FEAT-MKT-001, FEAT-PRV-001, FEAT-VER-001]
problem: The programme is retired. Old links and cached permissions must not continue to expose advertising or schedule actions.
behavior: Remove public and staff interfaces, automation, data endpoints and permissions. Retain historical records for controlled recovery. Preserve independent account access and financial controls.
contracts: [SponsorRecord, SponsorKind, ProviderSponsorReference, ExternalSponsorAdvertisement, SponsoredPlacement, SponsoredProviderEligibility, SponsorAdminCommand, PublicSponsorProjection, FeaturedSponsorBreakAssignment]
observability: [retired_route_status, application_role_denial, staff_permission_preservation, absence_of_scheduled_work]
rollout: Remove app callers and jobs before applying migration 375. Rehearse restoration with a compatible server in isolation before rollback.
---

# Sponsor placements retirement — December 21

This decision supersedes all programme requirements below.

Given an anonymous visitor, member, administrator or staff member, when
they open the product, then no programme link, marketing placement, settings
or staff permission appears. Old addresses must reveal no record data.
Given a legacy client, when it requests a retired operation, then it cannot
load, create, edit or publish a lineup, broadcast or advertisement.
Given a scheduled job or API role, when it tries to access the retired
programme, then there is no accessible RPC or table. Subscription assistance,
active accounts, private sharing, tracking and unrelated staff access survive.

## Historical reference only

## Sponsored transporters

### Scenario: sponsorship is clearly identified

Given a visitor opens Featured transporters\
When either the website or the app loads the demo\
Then no sponsor identity, action, editorial text, artwork or schedule is returned.

Given an active member opens Featured transporters\
When sponsors are projected\
Then the section is labeled Sponsors\
And it appears in a compact command-style panel to the right of the featured-provider board rather than sharing the billboard surface or changing ordinary Market order\
And on narrow screens that panel follows the featured board and shows one sponsor at a time\
And its mobile heading, cards, and responsibility reminder remain compact enough that the panel does not become a second full-height content section\
And every sponsored transporter card offers one View profile action\
And the profile action opens the transporter’s profile, which owns its vehicle list\
And every outside advertiser card shows its administrator-supplied business name and concise description plus only its validated HTTPS website and public phone actions\
And sponsorship does not mean Loadgistic recommends, certifies, guarantees, or ranks the provider\
And the due-diligence reminder remains visible.

### Scenario: administrators manage one sponsor catalogue

Given an administrator wants to add a sponsor\
When they select an eligible Loadgistic transporter or choose Outside advertiser\
Then a transporter sponsor stores only the linked provider identity\
And an outside advertiser requires a business name, a bounded description, and at least one validated HTTPS website or public phone number\
And exactly one sponsor kind is stored\
And staff without the Featured grant and other unauthorized accounts are denied without creating or changing a sponsor\
And create, update, disable, and validation outcomes are audited\
And each save or disable runs atomically through a service-role-only Supabase command that rechecks current Featured authority, date overlap, position, sponsor kind, and current transporter eligibility.

### Scenario: administrators control placement and timing

Given an administrator prepares a sponsorship\
When the sponsor, start date, end date, position, and active state are saved\
Then the date range is inclusive and interpreted in `Africa/Addis_Ababa`\
And no more than five active placements occupy one programme date\
And sponsor and position are unique within an overlapping date range\
And staff without the Featured grant and other unauthorized accounts are denied without changing a placement\
And save, reorder, disable, and expiry outcomes are audited.

### Scenario: sponsorship cannot buy around trust rules

Given a sponsored Loadgistic transporter is scheduled\
When public eligibility is evaluated\
Then the provider must retain the same published profile, base-region, public-contact and active-vehicle eligibility as a featured provider\
And optional transporter documents are shown truthfully; an otherwise eligible single-Live-vehicle provider is not excluded for missing reviews\
And sponsorship never bypasses the separate qualifying-authority safeguard for additional Live vehicles\
And the provider is evaluated independently from the daily truck-type roster\
And payment state never substitutes for missing eligibility\
And a provider omitted for ineligibility is not silently replaced\
And an outside advertiser is not presented as a verified transporter and receives no transporter badge, truck count, review, or Market action.

### Scenario: public sponsorship projection is bounded and safe

Given eligible active sponsorships overlap today\
When a signed-in user reads Featured transporters\
Then at most five placements are returned in deterministic administrator order\
And a transporter placement contains only provider identity, public profile image, general city and region, provider type, public review summary, listed vehicle count, and microsite handle\
And an outside-advertiser placement contains only the saved public business name, description, HTTPS website or social page, public phone, and optional approved artwork\
And exact coordinates, account data, evidence files, administrative notes, payment records, and private contacts are absent.

### Scenario: programme interludes name managed sponsors

Given the featured schedule contains one or more programme interludes and active sponsors exist for that day\
When the administrator opens the generated schedule\
Then each programme interlude names one active sponsor in deterministic rotation\
And the member schedule may use the same safe sponsor name without exposing admin or contact-only fields\
And no sponsor assignment changes provider presentation duration or order\
And a day without active sponsors retains a generic Programme pause.

October26 timing follow-up: sponsor mentions share FEAT-FTR-001's accepted
evening programme window and budget. They never extend the programme or reduce
a chosen provider below its minimum airtime. Sponsor identity/eligibility and
safe projection remain unchanged; timing qualification belongs to FEAT-FTR-001.

## Contract ownership

- Signed-in members see sponsors beside Featured transporters on wide screens and below it on narrow screens
  when a placement is active. A wide page with no current placement still shows
  the Sponsors section with its empty state. A compact view reserves this space
  for the programme when there are no active sponsors.
- Administrator: sponsor catalogue plus bounded schedule, position, and active state
- Application services: sponsor-kind validation, overlapping-date validation, provider eligibility, safe projection, schedule attribution, and audited managed commands in the platform admin port
- Persistence: additive sponsor catalogue and sponsor-placement schedule tables
- Tests: repository authorization/eligibility, safe projection, and focused desktop/mobile E2E

## November 18 · Featured sponsor cards

BASE-IAM-001 / FEAT-FTR-001. Admins and staff with the existing Featured grant
manage placements from Featured settings. Given a saved placement, opening Edit
recalls its details, date range, position and artwork. Saving updates that
placement and writes the existing audit event. Cancel preserves saved details.
Revoked staff and other roles cannot save or disable placements. The focused
catalogue reads the dated sponsor schedule without loading truck/driver roster
evidence. After a save or disable the form returns directly to the catalogue.

Given active, eligible placements for today's region and date, the member view displays
one sponsor at a time on desktop, phone web and Expo, including an unpublished
or empty provider day. Every eight seconds the next placement appears in order.
Manual navigation remains available when paused or reduced motion is enabled.
Advertisers can supply their public phone and an HTTPS website or social page.
Allowlisted workshop artwork is optional. The card does not affect provider order.

Roll out the nullable artwork column and revised save command before the app.
Older placements and clients remain valid. Reverting the app leaves the column
in place and retains placements, audit history and existing permissions.
Synthetic examples are installed only in the local demo.
