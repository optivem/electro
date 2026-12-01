// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { ClosureDraft, Defect } from "./data";

/** A defect can be reported as closed only with a photo of the fixed work. */
export const canClose = (photos: number) => photos > 0;

/** Below this confidence a person checks the AI's translation against the German original. */
export const CHECK_BELOW = 80;

/** Closed: in the customer's list already, or closed by a foreman's decision on this screen. */
export const isClosed = (d: Defect, closedNow: boolean) => d.status === "closed" || closedNow;

/** Open defects per owner, in the order owners first appear in the list. */
export function splitByOwner(defects: Defect[], closed: (d: Defect) => boolean) {
  const out = new Map<Defect["owner"], { open: number; total: number }>();
  for (const d of defects) {
    const o = out.get(d.owner) ?? { open: 0, total: 0 };
    o.total++;
    if (!closed(d)) o.open++;
    out.set(d.owner, o);
  }
  return [...out.entries()].map(([owner, n]) => ({ owner, ...n }));
}

/** The AI's German closure message for one defect list: one line per point, closed points with their photo. */
export function closureText(c: ClosureDraft, defects: Defect[], docName: string, closed: (d: Defect) => boolean) {
  const items = defects.filter((d) => d.list === c.list);
  const lines = items.map((d, i) => `Punkt ${i + 1}: ${closed(d) ? d.fixDe : d.openDe}`);
  return `Mängelbeseitigung – ${docName}, Mängelliste Nr. ${c.list}\n\n${lines.join("\n")}`;
}

/** A closure message is drafted once at least one point of its list is closed. */
export const hasDraft = (c: ClosureDraft, defects: Defect[], closed: (d: Defect) => boolean) =>
  defects.some((d) => d.list === c.list && closed(d));

/** What a pin on the plan shows: open, in progress (the closing photo is attached, not yet closed) or closed. */
export type PinStatus = "open" | "progress" | "closed";
export const pinStatus = (closed: boolean, hasPhoto: boolean): PinStatus => (closed ? "closed" : hasPhoto ? "progress" : "open");
