// Every module of the app, once, grouped by area (sidebar and home follow this order).
// Titles live in src/locales/common/{sr,de}.json under modules.<slug>, area names under areas.<area>.
// Every module is a React screen served from src/screens/<slug>/ at the URL /<slug>; "home" is "/".
// Icons come from one line icon set (lucide-react); they are decorative and always sit next to the text.
import {
  Building, CalendarRange, ChartNoAxesColumn, Clock, Construction, FileDiff, Gauge, Handshake, HardHat, House, IdCard, Inbox,
  NotebookPen, Package, Route, TriangleExclamationPoint, UserCog, Users, Workflow, type LucideIcon,
} from "lucide-react";

export type Area = "field" | "office" | "planning";

/** `help`: the module has a "How to use this" page at /<slug>/help (the generic HelpPage, fed by the module's help.* keys).
 *  `icon`: the module's line icon in the sidebar, the drawer and on the home tiles. */
export interface ModuleEntry { slug: string; area: Area; help: boolean; icon: LucideIcon; connects?: Connects }

/** Generic kinds of company tools a module would plug into in a real setup (names in common:connects.systems.<key>); never a vendor. */
export type System = "mailbox" | "erp" | "payroll" | "docs" | "calendar" | "portal" | "supplier" | "sheet";
/** In the demo: "csv" = CSV export, "pdf" = print / save as PDF, "local" = stays in this browser. */
export type DemoOut = "csv" | "pdf" | "local";
/** `connects`: where the module's input comes from, where its output goes, and what the demo does instead. */
export interface Connects { from: System[]; to: System[]; demo: DemoOut }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "report", area: "field", help: false, icon: NotebookPen, connects: { from: ["calendar"], to: ["portal", "docs"], demo: "pdf" } },
  { slug: "tests", area: "field", help: false, icon: Gauge, connects: { from: ["docs"], to: ["portal", "docs"], demo: "pdf" } },
  { slug: "defects", area: "field", help: false, icon: TriangleExclamationPoint, connects: { from: ["portal"], to: ["portal", "docs"], demo: "local" } },
  { slug: "handover", area: "field", help: false, icon: Handshake, connects: { from: ["docs"], to: ["portal", "docs"], demo: "local" } },
  { slug: "safety", area: "field", help: false, icon: HardHat, connects: { from: ["docs"], to: ["docs"], demo: "local" } },
  { slug: "material", area: "field", help: false, icon: Package, connects: { from: ["erp"], to: ["supplier", "erp"], demo: "local" } },
  { slug: "hours", area: "office", help: false, icon: Clock, connects: { from: ["calendar"], to: ["payroll", "erp"], demo: "csv" } },
  { slug: "papers", area: "office", help: false, icon: IdCard, connects: { from: ["mailbox"], to: ["docs", "calendar"], demo: "local" } },
  { slug: "changes", area: "office", help: false, icon: FileDiff, connects: { from: ["portal"], to: ["erp", "portal"], demo: "local" } },
  { slug: "inbox", area: "office", help: false, icon: Inbox, connects: { from: ["mailbox"], to: ["mailbox", "calendar"], demo: "local" } },
  { slug: "progress", area: "office", help: false, icon: ChartNoAxesColumn, connects: { from: ["erp"], to: ["sheet"], demo: "csv" } },
  { slug: "automation-map", area: "planning", help: false, icon: Workflow },
  { slug: "crew", area: "planning", help: false, icon: Users, connects: { from: ["calendar", "docs"], to: ["calendar"], demo: "local" } },
  { slug: "flow", area: "planning", help: false, icon: Route },
  { slug: "roles", area: "planning", help: false, icon: UserCog },
];

/** Processes on the automation map that are ideas, not modules: what they would connect to. */
export const IDEA_CONNECTS: Record<string, Connects> = {
  hiring: { from: ["mailbox"], to: ["docs"], demo: "local" },
  offers: { from: ["mailbox", "docs"], to: ["erp", "portal"], demo: "local" },
};

/** What a module (or an idea process on the automation map) connects to; undefined for planning-only screens. */
export const connectsOf = (key: string): Connects | undefined => MODULES.find((m) => m.slug === key)?.connects ?? IDEA_CONNECTS[key];

export const AREAS: readonly Area[] = ["field", "office", "planning"];

/** The icon of each area (sidebar group titles, drawer, home section headers) and of the home page. */
export const AREA_ICONS: Record<Area, LucideIcon> = { field: Construction, office: Building, planning: CalendarRange };
export const HOME_ICON: LucideIcon = House;
