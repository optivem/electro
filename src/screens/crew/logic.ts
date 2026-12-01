// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { PaperKey, PaperValue, WorkerPapers } from "@/screens/papers/data";
import { cellStatus, expiryDate } from "@/screens/papers/logic";
import type { Posting, Week } from "./data";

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
