// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { DailyReport, SuggestedTask } from "./data";

/** A reported blocker (missing material, another trade in the way) calls for a written obstruction notice to the customer. */
export const needsObstructionNotice = (r: Pick<DailyReport, "blocker">) => r.blocker;

/** The tasks a person decides on: an obstruction notice only when the foreman reported a blocker. */
export const tasksFor = (r: DailyReport): SuggestedTask[] =>
  r.tasks.filter((t) => t.kind !== "obstruction" || needsObstructionNotice(r));

/** "2026-11-27" -> "27.11.2026" (the same in Serbian and German). */
export const formatDate = (iso: string) => iso.split("-").reverse().join(".");

/** 34 -> "0:34". */
export const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
