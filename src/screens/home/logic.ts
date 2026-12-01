// Pure rules of the home screen.
import { AREAS, MODULES, type Area, type ModuleEntry } from "@/registry/modules";
import type { PersonId, ReportStatus, SiteId } from "./data";

/** The registry's modules grouped by area, in registry order, keeping only the ones that have a screen. */
export const modulesByArea = (screens: readonly string[]): { area: Area; modules: ModuleEntry[] }[] =>
  AREAS.map((area) => ({ area, modules: MODULES.filter((m) => m.area === area && screens.includes(m.slug)) }));

/** Sites whose daily report for today has not reached the site supervisor yet (an AI draft waiting, or nothing). */
export const reportsOpen = (status: Record<SiteId, ReportStatus>) => Object.values(status).filter((s) => s !== "sent").length;

/** Tag colour per report status. */
export const REPORT_TAG: Record<ReportStatus, string> = { sent: "ok", draft: "info", missing: "warn" };

/** Roles that work on a site: home opens with "My day" for them. */
export const FIELD_ROLES = ["helper", "fitter", "foreman"] as const;
export type FieldRole = (typeof FIELD_ROLES)[number];
export const isFieldRole = (r: string): r is FieldRole => (FIELD_ROLES as readonly string[]).includes(r);

/** The invented person who plays each field role in the demo; the helper is new and has no records of his own yet. */
export const FIELD_PERSON: Record<FieldRole, PersonId | null> = { helper: null, fitter: "stefan", foreman: "marko" };

type Decided = Record<string, { action?: string } | undefined> | undefined;
const done = (d: Decided, id: string) => d?.[id]?.action === "confirmed";

/**
 * Defects one person still has to close with a photo: open ones they own and have not closed on the defects screen.
 * The helper owns none; he photographs the open defects on his site that still have no photo.
 */
export function myDefects(
  defects: { id: string; site: SiteId; owner: string; status: "open" | "closed"; photo: unknown }[],
  decisions: Decided, site: SiteId, me: PersonId | null,
): number {
  const open = defects.filter((x) => x.status === "open" && !done(decisions, `close-${x.id}`));
  return me ? open.filter((x) => x.owner === me).length : open.filter((x) => x.site === site && !x.photo && !done(decisions, `photo-${x.id}`)).length;
}

/**
 * The week's safety briefing still to confirm: for the foreman, every crew confirmation on his site that is missing
 * (they are given on his phone); for everyone else, their own confirmation (the helper: any one on his site).
 */
export function briefingOpen(crews: { site: SiteId; workers: string[] }[], decisions: Decided, site: SiteId, role: FieldRole, me: PersonId | null): number {
  const workers = crews.find((c) => c.site === site)?.workers ?? [];
  const missing = workers.filter((w) => !done(decisions, `${site}:ok:${w}`));
  if (role === "foreman") return missing.length;
  if (me) return missing.includes(me) ? 1 : 0;
  return missing.length > 0 ? 1 : 0;
}

/** Change orders (Nachträge) still waiting for the project lead's approval: drafts with no decision. */
export const nachtraegeToApprove = (changes: { id: string; status: string }[], decisions: Decided) =>
  changes.filter((c) => c.status === "draft" && !decisions?.[c.id]).length;

/** Handover sections that are ready (no open defect, test report released) and still miss the project lead's signature. */
export const handoversToSign = (sections: { id: string; defects: { status: string }[]; report: { released: boolean } }[], decisions: Decided) =>
  sections.filter((s) => s.report.released && s.defects.every((d) => d.status !== "open") && !done(decisions, `sign-${s.id}-lead`)).length;

/** Open items of a review queue: no saved decision yet. */
export const openInQueue = (queue: { id: string }[], decisions: Decided) => queue.filter((x) => !decisions?.[x.id]).length;

/** Extra work (Regie) the customer has not signed yet, and its hours: money that cannot be billed yet. */
export function unsignedRegie(regie: { id: string; hours: number; signed: boolean }[], decisions: Decided) {
  const open = regie.filter((r) => !r.signed && !done(decisions, `sig-${r.id}`));
  return { count: open.length, hours: open.reduce((a, r) => a + r.hours, 0) };
}
