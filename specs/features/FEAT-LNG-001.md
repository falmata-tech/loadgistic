---
id: FEAT-LNG-001
title: Plain-language interface localization
related_ids: [BASE-FE-001, BASE-DEP-001, FEAT-UIX-001, FEAT-IAM-001]
problem: People need to use public capacity and role workspaces in familiar languages without changing the content others published.
behavior: Visitors and signed-in users choose English, Amharic, Afaan Oromo or Somali for application-owned interface text while user-generated content remains unchanged.
contracts: [InterfaceLocale, MessageCatalog, LanguagePreference, OwnedInterfaceText]
observability: [catalog_coverage, untranslated_interface_inventory, localized_browser_checks]
rollout: Implement locally, verify all four languages and unchanged user content on desktop and phone, obtain owner visual and language review, then run full release gates before separately authorized publication.
---

# Interface localization

### Scenario: switching languages during prefetch

A visitor opens the translated About page and switches from Afaan Oromo to
English while other links are loading in the background. The translated
URLs still return their own language. Only a document visit or the visitor's
language selection may save a preference. The next reload must stay in
English even if a prefetch finishes after the switch.

### Scenario: choosing and retaining a language

Given a visitor or signed-in user opens any public or dashboard page\
When they choose English, አማርኛ, Afaan Oromo or Soomaali\
Then application-owned navigation, controls, guidance and status copy use that language\
And the choice persists in a first-party preference cookie across navigation and reloads\
And the document language matches the selected supported locale\
And the current route, filters and form data are preserved\
And a previously saved unsupported preference falls back to English without redirecting the visitor.

### Scenario: user content and machine values are preserved

Given names, company descriptions, shipment notes, messages, addresses or other user content happen to match an English interface label\
When the interface language changes\
Then those values remain byte-for-byte unchanged\
And form names, option values, URLs, identifiers, stored statuses and authorization are unchanged\
And translation applies only at explicitly marked application-owned presentation boundaries\
And no text is sent to an external translation service.

### Scenario: plain and complete messages

Given an application-owned message appears on public, Featured, About, help, account, provider, Driver, support or administrator screens\
When it is localized\
Then its meaning and action remain equivalent in short, direct wording\
And whole messages use named interpolation rather than joining translated words around user data\
And familiar technical or product names may remain in English when that is clearer\
And uncertain or missing translations fall back to the original English rather than invented wording or blank controls\
And missing translations remain recorded as incomplete coverage, not counted as translated.

### Scenario: accessible and responsive presentation

Given any of the four supported languages is active\
When the interface renders on desktop or phone\
Then labels, hints, empty states and accessible names agree\
And Ethiopic text renders with a readable system font fallback\
And controls can wrap without covering map actions or leaving the viewport\
And server output and the first client render agree without DOM text replacement.

## Verification and review

Focused tests must cover locale allowlisting, English fallback, interpolation,
markup escaping, catalog parity, persistent switching, unchanged user data and
submitted machine values. Desktop/phone samples must include public capacity,
Featured, About, login and authenticated role workspaces. Catalogs are drafts
until reviewed for natural wording; automated coverage is not native-language
review. Metadata and outbound emails must be explicitly inventoried; no claim
of complete localization while an application-owned surface is outstanding.

No schema, account, provider or production configuration change is needed.
Rollback restores English presentation while preserving all records and locale
preferences. NR-13 governs visual review and release ordering.

Tests: `tests/localization.test.mjs`, `tests/e2e/localization.spec.ts`, and
`tests/e2e/truck-documents.spec.ts` (user content and machine values). Static
coverage: `node scripts/audit-localization.mjs --strict`; it must continue to
fail while translations are incomplete. Do not disable that failure or count
English fallback as a reviewed translation.

### Scenario: dynamic interface copy is included in the audit

Given statuses, counts, labels or feedback are assembled from application-owned data\
When language coverage is checked\
Then static messages and unresolved dynamic presentation boundaries are reported separately\
And status labels are translated before insertion into whole named messages\
And user names, descriptions, notes and persisted enum values remain unchanged\
And an unresolved dynamic boundary cannot be counted as complete localization.

### Scenario: unexpected service feedback stays understandable

Given an API or external device returns feedback that has no reviewed message key\
When a person uses the Amharic, Afaan Oromo or Somali interface\
Then the feedback surface shows a localized, action-oriented fallback for that operation\
And it never translates provider names, descriptions, locations or other user content\
And English retains the detailed original feedback for diagnosis. A generic fallback
does not count as a reviewed translation of the underlying service error.

## Contextual wording — owner request 2026-09-24

Write labels for the action the screen enables in each language, not by replacing
English words individually. Distinguish truck space/availability from ability,
private sharing from secrecy, shipment progress from surveillance, and document
review from a service guarantee. Prefer familiar phrasing and short buttons;
retain proper names and useful loanwords. Maintain an explicit language/meaning
review guide and prioritized message set, test user content unchanged, and keep
unreviewed surfaces visible in the coverage inventory. FEAT-LUX-001 governs the
launch journey changes. Automated catalog parity does not prove native fluency.


### Native language selection — October 7 accessibility correction

Given the web preview or native app opens its language menu
When a user selects a language
Then that option announces its checked state and all other options are unchecked
And existing selection/storage/error behavior and user-generated text remain unchanged.
The local browser audit reproduced a visible selected option without an ARIA
checked state on React Native Web; supply the web state explicitly while retaining
native accessibility state. Verify actual option semantics in the three-language
transport-chat preview, not only source appearance.

### Supported languages — December 30, superseding the October 19 list

Given a new web or native session, or a legacy saved preference\
When the interface language is chosen or restored\
Then English, Amharic, Afaan Oromo and Somali are offered\
And any retired-language preference safely falls back to English\
And user content, stored machine values, access and records remain unchanged.

Given application-owned copy is added to a supported-language screen\
When a coverage audit runs\
Then Amharic, Afaan Oromo and Somali are checked against the same message keys\
And unmarked or dynamic application copy is reported separately rather than
claimed translated merely because the page has a language picker.

### Scenario: conditional interface copy is covered

Given an application-owned label, title, accessible name or status changes with
the current workflow state\
When the localization audit reads that conditional UI\
Then each visible text branch is checked against all three translation catalogs\
And a missing branch is reported as untranslated interface copy\
And user-provided values, machine states, identifiers and option values are
preserved rather than treated as text to translate\
And unresolved computed presentation boundaries remain visible for manual review.
