// Seed data of the mock API, one slice per screen. A slice is what that screen's endpoints read and write.
// The reference data of every screen (the typed modules in src/screens/*/data.ts) is imported here and only here;
// screens get it from GET /api/<screen>. Only the viewer's saved state (decisions, audit log) is stored (storage.ts).
import * as home from "@/screens/home/data";
import * as report from "@/screens/report/data";
import * as tests from "@/screens/tests/data";
import * as defects from "@/screens/defects/data";
import * as hours from "@/screens/hours/data";
import * as papers from "@/screens/papers/data";
import * as automationMap from "@/screens/automation-map/data";
import * as roles from "@/screens/roles/data";
import * as crew from "@/screens/crew/data";
import * as changes from "@/screens/changes/data";
import * as material from "@/screens/material/data";
import * as inbox from "@/screens/inbox/data";
import * as handover from "@/screens/handover/data";
import * as safety from "@/screens/safety/data";
import * as progress from "@/screens/progress/data";
import * as flow from "@/screens/flow/data";

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Slices that hold a viewer's saved state; `null` = nothing saved yet, the screen starts from its seed. */
export const STATE_SLUGS = ["report", "tests", "defects", "hours", "papers", "crew", "changes", "material", "inbox", "handover", "safety", "progress"] as const;
export type StateSlug = (typeof STATE_SLUGS)[number];

export type Db = { [K in StateSlug]: Record<string, unknown> | null };

/** `seed` builds a fresh copy; `valid` rejects stored data of the wrong shape (then the seed is used). */
export const SLICES = Object.fromEntries(
  STATE_SLUGS.map((k) => [k, { seed: () => null, valid: (v: unknown) => v === null || isObj(v) }]),
) as unknown as { [K in StateSlug]: { seed: () => Db[K]; valid: (v: unknown) => boolean } };

export const seedDb = (): Db => Object.fromEntries(STATE_SLUGS.map((k) => [k, SLICES[k].seed()])) as Db;

/** Reference data per screen: the same on every request, never stored. */
export const DATA = {
  home: () => home.DATA,
  report: () => report.DATA,
  tests: () => tests.DATA,
  defects: () => defects.DATA,
  hours: () => hours.DATA,
  papers: () => papers.DATA,
  "automation-map": () => automationMap.DATA,
  roles: () => roles.DATA,
  crew: () => crew.DATA,
  changes: () => changes.DATA,
  material: () => material.DATA,
  inbox: () => inbox.DATA,
  handover: () => handover.DATA,
  safety: () => safety.DATA,
  progress: () => progress.DATA,
  flow: () => flow.DATA,
};
