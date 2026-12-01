# Electro

A phone-first demo web app for an invented electrical contractor ("Волтана д.о.о."): field reports, hours and billing, measurements, defects and worker papers, in Serbian Cyrillic and German. AI suggests, a person decides. All data is invented.

## Develop

```sh
npm install
npm run dev      # dev server
npm run build    # type-check and build to dist/
npm test         # Playwright smoke test (first time: npx playwright install chromium)
```

Set language and theme with a query string, for example `/?lang=de&theme=dark`.

## Deploy

Cloudflare Pages: build command `npm run build`, output directory `dist`. `public/_redirects` sends every path to `index.html` for client-side routing.
