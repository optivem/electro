// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { OpenOrder, Shortage } from "./data";

/** Below this confidence the foreman reads the quote again before confirming (never bulk-confirmed). */
export const CHECK_BELOW = 80;

/** Days counted as "this week": today and the six days after it. */
export const WEEK_DAYS = 7;

const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Due this week: expected from today up to six days later (a date in the past counts as late, not as due). */
export const dueThisWeek = (eta: string, today: string) => {
  const d = (day(eta) - day(today)) / 86_400_000;
  return d >= 0 && d < WEEK_DAYS;
};

/** Late: the expected delivery day has passed. */
export const isLate = (eta: string, today: string) => day(eta) < day(today);

/** A quantity a person types: a whole number from 1 to 9999, or null. */
export function parseQty(v: string): number | null {
  const n = Number(v.trim());
  return Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
}

/** A delivery date the office picks: a valid ISO date not before today. */
export const validEta = (v: string, today: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(day(v)) && day(v) >= day(today);

/** One line of the per-site list: a placed order, or a confirmed line still waiting for the office. */
export interface SiteLine { id: string; site: string; article: OpenOrder["article"]; qty: number; unit: OpenOrder["unit"]; eta: string | null }

/** Lines per site, ordered by expected delivery (waiting lines last), in the order of `sites`. */
export function bySite(sites: string[], lines: SiteLine[]) {
  return sites.map((site) => ({
    site,
    lines: lines.filter((l) => l.site === site).sort((a, b) => (a.eta ?? "9999").localeCompare(b.eta ?? "9999")),
  }));
}

/** The order line as it stands: the foreman's quantity when edited, otherwise the AI's. */
export const lineQty = (s: Shortage, edited: number | undefined) => edited ?? s.qty;
