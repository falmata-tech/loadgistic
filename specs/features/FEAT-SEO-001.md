---
id: FEAT-SEO-001
title: Public search discovery without private workspace indexing
related_ids: [BASE-FE-001, BASE-BE-001, BASE-DEP-001, FEAT-IAM-001, FEAT-MKT-001, FEAT-PRV-001, FEAT-FTR-001, FEAT-TRK-001, FEAT-LNG-001, FEAT-ENT-001]
problem: Visitors need useful public pages in search results without exposing email feeds, shipment records, account screens or endless filter combinations to indexing.
behavior: Public marketing pages and directory landing pages use server-rendered content, crawlable links and canonical URLs. The production sitemap lists only these pages and their supported translations. Individual profiles, including demos and aliases, have generic titles and no indexing or social previews. Account, API, authentication and filtered views also stay out of search.
contracts: [PublicSearchMetadata, PublicCanonicalUrl, PublicSitemap, SearchRobotsPolicy, WorkspaceAreaNavigation]
observability: [public_metadata_status, sitemap_route_count, private_noindex_header, navigation_return_result]
rollout: Implement and test locally; review actual desktop and phone Chrome navigation and response metadata before full release gates. Deploy configuration and application together only through the existing approved release process. Roll back presentation and search metadata independently of authentication; never weaken record authorization to make crawling work.
---

## January 1 — translated navigation

Opening a translated page directly may update the visitor's language.
Reading a link in the background must preserve the current preference.
Check browser prefetch, component requests and clients without Fetch
Metadata on a compiled build. When the destination is unknown, require
an explicit request for an HTML document before saving the language.

## December 30 — rapid navigation

Render the initial metadata inside the document head. A visitor may open a
profile as soon as the directory is usable. After navigation, only the
destination title and indexing instructions may remain. Check for leftover
metadata in both the head and body. Keep metadata generation independent of
remote profile reads so it does not delay first paint.

## December 27 — separate workspace URLs from public previews

The unfiltered public directories use one branded page title and localized
social cards. Filtered results point to their clean public landing page
without advertising a social card, alternate language URL or homepage identity.
Both audiences’ Partners tabs and dispatch links have no search canonical,
preview or alternate. The first view value wins when links repeat that key.
A selected driver's tab uses the capacity reporting title. Only the fleet
overview describes fleet management.

## December 21 — public workspace header and service directory

This decision supersedes previous instructions to promote Featured or sponsors.
Given a signed-out visitor, when moving among Discovery, Dispatch, the
transporter workspace and the logistics directory, then one shared heading
and summary sit above two task links for the selected audience. On small
phones keep the text accessible and prioritize the task links. Keep distinct
metadata for each indexable route. Profiles, tracking, account entry and About
keep their task-specific content. Exclude programme URLs from the sitemap,
social previews and alternate language links.

Given a fresh example refresh, when browsing the logistics directory, then
brokerages, third-party logistics providers and forwarders are represented
with distinct service areas. Exercise the next cursor. Hiding example
listings must exclude them before counts, search and direct profile reads.
Re-running the refresh preserves identities and creates no duplicate records.
Roll out with FEAT-FTR-001 and FEAT-SPN-001 retirement, keeping NR-95 in force.


## December 20 public search checks

Check server-rendered titles, descriptions, canonical links, translated
alternates and sharing previews in English, Amharic, Afaan Oromo and Somali.
Use the same business terms in search and on the page. Keep retired pages out of search metadata. Check the homepage organization,
website and application structured data against accessible features.
Exclude individual profile names, contacts, live capacity, private dispatch,
tracking and filtered results from public previews and the sitemap.


# Public search presentation — October18

Status: local implementation, focused checks and actual integrated Google Chrome
desktop/phone navigation and metadata checks pass. Owner visual review of the
connected screens and full release gates remain pending. No production indexing
or ranking result is promised.

## Public pages and useful content

Given a visitor or crawler opens a public directory, About or Featured transporters page\
When the initial document is returned\
Then its real page heading and concise explanation are present in server-rendered HTML\
And navigation uses accessible anchors with real href destinations\
And the map remains the primary discovery and dispatch surface without hidden keyword text,
fabricated structured data, doorway pages, counters or testimonial claims.

Given the configured origin is the official Production site\
When a public page returns metadata\
Then its canonical URL uses the exact HTTPS Loadgistic origin and excludes query
values, fragments, session credentials and private identifiers\
And cookie-selected language does not manufacture separate locale URLs or hreflang
alternates that the application does not serve.

## Crawling and private access

