// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { AutomationMapData, Process } from "./data";

type Thresholds = AutomationMapData["thresholds"];
type Scored = Pick<Process, "impact" | "effort">;

/** The four quadrants, in reading order: top left, top right, bottom left, bottom right. */
export const QUADRANTS = ["first", "plan", "along", "later"] as const;
export type Quadrant = (typeof QUADRANTS)[number];

/** Priority of a process: impact minus effort (each scored 1 to 10). */
export const priority = (impact: number, effort: number) => impact - effort;

/** High impact = at or above the impact threshold; low effort = at or below the effort threshold. */
export const quadrantOf = (p: Scored, t: Thresholds): Quadrant =>
  p.impact >= t.impact ? (p.effort <= t.effort ? "first" : "plan") : p.effort <= t.effort ? "along" : "later";

/** Where to start: highest priority first; on a tie the process with more hours per month, then by id. */
export const ranked = (processes: readonly Process[]): Process[] =>
  [...processes].sort(
    (a, b) => priority(b.impact, b.effort) - priority(a.impact, a.effort) || b.hoursPerMonth - a.hoursPerMonth || a.id.localeCompare(b.id),
  );

export const totalHours = (processes: readonly Process[]) => processes.reduce((a, p) => a + p.hoursPerMonth, 0);
