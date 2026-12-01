// Every module of the app, once, grouped by area (sidebar and home follow this order).
// Titles live in src/locales/common/{sr,de}.json under modules.<slug>, area names under areas.<area>.
// Every module is a React screen served from src/screens/<slug>/ at the URL /<slug>; "home" is "/".
export type Area = "field" | "office" | "planning";

/** `help`: the module has a "How to use this" page at /<slug>/help (the generic HelpPage, fed by the module's help.* keys). */
export interface ModuleEntry { slug: string; area: Area; help: boolean }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "report", area: "field", help: false },
  { slug: "tests", area: "field", help: false },
  { slug: "defects", area: "field", help: false },
  { slug: "handover", area: "field", help: false },
  { slug: "safety", area: "field", help: false },
  { slug: "material", area: "field", help: false },
  { slug: "hours", area: "office", help: false },
  { slug: "papers", area: "office", help: false },
  { slug: "changes", area: "office", help: false },
  { slug: "inbox", area: "office", help: false },
  { slug: "progress", area: "office", help: false },
  { slug: "automation-map", area: "planning", help: false },
  { slug: "crew", area: "planning", help: false },
  { slug: "roles", area: "planning", help: false },
];

export const AREAS: readonly Area[] = ["field", "office", "planning"];