Given a search engine reads sitemap.xml\
When it receives the sitemap\
Then Production returns only the explicit public page allowlist and the
translations served at stable marketing URLs\
And sitemap generation makes no profile or account queries and lists no
handles, contacts, shipment IDs, private feeds, search filters or workspace URLs\
And local/preview environments publish no indexable sitemap entries.

Given a route is authenticated, email-private, Tracking, API or account access\
When the application serves it\
Then a noindex response policy applies, including private query variants\
And authorization still controls every private read, because robots directives
are search preferences and never an access-control boundary.

Given filters or search parameters change the public Capacity results\
When metadata is rendered\
Then that combination is noindex with the unfiltered public canonical\
And parameter values never become titles, descriptions or canonical URLs\
And no new crawlable pages or automatic filter-combination links are generated.

Given an unknown or non-Production application origin\
When robots, sitemap or default metadata is rendered\
Then search indexing is discouraged by default rather than treating an arbitrary
Host header, test process or preview deployment as Production.

## Common navigation

Given a visitor opens Marketplace or a current provider/driver opens My workspace\
When the approved compact two-area switch is used\
Then an anonymous workspace entry leads to actual sign-in\
And an authenticated provider/driver returns to its allowed prior page and map
state without a new login\
And driver Home stays map based while non-driving owner Home stays Fleet\
And platform staff and business permissions are never fabricated by presentation
controls or remembered browser state; current selected membership is checked by
the server.

## Evidence and source decisions

The installed Next15.5.25 package has no node_modules/next/dist/docs directory.
Implementation uses its installed Metadata/MetadataRoute declarations and existing
App Router patterns; no package upgrade or framework convention change is needed.

Official Google sources reviewed October18:

- [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics): retain server-rendered content and one canonical.
- [Crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable): use ordinary anchors and useful labels.
- [Noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing): robots.txt disallow alone cannot prevent indexing; keep authorization separate.
- [Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): list the public canonical destinations actually intended for search.
- [Faceted navigation](https://developers.google.com/crawling/docs/faceted-navigation): avoid generating an unlimited filter URL space. Existing submitted filters remain usable; this slice adds no indexable filtered landing pages.

Tests: `tests/public-seo.test.mjs`, `tests/workspace-area-navigation.test.mjs`,
`tests/web-area-switch.test.mjs`, `tests/web-workspace-navigation.test.mjs`, `tests/e2e/public-seo-navigation.spec.ts`; actual Chrome desktop/phone navigation and
public/private response-header checks after integration. Actual receipts:
`.local/seo-20261018/chrome-public-review.json` and
`.local/seo-20261018/chrome-map-seo-review.json` (1440px desktop/390px phone,
real loaded map, ordinary navigation, no overflow/page errors, private/filtered
noindex and preview sitemap exclusions). Full quality, build,
release and remote checks remain outside this focused implementation pass.

## December 3 page identity and social presentation

Given someone opens a public directory, About, Featured, install or policy page\
When its document or link preview loads\
Then the page has its own accurate title and description, one canonical HTTPS
URL, Open Graph and Twitter large-image metadata using the branded 1200×630
social asset, and the published site name and icon\
And the root document identifies the real website without fabricated reviews,
offers, service guarantees or alternate-language URLs that do not exist.

Given a person opens an account, workspace, staff or private vehicle page\
When the browser tab or metadata renders\
Then its title describes the current task without exposing record identifiers,
private customer names, route details or submitted query values\
And private pages remain noindex and do not advertise private data in social
metadata, including vehicle queries on transporter profile URLs.

## December 20 directory and profile privacy

Given a visitor opens a transporter or logistics provider directory\
When search metadata is generated\
Then the directory landing page can appear in search and uses its own shared
marketing image. Only eligible demos appear to visitors.

Given a direct profile, a demo profile, a vehicle link or an old company alias\
When the page or social preview is requested\
Then the response excludes profile details from metadata and supplies no
canonical URL, Open Graph card or Twitter card. The response headers prevent
indexing and preview snippets, including on the old aliases. A real profile
requires a current member session and the directory's publication and audience
checks on every read. Private capacity requires its own grant.

Verify `tests/public-seo.test.mjs` and `tests/e2e/private-capacity-entry.spec.ts`
for direct links, crawler metadata and the return after sign-in. Check the
production sitemap and legacy URLs after deployment. Allow earlier search
listings to expire or request removal separately. Preserve the profile access
checks during any rollback.

Local review and full release gates remain pending for this increment. Review
Google Search Central's [title guidance](https://developers.google.com/search/docs/appearance/title-link)
and [supported meta tags](https://developers.google.com/search/docs/crawling-indexing/special-tags)
alongside the installed Next Metadata declarations. Metadata is a presentation
signal and does not promise indexing, a chosen snippet or ranking.
