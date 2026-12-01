// Pure rules of the inbox screen, kept out of the components so they can be read and tested on their own.
import type { InboxItem, ItemType, Routing } from "./data";

/** Types that have their own module; everything else goes to an archive folder. */
const MODULE_OF: Partial<Record<ItemType, string>> = { paper: "papers", defects: "defects", timesheet: "hours" };

/** Where a routed item ends up: a module of the app, or an archive folder named after its type (and site). */
export type Destination = { kind: "module"; slug: string } | { kind: "archive"; type: ItemType };

export const destinationOf = (r: Routing): Destination => {
  const slug = MODULE_OF[r.type];
  return slug ? { kind: "module", slug } : { kind: "archive", type: r.type };
};

export const sameRouting = (a: Routing, b: Routing) => a.type === b.type && a.site === b.site && a.handler === b.handler;

/** "2026-11-27T07:12" -> "27.11. 07:12". */
export const formatReceived = (iso: string) => {
  const [date, time = ""] = iso.split("T");
  const [, m, d] = date.split("-");
  return `${d}.${m}. ${time}`.trim();
};

/** Low confidence on the shared scale (under 70%). */
export const isLow = (conf: number) => conf < 70;

/** The three KPIs: items still waiting, of those the low-confidence ones, and items routed. */
export function inboxCounts(items: InboxItem[], decided: (id: string) => boolean) {
  const open = items.filter((i) => !decided(i.id));
  return { unrouted: open.length, low: open.filter((i) => isLow(i.conf)).length, routed: items.length - open.length };
}
