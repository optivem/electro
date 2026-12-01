# Demo constraints

Every screen and every issue in this repo follows these constraints. Issues link here instead of repeating them.

- **Static:** no backend. The site is built to static files and served by Cloudflare Pages. The `/api/<slug>` calls are answered in the browser by Mock Service Worker (`src/mocks/`); decisions are kept in the browser's localStorage.
- **Invented data:** the company "Волтана д.о.о.", its customers, sites, workers, documents, amounts, measurements and dates are made up. The repo is public, so never name a real company or person. Real German cities are fine as site locations.
- **Phone first:** works at 360px width with no horizontal scroll and 44px tap targets; also checked at 1280px, in light and dark mode.
- **Three languages:** English (default UI), German (the customer's documents and a German UI) and Serbian Cyrillic (the site and the office). German documents shown as German drafts stay German in every UI language.
- **Responsible AI:** the AI suggests and flags, a person reviews and decides. Every AI suggestion shows its reason and confidence, and every decision (accept, edit, reject, undo) is logged with who and when. The AI never sends anything to a customer, never signs and never decides who travels.
- **Not advice:** measurement limits are simplified and the screen says so; it is not engineering advice. The list of papers for workers in Germany is an example to check, not legal advice.
- **Validation messages:** never a bare "invalid": a failed check shows the value seen, what was expected, why, where the value came from and the fix, through the shared `ValidationIssue` (see [components.md](components.md)).
