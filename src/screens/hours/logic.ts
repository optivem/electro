// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { ClockStep, ClockTimes, HoursData, RegieWork, WorkerWeek } from "./data";

type Rules = HoursData["rules"];

/** Working-time checks: more than 10 hours a day, less than 11 hours of rest, work on a Sunday. */
export const overTenHours = (hours: number, max = 10) => hours > max;
export const shortRest = (restHours: number, min = 11) => restHours < min;
export const isSunday = (iso: string) => new Date(`${iso}T12:00:00`).getDay() === 0;

/** Regie work turns red when the customer's signature has been waiting more than 3 days. */
export const signatureLate = (daysWaiting: number, redAfter = 3) => daysWaiting > redAfter;

/** The break that belongs to a day of work (the longest rule that applies). */
export const breakFor = (hours: number, rules: Rules) =>
  rules.breaks.reduce((b, r) => (hours > r.over ? Math.max(b, r.hours) : b), 0);

/** End of the working day, as hours after midnight: start + work + break. */
export const endOf = (w: WorkerWeek, day: number, rules: Rules) => w.start[day] + w.hours[day] + breakFor(w.hours[day], rules);

/** Rest before `day`: from the end of the day before to the start of this one; null when either day has no work. */
export const restBefore = (w: WorkerWeek, day: number, rules: Rules): number | null =>
  day > 0 && w.hours[day] > 0 && w.hours[day - 1] > 0 ? 24 - endOf(w, day - 1, rules) + w.start[day] : null;

export type DayFlag = "over" | "rest" | "sunday";

/** The rule flags of one worker on one day. */
export function dayFlags(w: WorkerWeek, day: number, days: string[], rules: Rules): DayFlag[] {
  if (!w.hours[day]) return [];
  const flags: DayFlag[] = [];
  if (overTenHours(w.hours[day], rules.maxHoursDay)) flags.push("over");
  const rest = restBefore(w, day, rules);
  if (rest !== null && shortRest(rest, rules.minRestHours)) flags.push("rest");
  if (!rules.sundayWork && isSunday(days[day])) flags.push("sunday");
  return flags;
}

export const weekTotal = (w: WorkerWeek) => w.hours.reduce((a, b) => a + b, 0);

/** Every day over 10 hours in the week: which worker, which day. */
export const daysOverTen = (workers: WorkerWeek[], rules: Rules) =>
  workers.flatMap((w) => w.hours.flatMap((h, day) => (overTenHours(h, rules.maxHoursDay) ? [{ worker: w.worker, day }] : [])));

/** Where a regie report stands after the office's decisions. "held" = waiting time held back for the project lead. */
export type RegieStatus = "signed" | "held" | "waiting";

export const regieStatus = (r: RegieWork, signedNow: boolean, held: boolean): RegieStatus =>
  r.signed || signedNow ? "signed" : held ? "held" : "waiting";

export const regieAmount = (r: RegieWork, rate: number) => r.hours * rate;

/** 6.5 -> "06:30". */
export const clock = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

/** "2026-11-27" -> "27.11." */
export const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/** What the foreman can tap next for one worker, from the steps already recorded. The break is optional. */
export type ClockState = "off" | "working" | "break" | "back" | "out";
export const clockState = (done: ClockStep[]): ClockState =>
  done.includes("out") ? "out" : done.includes("breakEnd") ? "back" : done.includes("breakStart") ? "break" : done.includes("in") ? "working" : "off";

/** The buttons for a state, in order: in -> break -> back -> out (a break may be skipped). */
export const nextSteps = (state: ClockState): ClockStep[] =>
  state === "off" ? ["in"] : state === "working" ? ["breakStart", "out"] : state === "break" ? ["breakEnd"] : state === "back" ? ["out"] : [];

/** Hours worked in the day: clocked time minus the break taken, or minus the legal break when the foreman accepted the AI's suggestion. */
export function workedHours(t: ClockTimes, steps: ClockStep[], rules: Rules, breakAccepted: boolean) {
  const gross = t.out - t.in;
  const taken = steps.includes("breakStart") && steps.includes("breakEnd") ? t.breakEnd - t.breakStart : breakAccepted ? breakFor(gross, rules) : 0;
  return gross - taken;
}

/** The AI's break suggestion: a day over 6 h clocked out with no break recorded. */
export const breakMissing = (t: ClockTimes, steps: ClockStep[], rules: Rules) =>
  steps.includes("out") && !steps.includes("breakStart") && breakFor(t.out - t.in, rules) > 0;

/** 7.5 -> "7 h 30 min" parts for display. */
export const hm = (h: number) => ({ h: Math.floor(h + 1e-9), m: Math.round((h % 1) * 60) });
