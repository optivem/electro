// Pure rules of the workflow screen.
import type { FlowLane } from "./data";

/** Number of every step across the lanes (1-based, field first), so a step can be named "step 4" in print. */
export function numbered(lanes: FlowLane[]): { lane: FlowLane; first: number }[] {
  let n = 1;
  return lanes.map((lane) => { const first = n; n += lane.steps.length; return { lane, first }; });
}

/** The most steps in one lane: on wide screens every lane gets that many columns, so the cards line up. */
export const maxSteps = (lanes: FlowLane[]) => Math.max(1, ...lanes.map((l) => l.steps.length));
