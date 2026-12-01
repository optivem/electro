// Pure rules of the home screen.
import { AREAS, MODULES, type Area, type ModuleEntry } from "@/registry/modules";
import type { ReportStatus, SiteId } from "./data";

/** The registry's modules grouped by area, in registry order, keeping only the ones that have a screen. */
export const modulesByArea = (screens: readonly string[]): { area: Area; modules: ModuleEntry[] }[] =>
  AREAS.map((area) => ({ area, modules: MODULES.filter((m) => m.area === area && screens.includes(m.slug)) }));

/** Sites whose daily report for today has not reached the site supervisor yet (an AI draft waiting, or nothing). */
export const reportsOpen = (status: Record<SiteId, ReportStatus>) => Object.values(status).filter((s) => s !== "sent").length;

/** Tag colour per report status. */
export const REPORT_TAG: Record<ReportStatus, string> = { sent: "ok", draft: "info", missing: "warn" };
