// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { ProgressDecision, Section } from "./data";

export type ProgressStatus = "ahead" | "onPlan" | "behind";

/** The done % that counts: the person's figure when they confirmed, else the last confirmed one (a rejected estimate changes nothing). */
export const doneOf = (s: Section, d?: ProgressDecision) => (d?.action === "confirmed" ? d.value ?? s.ai.estimate : s.done);

/** Ahead when done reaches the plan; behind when it is more than `behindBy` points under it; on plan in between. */
export const statusOf = (done: number, planned: number, behindBy: number): ProgressStatus =>
  done >= planned ? "ahead" : planned - done > behindBy ? "behind" : "onPlan";

/** Average of a list of percentages, rounded (0 for an empty list). */
export const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, x) => a + x, 0) / xs.length) : 0);

/** A done % typed by a person: a whole number from 0 to 100, else null. */
export const parsePct = (v: string): number | null => {
  const n = Number(v.trim());
  return v.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
};
