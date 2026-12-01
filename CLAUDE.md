# Electro

Phone-first demo app for an invented electrical contractor, "Волтана д.о.о.": Serbian electricians on German construction sites, back office in Serbia. The site talks Serbian, the customer reads German; the AI drafts, people decide.

Vite + React + TypeScript, React Router, i18next (English default, German, Serbian Cyrillic), Tailwind 4 + Radix + shadcn-style `src/components/ui/`, Mock Service Worker for the demo API. Architecture and shared parts: [`docs/components.md`](docs/components.md). Constraints for every screen: [`docs/demo-constraints.md`](docs/demo-constraints.md).

This repo follows the demo-app standard in [optivem/demo](https://github.com/optivem/demo#the-demo-app-standard).

## Rules

- **Work on `main` only.** No feature branches, no pull requests.
- **Commit with `gh optivem commit`.** It commits and pushes straight to `main`; never force-push. The push is the deploy.
- **Backlog in GitHub issues.** New ideas, follow-ups and checks go into issues in `optivem/electro` (`gh issue create`), never files under `plans/`. The repo is public, so issues never name a real company or person.
- **Never name a real company or person.** No real customers, contractors, sites, employees or brands. Real German cities are fine as site locations.
- **All data is invented.** Names, documents, amounts, measurements and dates are made up. Measurement limits are simplified and the screen says so; it is not engineering or legal advice.
- **AI suggests, a person decides.**
  - Every AI suggestion shows its **reason** and its **confidence**.
  - Every decision (accept, edit, reject) is **logged** with who decided and when.
  - The AI never sends anything to a customer, never signs, and never decides who travels.

## Architecture

- **Screens:** one folder per module, `src/screens/<slug>/` with `index.tsx`, `data.ts`, `logic.ts`, `style.css`, `i18n/sr.json` and `i18n/de.json` (namespace = folder name). Folders are discovered as routes (`src/router-data.ts`); the slug is the URL, `home` is `/`.
- **Registry:** `src/registry/modules.ts` lists every module with its area (`field` Терен, `office` Канцеларија, `planning` Планирање) and drives the sidebar, the drawer and the home tiles.
- **Data:** a screen never imports its `data.ts`; it reads `GET /api/<slug>` through `api` (`src/lib/api.ts`) and `ApiScreen` / `useApi`. Decisions go to `POST /api/<slug>/decisions`. MSW answers in the browser (`src/mocks/`) and keeps state in localStorage.
- **Shared parts:** use `src/module-template/` (PageHead, ModulePage, KpiTiles, StackTable, SuggestionQueue, confidence, DecisionButtons, useDecisions, AuditLog, ValidationIssue, ...) before writing a new component.
- **Strings:** shared ones in `src/locales/common/{en,de,sr}.json`, the rest in the screen's JSON. All three languages, always. Serbian in Cyrillic. German documents shown as German drafts (site diary, Prüfprotokoll, messages to the customer) stay German in every UI language.

## Conventions

- Phone first: design at 360px, then widen. Tap targets at least 44px. No horizontal scroll at 360px.
- Phones (< 900px): top bar with a menu drawer, plus a bottom bar (Home · Field · Office · Planning) for one-handed use; content keeps safe-area padding above it. Desktop (>= 900px): left sidebar with the areas from the registry.
- Colours: graphite and deep blue, one safety-yellow accent. Use only the `--t-*` tokens in `src/styles/theme.css`; every screen must work in light and dark.
- Language and theme are stored in localStorage and can be set with `?lang=en|de|sr&theme=light|dark` (`?language=` is an alias of `?lang=`). With nothing saved the app opens in English. The switcher shows EN · DE · SR.
- New module: follow "Adding a module" in `docs/components.md` (registry, screen folder, API entry, seed, smoke test).

## Gate before every push

`npm run build` (runs `scripts/check-i18n.mjs`, then `tsc` and `vite build`) and `npm test` (Playwright smoke test) must pass.
