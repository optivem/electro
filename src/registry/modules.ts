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
export interface ModuleEntry { slug: string; area: Area; help: boolean; icon: LucideIcon }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "report", area: "field", help: false, icon: NotebookPen },
  { slug: "tests", area: "field", help: false, icon: Gauge },
  { slug: "defects", area: "field", help: false, icon: TriangleExclamationPoint },
  { slug: "handover", area: "field", help: false, icon: Handshake },
  { slug: "safety", area: "field", help: false, icon: HardHat },
  { slug: "material", area: "field", help: false, icon: Package },
  { slug: "hours", area: "office", help: false, icon: Clock },
  { slug: "papers", area: "office", help: false, icon: IdCard },
  { slug: "changes", area: "office", help: false, icon: FileDiff },
  { slug: "inbox", area: "office", help: false, icon: Inbox },
  { slug: "progress", area: "office", help: false, icon: ChartNoAxesColumn },
  { slug: "automation-map", area: "planning", help: false, icon: Workflow },
  { slug: "crew", area: "planning", help: false, icon: Users },
  { slug: "flow", area: "planning", help: false, icon: Route },
  { slug: "roles", area: "planning", help: false, icon: UserCog },
];

export const AREAS: readonly Area[] = ["field", "office", "planning"];

/** The icon of each area (sidebar group titles, drawer, home section headers) and of the home page. */
export const AREA_ICONS: Record<Area, LucideIcon> = { field: Construction, office: Building, planning: CalendarRange };
export const HOME_ICON: LucideIcon = House;
