# About and signup review — December 12, 2026

This extends the local clarity batch on
`fix/clarity-workflow-review-20261212`, based on main `5cd7025e`.
The changes are local. Live web and Android 18 retain their released content.
The prior clarity fixes and local-only migration 346 remain in the candidate.

The About story now connects discovery, private vehicle coordination and agreed
Tracking. Three stable audience tabs give brokers/shippers, independent drivers
and fleet operators their own summary and four concrete benefits. The action is
before the benefit cards; sharing/location details and setup requirements are
separate styled disclosures. The same story is translated into Amharic, Afaan
Oromo and Somali and used by web and Expo. Narrow-phone audience choices use
full-width rows so long translated role names stay readable. It does not claim guaranteed space,
automated bookings, uninterrupted GPS or unearned verification.

Signup uses the same reviewed coordination artwork on desktop and keeps the
actual account choice, email and code action first on phones. Only the selected
role's concise benefit is visible. Independent source review confirmed the
illustrated opt-in does not change Login or provider application layouts.

Actual return-path testing also found that About forgot a provider or fleet
audience after visiting signup and using Back. It now remembers only a validated
public audience ID for the browser session, with a safe default when storage is
unavailable. The keyboard test completes signup navigation and Back before
checking the restored Fleet audience. No private record is stored.

A real workflow defect was fixed: a BUSINESS signup at code entry previously
lost its audience when choosing **Use a different email**. The recovery now
preserves BUSINESS and validated network continuation, while rejecting offsite
continuations. No verification or account activation requirement was relaxed.

## Graphics

Actual Expo review also caught a bundled image inheriting its original height;
the graphic now fills an explicitly reserved 3:2 frame. The native browser
regression verifies decoded image pixels and the displayed aspect ratio.

The first generated image was rejected for incorrect screen orientation and
physically impossible loading. The accepted generic coordination scene was
independently inspected for anatomy, vehicle structure, supported cargo, device
orientation and misleading claims. It depicts no Loadgistic interface or customer
results. Web artwork is 98,432 bytes; bundled native JPEG is 81,330 bytes.
See [asset provenance](MARKETING_ASSETS.md) and the permanent AGENTS.md graphics
rule. Do not reuse rejected art or invent app screens to make a scene look busy.

## Verification record

Focused source checks cover business signup recovery, native reset/restoration,
About link paint and pressed state, disclosure behavior, audience state reset,
shared copy, effective translations and placeholders. Signup actual-browser
checks passed on desktop and phone web and a 320px Expo preview. Email and the
code action remain above the fold, both role choices work, and keyboard focus is
visible. Artwork settled and rendered without horizontal clipping.

Final review completed on actual Chrome: desktop and 320/390px phone web,
all three audience actions, four-language role layouts and disclosures, keyboard
navigation, signup continuation, Back restoration and blocked-image recovery.
The seven focused automated browser cases passed: two web signup checks, one
Expo signup check, business-email reset, two keyboard/signup/Back checks and one
four-language/three-role native About check. Manual About tasks supplement them.
The exact business OTP fixture was removed, with Auth/profile counts confirmed
zero. Intermediate failures and superseded screenshots remain in the evidence.

| Local qualification | Result |
| --- | --- |
| Root cases | 2,263 unique cases qualified. The restricted full run passed 2,250, denied 11 socket cases and omitted two gated integrations; the unchanged three-file replay passed all 31 cases, including every denied/omitted title. The first `npm run quality` exit remains 1; do not relabel it as a single green invocation. |
| Root static/type gates | Source, specs, workflow and TypeScript passed; affected final-source tests passed again. |
| Web compilation | Production compilation and all 189 static pages passed. Existing CSS prefixer/cache warnings remain nonblocking. |
| Mobile | 787/787 tests, types, lint and 1,090/1,090 explicit-message translations passed. The 50 dynamic About keys also pass effective-catalog checks in all three translations. |
| Examples | All 143 active managed vehicles have fresh reports from generation `dev-2026-12-13-31747d59048eb4fae8cc6475`, maximum one future route; a second guarded startup wrote nothing. Real device observations and history remain separate. |

The mobile fixed-copy guard caught a dynamic `Button message` in the new signup
helper. The screen now translates the existing fixed copy at its call sites and
passes rendered labels to the helper; the text, layout and navigation are
unchanged. The guard was retained. All 55 focused regressions and the full mobile
suite passed after this correction.

Evidence is under `.local/about-signup-20261212/`,
`.local/about-entry-review-20261212/` and
`.local/clarity-review-20261212/signup-visual/`. The initial socket failures were
an access limitation, not product assertions; the matching successful local
integration replay is explicit in `root-test-recovery.actual.json`. No hosted
account, mail setting, production data, signed Android build, CI or store asset
was changed. The local web preview remains on port 3100. Task-owned browsers and
Expo are closed; no emulator was started for these presentation changes.

This work does not prove physical-device/OEM behavior or fluent-speaker approval
of translations. The new assets and UI need the next approved release to reach
live web and a newly qualified Android artifact. Existing native tracking and
push acceptance belongs to the released Android 18, not to these changed inputs.
