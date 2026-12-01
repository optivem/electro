// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { PaperKey, PaperValue, WorkerPapers } from "./data";

export type PaperStatus = "ok" | "soon" | "expired";

/** A paper warns `warnDays` days before it expires and is red once expired or missing (null). */
export const paperStatus = (daysLeft: number | null, warnDays = 30): PaperStatus =>
  daysLeft === null || daysLeft < 0 ? "expired" : daysLeft <= warnDays ? "soon" : "ok";

/** An expiry written as a year or a month counts from its first day, so the warning comes early rather than late. */
export const expiryDate = (until: string) => {
  const [y, m = "01", d = "01"] = until.split("-");
  return `${y}-${m}-${d}`;
};

/** Whole days from `from` to `to` (both ISO dates). */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Status of one cell of the matrix: a registration in progress is yellow, missing or expired is red. */
export function cellStatus(v: PaperValue, today: string, warnDays: number): PaperStatus {
  switch (v.kind) {
    case "valid": return paperStatus(daysBetween(today, expiryDate(v.until)), warnDays);
    case "done": return "ok";
    case "pending": return "soon";
    case "missing": return "expired";
    case "expired": return "expired";
  }
}

const RANK: Record<PaperStatus, number> = { ok: 0, soon: 1, expired: 2 };
export const worstStatus = (list: PaperStatus[]): PaperStatus => list.reduce<PaperStatus>((a, b) => (RANK[b] > RANK[a] ? b : a), "ok");

/** "2031" -> "2031", "2027-08" -> "08/2027", "2026-12-12" -> "12.12.2026". */
export const formatUntil = (until: string) => {
  const [y, m, d] = until.split("-");
  return d ? `${d}.${m}.${y}` : m ? `${m}/${y}` : y;
};

/** A date the AI read from a scan; the office accepts it or corrects it. */
export interface ScanItem { id: string; worker: WorkerPapers["worker"]; paper: PaperKey; until: string; conf: number }

export const scanId = (worker: string, paper: PaperKey) => `S-${worker}-${paper}`;

export const scanItems = (workers: WorkerPapers[]): ScanItem[] =>
  workers.flatMap((w) =>
    (Object.entries(w.papers) as [PaperKey, PaperValue][]).flatMap(([paper, v]) =>
      v.kind === "valid" && v.conf !== undefined ? [{ id: scanId(w.worker, paper), worker: w.worker, paper, until: v.until, conf: v.conf }] : [],
    ),
  );

/** The matrix with the office's corrected dates (scan id -> ISO date) in place of what the AI read. */
export const withCorrections = (workers: WorkerPapers[], corrections: Record<string, string>): WorkerPapers[] =>
  workers.map((w) => ({
    ...w,
    papers: Object.fromEntries(
      (Object.entries(w.papers) as [PaperKey, PaperValue][]).map(([paper, v]) => {
        const fixed = corrections[scanId(w.worker, paper)];
        return [paper, fixed && v.kind === "valid" ? { kind: "valid", until: fixed } : v];
      }),
    ) as Record<PaperKey, PaperValue>,
  }));

/** How many cells are yellow and red. */
export function countStatuses(workers: WorkerPapers[], today: string, warnDays: number) {
  const all = workers.flatMap((w) => Object.values(w.papers).map((v) => cellStatus(v, today, warnDays)));
  return { soon: all.filter((s) => s === "soon").length, expired: all.filter((s) => s === "expired").length };
}

// ---- Apply-by rule (a rule, not AI): when a missing visa or registration must be applied for, given the planned travel date ----

/** The papers the apply-by rule watches. */
export const APPLY_PAPERS: PaperKey[] = ["visa", "registration"];

/** `iso` moved by `days` (UTC, so no time zone shifts the day). */
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);

/** Apply by = planned travel date − lead time − buffer (both in weeks). */
export const applyByDate = (travel: string, leadWeeks: number, bufferWeeks: number) => addDays(travel, -7 * (leadWeeks + bufferWeeks));

/** A paper that still has to be applied for: missing or expired (one in progress has been applied for). */
export const needsApplying = (v: PaperValue) => v.kind === "missing" || v.kind === "expired";

export interface ApplyByRow {
  worker: WorkerPapers["worker"];
  site: WorkerPapers["site"];
  travel: string;
  applyBy: string;
  /** The watched papers still to apply for, in table order. */
  papers: PaperKey[];
  /** Days from today to the apply-by date; negative = passed. */
  daysLeft: number;
  late: boolean;
}

/** One row per worker with a planned travel date and at least one watched paper still to apply for; late ones first. */
export function applyByRows(workers: WorkerPapers[], today: string, leadWeeks: number, bufferWeeks: number): ApplyByRow[] {
  return workers
    .flatMap((w) => {
      if (!w.travel) return [];
      const papers = APPLY_PAPERS.filter((k) => needsApplying(w.papers[k]));
      if (!papers.length) return [];
      const applyBy = applyByDate(w.travel, leadWeeks, bufferWeeks);
      const daysLeft = daysBetween(today, applyBy);
      return [{ worker: w.worker, site: w.site, travel: w.travel, applyBy, papers, daysLeft, late: daysLeft < 0 }];
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}
