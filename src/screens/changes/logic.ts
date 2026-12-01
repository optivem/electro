// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { CalcLine, ChangeOrder, ChangeStatus, LabourRate, UnitPrice } from "./data";

/** Below this confidence the project lead reads the whole draft before approving; never bulk-approved. */
export const CHECK_BELOW = 80;

export const STATUSES: ChangeStatus[] = ["draft", "sent", "accepted", "rejected"];

const r2 = (n: number) => Math.round(n * 100) / 100;

/** A person's correction of one calculation line: quantity (hours, pieces, metres, or % for a surcharge) and rate in €. */
export interface Fix { qty: number; rate: number }
/** Corrections by line id (l1, m2, z1, ...). */
export type Fixes = Record<string, Fix>;

/**
 * The calculation of one order after the corrections: labour = hours × rate per role, material = quantity × price-list price,
 * surcharges in % on the labour or material sum, total net. Every amount rounded to the cent.
 */
export function calcOf(c: ChangeOrder, prices: UnitPrice[], rates: LabourRate[], fixes: Fixes = {}) {
  const lines = c.calc.lines.map((l) => {
    const r = l.kind === "labour" ? rates.find((x) => x.role === l.ref) : undefined;
    const p = l.kind === "material" ? prices.find((x) => x.code === l.ref) : undefined;
    if (!r && !p) throw new Error(`unknown ${l.kind} ${l.ref}`);
    const aiRate = r ? r.rate : p!.price;
    const f = fixes[l.id];
    const qty = f?.qty ?? l.qty, rate = f?.rate ?? aiRate;
    return { ...l, de: (r ?? p)!.de, name: (r ?? p)!.name, unit: p?.unit, aiQty: l.qty, aiRate, qty, rate, fix: f, total: r2(qty * rate) };
  });
  const sum = (k: CalcLine["kind"]) => r2(lines.filter((l) => l.kind === k).reduce((a, l) => a + l.total, 0));
  const labour = sum("labour"), material = sum("material");
  const surcharges = c.calc.surcharges.map((s) => {
    const f = fixes[s.id];
    const pct = f?.qty ?? s.pct;
    return { ...s, pct, aiPct: s.pct, fix: f, total: r2(((s.base === "labour" ? labour : material) * pct) / 100) };
  });
  const extra = r2(surcharges.reduce((a, s) => a + s.total, 0));
  return { lines, surcharges, labour, material, extra, total: r2(labour + material + extra) };
}
export type Calc = ReturnType<typeof calcOf>;

/** Lines the AI guessed and no person has checked or corrected yet. */
export const openGuesses = (calc: Calc) => [...calc.lines, ...calc.surcharges].filter((l) => l.guess && !l.fix).length;

/** What the decisions on this screen say about one order. */
export interface Steps {
  /** The project lead approved the AI draft (possibly edited). */
  approved: boolean;
  /** The office marked it as sent to the customer. */
  sent: boolean;
  /** The customer's answer, as recorded by the office. */
  answer: "accepted" | "rejected" | null;
}

/** Status after the decisions: a draft becomes sent only once approved and marked sent; an answer only after sending. */
export function statusOf(c: ChangeOrder, s: Steps): ChangeStatus {
  let st = c.status;
  if (st === "draft" && s.approved && s.sent) st = "sent";
  if (st === "sent" && s.answer) st = s.answer;
  return st;
}

/** € sum and count per status. */
export function sumByStatus(items: { status: ChangeStatus; total: number }[]) {
  const out = Object.fromEntries(STATUSES.map((s) => [s, { sum: 0, n: 0 }])) as Record<ChangeStatus, { sum: number; n: number }>;
  for (const i of items) { out[i.status].sum = r2(out[i.status].sum + i.total); out[i.status].n++; }
  return out;
}
