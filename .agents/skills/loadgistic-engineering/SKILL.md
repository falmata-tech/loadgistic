---
name: loadgistic-engineering
description: Implement or refactor Loadgistic web, Expo, API or database behavior, and improve its development tools or engineering workflow. Use for everyday code changes and general setup housekeeping. Excludes explanations without changes, other apps and release execution.
---

# Loadgistic engineering

Resolve the repository from this skill's location. The IDE can show Suqpage files
while the task is Loadgistic; do not infer the target from an open tab. Read the
active task in `docs/PROGRESS.md`, applicable AGENTS instructions and Git status.
Load only relevant specs and source, keeping current product decisions separate
from historical code and planned capabilities.

Before changing behavior, identify affected inputs, permissions, persistence,
public/private projections and user-visible outcomes. Keep tests and fixture
creators in the same change. A new vehicle is Draft and unassigned until explicit
commands succeed; do not infer current rules from older test names. Reuse current
application ports, guarded SQL and synthetic fixture factories instead of making
UI-only shells or a second persistence model.

For simulator work, follow the November 15 CST delivery loop in
`docs/AGENT_LESSONS.md`: one GPS saved-state/map/stop journey, then Phone privacy
and Capacity, then the cohort. Keep Netlify adapters thin, fixtures small and
preconditions reproducible; do not make full backup/restore ordinary setup.

For user-visible screen, workflow, navigation or localization changes, also use
`loadgistic-ui-ux` for the role/task review, empty-state guidance, multilingual
fit and desktop/phone experience checks. Keep its product-specific design detail
there instead of expanding this general engineering skill.

For marketplace and workflow changes, keep the example-data contract with the
changed behavior. Generate a fresh report and verify the current route and at
most one upcoming planned route for every eligible operator-owned vehicle, including
existing rows that would otherwise disappear. Reconcile the authored records
against actual directory, private Capacity and role-workspace results.
Exercise each new filter with a positive and an intentional negative case.
Include a second run to detect duplicate trucks, grants, route instances or
history. Coordinate independent implementation and review with subagents.

When repairing a workflow, find its other renderers and API adapters before
declaring the fix complete. Business-document submission and generic document
submission, for example, are separate implementations on both clients. Follow
the actual callers; a shared-looking label does not establish shared behavior.
For whole-platform reviews, use the task/outcome evidence and defect categories
in `docs/operations/WORKFLOW_VERIFICATION.md`. Keep route inventory, visual
inspection, saved outcomes and installed-device evidence distinct.

Choose evidence by the changed boundary:

- Pure logic: focused input/output and negative cases.
- API/database/privacy: authoritative saved outcomes, role/tenant denial,
  unchanged state after rejection, and current local Supabase target.
- UI: actual Chrome desktop/phone tasks and the affected Expo surface; preserve
  navigation, loading/error recovery and saved state. Exercise sign-in, edits,
  save/cancel, reload and sign-out as the affected roles; check authoritative
  outcomes and denials, not screenshots alone. Follow AGENTS.md's hands-on
  workflow verification, browser/session ownership and phone-permission rules,
  plus existing visual review requirements without inventing approvals.
- Native capabilities: installed-app/device evidence when needed; web preview
  alone cannot prove phone location, notifications or permissions.
- Scripts/CI: `npm run check:workflow`, bounded failure tests and elapsed time.
  Never import an operational script merely to discover what it does.

Inspect package/config files before selecting commands. Root and Expo tooling
have distinct runtime requirements; keep their ports, caches and processes
separate from other projects. Avoid concurrent heavy gates on the Mac. Use focused
checks during iteration and the complete existing gate when due, preserving its
security, scale and failure checks.

For housekeeping, consult the setup assessment in `docs/AGENT_LESSONS.md`.
Measure recurring friction, improve the smallest useful cause, and record actual
results and limits. Prefer existing free tooling and clear contracts over broad
rewrites, paid services, duplicated scripts or more universal rules. Keep larger
unverified improvements separate from the current release. After interruption,
resume completed evidence rather than reconstructing the task from chat.
