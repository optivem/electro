// Helpers for state that travels over /api: Dates become ISO strings on the wire and are revived on the way back.
import { useEffect, useRef } from "react";
import type { DecisionRequest } from "./contracts";

export type Wire<T> = T extends Date ? string : T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> } : T;

/** What a screen's GET returns: its (read-only) reference data plus the viewer's saved state (null = untouched). */
export interface ScreenDto<D, S = never> { data: D; state: Wire<S> | null }

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
/** Turns ISO timestamps in saved state back into Dates. */
export function reviveDates<T>(v: unknown): T {
  if (typeof v === "string" && ISO.test(v)) return new Date(v) as T;
  if (Array.isArray(v)) return v.map((x) => reviveDates(x)) as T;
  if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, reviveDates(x)])) as T;
  return v as T;
}

type Saved = { decisions: Record<string, unknown>; log: unknown[] } & Record<string, unknown>;
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * What changed between two states of a decision screen, as one `POST /api/<slug>/decisions` request:
 * the decisions that differ (`null` = taken back), the audit entries added in front of the log, and any other key that changed.
 * null = nothing changed.
 */
export function diffState(prev: Saved, next: Saved): DecisionRequest | null {
  const decisions: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(prev.decisions), ...Object.keys(next.decisions)])) {
    if (!same(prev.decisions[k], next.decisions[k])) decisions[k] = next.decisions[k] ?? null;
  }
  const entries = next.log.slice(0, Math.max(0, next.log.length - prev.log.length));
  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(next)) if (k !== "decisions" && k !== "log" && !same(prev[k], next[k])) patch[k] = next[k];
  const ids = Object.keys(decisions);
  if (!ids.length && !entries.length && !Object.keys(patch).length) return null;
  const id = ids[0] ?? ((entries[0] as { id?: string } | undefined)?.id ?? "");
  const d = decisions[id] as { action?: string; note?: string } | string | null | undefined;
  const action = !ids.length ? "logged" : d === null || d === undefined ? "undone" : typeof d === "string" ? d : (d.action ?? "decided");
  const note = d && typeof d === "object" && typeof d.note === "string" ? d.note : undefined;
  return { id, action, ...(note ? { note } : {}), meta: { decisions, entries, patch } };
}

/**
 * Sends every change of `state` to the API as a decision (see diffState), one request at a time and in order.
 * `onSaved` receives the server's new state once nothing newer is waiting. The state a screen starts with is not sent.
 */
export function useSyncDecisions<S extends object>(send: (r: DecisionRequest) => Promise<unknown>, state: S, onSaved: (s: unknown) => void) {
  const sent = useRef(state);
  const latest = useRef(state);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  latest.current = state;
  useEffect(() => {
    const req = diffState(sent.current as unknown as Saved, state as unknown as Saved);
    sent.current = state;
    if (!req) return;
    pending.current++;
    chain.current = chain.current.then(() => send(req)).then(
      (saved) => { if (--pending.current === 0 && latest.current === state) onSaved(saved); },
      (e) => { pending.current--; console.error("Saving to the demo API failed", e); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}
