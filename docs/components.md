# Shared components

How the app is put together and which shared parts a screen uses. The constraints every screen follows are in [demo-constraints.md](demo-constraints.md).

## Layout of `src/`

| Path | What it is |
|---|---|
| `main.tsx` | Starts the mock API, then renders the router: the shell around one route per screen. |
| `router-data.ts` | Discovers the screens: every `screens/<slug>/index.tsx` is a route at `/<slug>/*` (`home` is `/`). |
| `registry/modules.ts` | `MODULES` (slug, area, help, icon) and `AREAS`, `AREA_ICONS`, `HOME_ICON`: the order and the line icons (lucide-react) of the sidebar, the drawer, the home tiles and area headers. Icons are decorative (`aria-hidden`) next to the text; colour comes from `--t-*` tokens. |
| `screens/<slug>/` | One folder per module (see "Adding a module"). |
| `module-template/` | Shared building blocks of a module screen (table below). |
| `components/ui/` | shadcn-style primitives: `button.tsx` (cva variants), `dialog.tsx` (Radix). |
| `components/` | `ApiScreen` (load with a skeleton after 150ms, error, remount after reset), `PlannedScreen` (a screen not built yet). |
| `shell/` | `Shell` (top bar + Radix drawer on phones, sliding in, sidebar from 900px; wraps everything in `RoleProvider`), `Nav`, `Toggles` (EN / DE / SR, light / dark), `RolePicker` (compact initials badge in the top bar, full select in the sidebar). |
| `locales/common/{en,de,sr}.json` | Shared strings: company, areas, module titles, shell, template, validation, help. |
| `i18n/index.ts` | i18next setup; discovers `locales/*/` and `screens/*/i18n/` namespaces. |
| `lib/` | `api.ts` + `useApi.ts` (demo API), `contracts.ts` (wire types), `wire.ts` (decision sync), `prefs.ts` (language and theme; `?lang=` or its alias `?language=`, English by default), `roles.ts` (`ROLES`: id, invented person, label, one line; `?role=`, foreman by default), `useRole.tsx` (`RoleProvider`, `useRole`, `useRoleId`), `format.ts` (€, counts, units), `csv.ts`, `utils.ts` (`cn`), `usePageTitle.ts`. |
| `mocks/` | Mock Service Worker: `browser.ts`, `handlers.ts`, `seed.ts`, `storage.ts`, `decisions.ts`. |
| `styles/` | `theme.css` (`--t-*` tokens, light and dark), `base.css`, `shell.css`, `template.css`, `index.css` (Tailwind theme + utilities, no preflight). Motion is CSS only: press states on buttons, tiles, nav links and opening rows, the drawer slides in, the skeleton shimmers; all of it is off under `prefers-reduced-motion` (`base.css`). |

## Module template (`src/module-template/`)

| Part | Use it for |
|---|---|
| `PageHead` | The screen's one `<h1>` (from `common:modules.<slug>`), its area as an eyebrow, a lead and actions; sets the tab title. |
| `ModulePage`, `StepHeading`, `StepActions`, `CardTop`, `useStepNav` | A screen as a list of steps with a segmented progress line; `#step-N` deep links. |
| `moduleRoutes(slug, index, extra)` | The routes of a module: the screen, `help` when the registry says so, extra pages. |
| `HelpPage` | The generic "How to use this" page, fed by the module's `help.*` keys. |
| `ResponsibleAiNote` | The "AI suggests, a person decides" note at the top of a screen. |
| `KpiTiles` | Figures with units (€, h, Ω, ms, days) and an optional comparison. |
| `StackTable` | A table that becomes one card per row below 480px; roles `party`, `amount`, `status`, `date`, `note` (full width), `act`; columns without a role go into "More details". Opt-in per row: `lead` (`{ icon }` a lucide icon, `{ initials }` with `initialsOf(name)`, or `{ thumb }`), `to` + `openLabel` (a chevron link; on phones the whole row opens it), `className`, `attrs` (`data-testid`, `data-*`). A table with `lead` or `to` puts the status chip on the right on phones. `layout="list"` keeps the stacked rows at every width (a list inside a narrow card). |
| `SuggestionQueue`, `QueueTabs` | AI suggestions with reason and confidence; confirm, reject with a reason, undo; bulk confirm only for high confidence and never for flagged items. Optional `action` (one id, or per item) gates the rows by role. |
| `ConfidenceChip`, `ConfidenceMeter`, `confidenceBand` | One confidence scale: 90% and over high, 70–89% medium, under 70% low; colour + glyph + word. |
| `DecisionButtons` | Accept / reject / decide differently / undo for one item. Optional `action` (a permission-matrix id): disabled with the reason when the role may not. |
| `useGate`, `RoleNote` | Role gate for any other button: `useGate("close-defect")` gives `{ ok, why }`; `<RoleNote action="close-defect" />` shows the one-line reason. |
| `useDecisions`, `useDecisionStore`, `useQueueDecisions` | Decisions keyed by id plus the audit log, saved through `POST /api/<slug>/decisions`. `useDecisions` stores the picked role as `by` on every entry; show it with `useRole().who(e.by)`. |
| `AuditLog` | Every decision with time, subject, who, reason and before → after. Newest first. |
| `InsightLines` | AI-drafted sentences about the figures, with the basis; a person confirms or edits. |
| `ValidationIssue`, `Diff` | A failed check: field, value seen, expected, why, source (voice note, photo, scan, meter, ...) and the fix. |
| `SourceBadge` | Where a line came from: AI, automatic rule or manual work. |
| `StickyAction` | Wraps an item's main action (e.g. "Confirm and send", "Sign"). Below 900px, while the item is on screen and its action is still below the fold, the action floats in a bottom bar at thumb height (one bar at a time, safe-area aware, the page gets bottom padding); scrolled to, it sits in place again. Desktop: inline. |
| `EmptyState` | All clear (green) or `pending` (nothing yet): an icon (`icon`, a lucide icon; default check / tray), one sentence, totals, an optional `action`. `compact` for an empty list inside a card. |
| `NeedsAttention`, `useAttention` | Open decisions per review queue (`data.queue` minus saved decisions), linking into the deciding step. On home. |
| `CsvExportButton` | CSV for Excel (UTF-8 with BOM, `;`). |

