# Shared components

How the app is put together and which shared parts a screen uses. The constraints every screen follows are in [demo-constraints.md](demo-constraints.md).

## Layout of `src/`

| Path | What it is |
|---|---|
| `main.tsx` | Starts the mock API, then renders the router: the shell around one route per screen. |
| `router-data.ts` | Discovers the screens: every `screens/<slug>/index.tsx` is a route at `/<slug>/*` (`home` is `/`). |
| `registry/modules.ts` | `MODULES` (slug, area, help) and `AREAS`: the order of the sidebar, the drawer and the home tiles. |
| `screens/<slug>/` | One folder per module (see "Adding a module"). |
| `module-template/` | Shared building blocks of a module screen (table below). |
| `components/ui/` | shadcn-style primitives: `button.tsx` (cva variants), `dialog.tsx` (Radix). |
| `components/` | `ApiScreen` (load, error, remount after reset), `PlannedScreen` (a screen not built yet). |
| `shell/` | `Shell` (top bar + Radix drawer on phones, sidebar from 900px), `Nav`, `Toggles` (СР / DE, light / dark). |
| `locales/common/{en,de,sr}.json` | Shared strings: company, areas, module titles, shell, template, validation, help. |
| `i18n/index.ts` | i18next setup; discovers `locales/*/` and `screens/*/i18n/` namespaces. |
| `lib/` | `api.ts` + `useApi.ts` (demo API), `contracts.ts` (wire types), `wire.ts` (decision sync), `prefs.ts` (language and theme; `?lang=` or its alias `?language=`, English by default), `format.ts` (€, counts, units), `csv.ts`, `utils.ts` (`cn`), `usePageTitle.ts`. |
| `mocks/` | Mock Service Worker: `browser.ts`, `handlers.ts`, `seed.ts`, `storage.ts`, `decisions.ts`. |
| `styles/` | `theme.css` (`--t-*` tokens, light and dark), `base.css`, `shell.css`, `template.css`, `index.css` (Tailwind theme + utilities, no preflight). |

## Module template (`src/module-template/`)

| Part | Use it for |
|---|---|
| `PageHead` | The screen's one `<h1>` (from `common:modules.<slug>`), its area as an eyebrow, a lead and actions; sets the tab title. |
| `ModulePage`, `StepHeading`, `StepActions`, `CardTop`, `useStepNav` | A screen as a list of steps with a segmented progress line; `#step-N` deep links. |
| `moduleRoutes(slug, index, extra)` | The routes of a module: the screen, `help` when the registry says so, extra pages. |
| `HelpPage` | The generic "How to use this" page, fed by the module's `help.*` keys. |
| `ResponsibleAiNote` | The "AI suggests, a person decides" note at the top of a screen. |
| `KpiTiles` | Figures with units (€, h, Ω, ms, days) and an optional comparison. |
| `StackTable` | A table that becomes one card per row below 480px; roles `party`, `amount`, `status`, `date`, `act`; columns without a role go into "More details". |
| `SuggestionQueue`, `QueueTabs` | AI suggestions with reason and confidence; confirm, reject with a reason, undo; bulk confirm only for high confidence and never for flagged items. |
| `ConfidenceChip`, `ConfidenceMeter`, `confidenceBand` | One confidence scale: 90% and over high, 70–89% medium, under 70% low; colour + glyph + word. |
| `DecisionButtons` | Accept / reject / decide differently / undo for one item. |
| `useDecisions`, `useDecisionStore`, `useQueueDecisions` | Decisions keyed by id plus the audit log, saved through `POST /api/<slug>/decisions`. |
| `AuditLog` | Every decision with time, subject, who, reason and before → after. Newest first. |
| `InsightLines` | AI-drafted sentences about the figures, with the basis; a person confirms or edits. |
| `ValidationIssue`, `Diff` | A failed check: field, value seen, expected, why, source (voice note, photo, scan, meter, ...) and the fix. |
| `SourceBadge` | Where a line came from: AI, automatic rule or manual work. |
| `EmptyState` | All clear (green) or `pending` (nothing yet): one sentence, totals, next action. |
| `NeedsAttention`, `useAttention` | Open decisions per review queue (`data.queue` minus saved decisions), linking into the deciding step. On home. |
| `CsvExportButton` | CSV for Excel (UTF-8 with BOM, `;`). |

### Adding a module

1. Registry: add `{ slug, area, help }` to `MODULES` in `src/registry/modules.ts` and the title under `modules.<slug>` in `src/locales/common/{en,de,sr}.json`. The slug is the URL.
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
