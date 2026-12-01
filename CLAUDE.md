# Electro

Phone-first demo app for an invented electrical contractor, "Волтана д.о.о.": Serbian electricians on German construction sites, back office in Serbia. Vite + React + TypeScript, React Router, plain CSS, i18next (Serbian Cyrillic default, German).

## Rules

- **Work on `main` only.** No feature branches, no pull requests.
- **Never name a real company or person.** No real customers, contractors, sites, employees or brands. Real German cities are fine as site locations.
- **All data is invented.** Names, documents, amounts, measurements and dates are made up. Measurement limits are simplified and the screen says so; it is not engineering or legal advice.
- **AI suggests, a person decides.**
  - Every AI suggestion shows its **reason** and its **confidence**.
  - Every decision (accept, edit, reject) is **logged** with who decided and when.
  - The AI never sends anything to a customer, never signs, and never decides who travels.

## Conventions

- Phone first: design at 360px, then widen. Tap targets at least 44px. No horizontal scroll at 360px.
- Phones: top bar with a menu drawer. Desktop (>= 900px): left sidebar with the groups Терен, Канцеларија, Планирање.
- Colours: graphite and deep blue, one safety-yellow accent. Use the CSS tokens in `src/styles.css`; every screen must work in light and dark.
- Every user-facing string goes through i18next, with both `src/i18n/sr.ts` and `src/i18n/de.ts` filled in.
- Language and theme are stored in localStorage and can be set with `?lang=sr|de&theme=light|dark`.
- New route: add it to `src/routes.ts`, `src/App.tsx` if it needs its own page, both translation files, and `tests/smoke.spec.ts`.

## Gate before every push

`npm run build` and `npm test` (Playwright smoke test) must pass.