### Adding a module

1. Registry: add `{ slug, area, help, icon }` to `MODULES` in `src/registry/modules.ts` and the title under `modules.<slug>` in `src/locales/common/{en,de,sr}.json`. The slug is the URL.
2. Folder `src/screens/<slug>/` (found automatically as a route): `index.tsx`, `data.ts` (typed, invented reference data exported as `DATA`), `logic.ts` (pure rules), `style.css`, `i18n/en.json`, `i18n/de.json` and `i18n/sr.json` (the namespace is the folder name). Every `Text` in `data.ts` is `{ en, de, sr }`.
3. API: add `<slug>: stateful<MyDto>("<slug>")` (or `readOnly`) to `api` in `src/lib/api.ts`, the DTO to `src/lib/contracts.ts`, and the slice to `DATA` in `src/mocks/seed.ts` (plus `STATE_SLUGS` when the screen saves decisions). Only `seed.ts` imports `data.ts`; the screen reads `GET /api/<slug>`.
4. `index.tsx`:

```tsx
function Report({ dto }: { dto: ReportDto }) {
  const { t } = useTranslation("report");
  const steps = [incoming, checks, suggestions, document].map((render, n) => ({ label: t(`steps.${n}`), render }));
  return <ModulePage slug="report" lead={t("lead")} steps={steps} />;
}
export default function ReportScreen() {
  return moduleRoutes("report", <ApiScreen load={api.report.get}>{(dto) => <Report dto={dto} />}</ApiScreen>);
}
```

5. Strings: `common:` keys for confirm, reject, undo, cancel, back, next and the footer; the rest in the module's JSON in all three languages. `npm run build` runs `scripts/check-i18n.mjs` and fails on a missing file or a key that is not in all three languages, Latin words in the Serbian, an unknown literal `t("key")`, or a registry entry without a screen (and the other way round).
6. Smoke test: add the route and its EN/DE/SR title to `tests/smoke.spec.ts`.

## Roles

Who is using the demo is picked in the shell (top bar on phones, sidebar on desktop), stored in localStorage and settable with `?role=electrician|foreman|office|projectLead`; the foreman by default. `ROLES` in `src/lib/roles.ts` is the one list (id, invented person, label, one line of what the role does); `/roles` shows it with the AI assistant as an extra row.

- `useRole()` returns `{ role, person, label, setRole, can(actionId), why(actionId), who(roleId) }`. `can` reads the `/roles` matrix (`who[role].level`, `limited` counts as allowed; an id not in the matrix is never gated).
- Matrix ids in use: `send-report` (report), `send-regie` and `approve-hours` (hours), `sign-test` (tests), `close-defect` (defects), `who-travels` (papers).
- A gated button is disabled and `RoleNote` says why in one line. The AI stays suggest-only for every role.
- Adding a role: one entry in `ROLES` plus its value in `who` of every action in `src/screens/roles/data.ts`.

## API client, mocks and persistence

- `GET /api/<slug>` returns `{ data, state }`: the screen's reference data from `src/screens/<slug>/data.ts` and the viewer's saved state (`null` until something is decided).
- `POST /api/<slug>/decisions` records a decision (or undo) with its audit entries and returns the new state. The decision hooks send each change through `useSyncDecisions` (`src/lib/wire.ts`), one at a time and in order.
- The state lives in localStorage under `electro-demo:v1` with a schema version; a version bump or data of the wrong shape falls back to the seed. `resetDemoData()` clears it and every `useApi` reloads.
- Anything else under `/api` answers 404, so a typo in the client fails loudly.
- The worker script is `public/mockServiceWorker.js` (from `npx msw init public`; regenerate it after upgrading `msw`). It is copied into `dist/` and served by Cloudflare Pages like any static file, so the mock API also runs in production and under Playwright (service workers need https or localhost).

## UI primitives (`src/components/ui/`)

`Button` maps its variants (`default`, `primary`, `ok`, `no`, `mini`, `ghost`, `link`) onto the `.btn` classes in `base.css`, so every button keeps the 44px tap target. `Dialog` wraps Radix (focus trap, Esc, focus return); the phone drawer is a `Dialog` with its own classes. `cn()` in `src/lib/utils.ts` merges class names (clsx + tailwind-merge). `components.json` lets shadcn add more primitives.

## Styles (`src/styles/`)

- `theme.css`: the `--t-*` tokens for `[data-theme="light"]` and `[data-theme="dark"]`. Graphite surfaces, deep blue for actions and links, one safety-yellow accent (`--t-accent`) for the chrome line, the active nav item, the current step and focus rings. Status colours: success, danger, warn, info, neutral.
- Rules use tokens only, never raw colours, so every screen works in both themes. Tailwind utilities are available (no preflight); a screen's own rules go in its `style.css`.
