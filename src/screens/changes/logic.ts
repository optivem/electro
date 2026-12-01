// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { ChangeOrder, ChangeStatus, EstimateLine, UnitPrice } from "./data";

/** Below this confidence the project lead reads the whole draft before approving; never bulk-approved. */
export const CHECK_BELOW = 80;

export const STATUSES: ChangeStatus[] = ["draft", "sent", "accepted", "rejected"];

/** A line of the estimate with its price from the table: qty × unit price. Amounts rounded to the cent. */
export function priced(lines: EstimateLine[], prices: UnitPrice[]) {
  return lines.map((l) => {
    const p = prices.find((x) => x.code === l.code);
    if (!p) throw new Error(`unknown price code ${l.code}`);
    return { ...l, p, total: Math.round(l.qty * p.price * 100) / 100 };
  });
}

/** The estimate's total in €. */
export const estimateTotal = (lines: EstimateLine[], prices: UnitPrice[]) =>
  Math.round(priced(lines, prices).reduce((a, l) => a + l.total, 0) * 100) / 100;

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
  for (const i of items) { out[i.status].sum = Math.round((out[i.status].sum + i.total) * 100) / 100; out[i.status].n++; }
  return out;
}
