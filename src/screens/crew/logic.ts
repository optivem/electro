// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { PaperKey, PaperValue, WorkerPapers } from "@/screens/papers/data";
import { APPLY_PAPERS, applyByDate, cellStatus, daysBetween, expiryDate, needsApplying } from "@/screens/papers/logic";
import type { Posting, TaskKey, Week, WorkerSkills } from "./data";

/** A posting is in a week when its work days or travel days touch it. */
export const inWeek = (p: Posting, w: Week) => p.travelOut <= w.to && p.travelBack >= w.from;

/** Two postings of the same worker whose work days overlap. */
export const overlap = (a: Posting, b: Posting) => a.id !== b.id && a.worker === b.worker && a.from <= b.to && b.from <= a.to;

/** Postings of one week whose worker is also planned on another site on the same days. */
export const doubleBooked = (all: Posting[], w: Week) =>
  new Set(all.filter((p) => inWeek(p, w) && all.some((q) => overlap(p, q) && inWeek(q, w))).map((p) => p.id));

/** A site has a foreman in a week when a foreman works there on at least one work day of that week. */
export const hasForeman = (all: Posting[], site: string, w: Week) =>
  all.some((p) => p.site === site && p.role === "foreman" && p.from <= w.to && p.to >= w.from);

/** Work days of two postings overlap. */
const together = (a: Posting, b: Posting) => a.from <= b.to && b.from <= a.to;

export interface Pair { helper: Posting; fitter: Posting | null }

/**
 * Pairs of one site and week: each helper posted there gets one fitter of the same site whose work days overlap his.
 * A foreman leads the site and is not counted as a pair. A fitter takes one helper at a time.
 */
export function pairsFor(all: Posting[], site: string, w: Week): Pair[] {
  const here = all.filter((p) => p.site === site && inWeek(p, w));
  const used = new Set<string>();
  return here.filter((p) => p.role === "helper").map((helper) => {
    const fitter = here.find((f) => f.role === "fitter" && !used.has(f.id) && together(f, helper)) ?? null;
    if (fitter) used.add(fitter.id);
    return { helper, fitter };
  });
}

/** Helpers without a fitter in any of the weeks (each counted once). */
export const unpairedHelpers = (all: Posting[], sites: string[], weeks: Week[]) =>
  new Set(weeks.flatMap((w) => sites.flatMap((s) => pairsFor(all, s, w).filter((p) => !p.fitter).map((p) => p.helper.worker)))).size;

/** The apply-by rule of /papers for one posting: a missing visa or registration and the date it had to be applied for. */
export interface ApplyBy { papers: PaperKey[]; travel: string; applyBy: string; daysLeft: number; late: boolean }

export function applyByFor(papers: WorkerPapers[], p: Posting, today: string, leadWeeks: number, bufferWeeks: number): ApplyBy | null {
  const wp = papers.find((x) => x.worker === p.worker);
  if (!wp) return null;
  const keys = APPLY_PAPERS.filter((k) => needsApplying(wp.papers[k]));
  if (!keys.length) return null;
  const applyBy = applyByDate(p.travelOut, leadWeeks, bufferWeeks);
  const daysLeft = daysBetween(today, applyBy);
  return { papers: keys, travel: p.travelOut, applyBy, daysLeft, late: daysLeft < 0 };
}

/** May this worker do the task alone? A person's decision (true / false) wins over the seed. */
export const mayAlone = (skills: WorkerSkills[], worker: string, task: TaskKey, decided?: boolean) =>
  decided ?? !!skills.find((s) => s.worker === worker)?.alone.includes(task);

export type PaperRisk =
  | { status: "none" }
  | { status: "ok" }
  | { status: "soon" | "expired"; paper: PaperKey; value: PaperValue; lapses: boolean };

const RANK = { ok: 0, soon: 1, expired: 2 } as const;

/**
 * The papers of one posting: the worst paper of the worker, where a paper that expires before the posting ends counts as
 * expired ("lapses during the posting"). `none` when the worker has no record in /papers.
 */
export function paperRisk(papers: WorkerPapers[], p: Posting, today: string, warnDays: number): PaperRisk {
  const wp = papers.find((x) => x.worker === p.worker);
  if (!wp) return { status: "none" };
  let worst: PaperRisk = { status: "ok" };
  let rank: number = RANK.ok;
  for (const [paper, value] of Object.entries(wp.papers) as [PaperKey, PaperValue][]) {
    const lapses = value.kind === "valid" && expiryDate(value.until) <= p.to;
    const status = lapses ? "expired" : cellStatus(value, today, warnDays);
    if (status !== "ok" && RANK[status] > rank) { worst = { status, paper, value, lapses }; rank = RANK[status]; }
  }
  return worst;
}

/** Workers posted in any of the weeks (each counted once). */
export const workersPosted = (all: Posting[], weeks: Week[]) => new Set(all.filter((p) => weeks.some((w) => inWeek(p, w))).map((p) => p.worker)).size;

/** Posted workers whose papers are expiring, missing, or lapse during a posting (each counted once). */
export const papersAtRisk = (all: Posting[], weeks: Week[], papers: WorkerPapers[], today: string, warnDays: number) =>
  new Set(
    all.filter((p) => weeks.some((w) => inWeek(p, w)) && ["soon", "expired"].includes(paperRisk(papers, p, today, warnDays).status)).map((p) => p.worker),
  ).size;

/** "2026-11-30" -> "30.11." */
export const dayMonth = (iso: string) => { const [, m, d] = iso.split("-"); return `${d}.${m}.`; };
