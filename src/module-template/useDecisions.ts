import { useCallback, useRef, useState } from "react";
import { reviveDates, useSyncDecisions, type Wire } from "@/lib/wire";
import type { DecisionRequest } from "@/lib/contracts";
import { useRoleId } from "@/lib/useRole";

// The one decision hook of every module: decide / undo / audit entries / persistence.
// Transport-agnostic: the hook only knows `persist.saved` (what the API returned) and `persist.save` (sends one decision: POST /api/<slug>/decisions,
// which records it with its audit entry and returns the new state). A change shows locally first, is then sent, and the server's answer replaces the local state.

export type DecisionAction = "confirmed" | "rejected";
export type LogAction = DecisionAction | "undone";

export interface Decision { action: DecisionAction; reason?: number }
export type Decisions = Record<string, Decision>;

/** One audit-log entry. `meta` is whatever the screen wants to keep (before/after figures, ...). */
export interface LogEntry<M = undefined> {
  at: Date;
  id: string;
  action: LogAction;
  reason?: number;
  /** Role id of the person who decided (the role picked in the shell); show it with `useRole().who(by)`. */
  by?: string;
  meta: M;
}

/** The saved state of a decision screen. `X` holds screen-specific extras (e.g. the queue's items). */
export type DecisionsState<D = Decision, L = LogEntry, X extends object = object> = { decisions: Record<string, D>; log: L[] } & X;

export interface Persist<S> { saved: Wire<S> | null; save: (d: DecisionRequest) => Promise<Wire<S>> }

const isSaved = (v: unknown): boolean =>
  typeof v === "object" && v !== null && typeof (v as { decisions?: unknown }).decisions === "object" && Array.isArray((v as { log?: unknown }).log);

/**
 * Core store: decisions keyed by id plus the audit log (newest first). A person decides; every change is logged.
 * Screen-specific rules (roles, limits, bulk actions) stay in the screen and change the state through `update`.
 * `entry` callbacks receive the previous decision of that id, so the log can say "before -> after".
 */
export function useDecisionStore<D = Decision, L = LogEntry, X extends object = object>(persist: Persist<DecisionsState<D, L, X>>, extra?: X) {
  type S = DecisionsState<D, L, X>;
  const fresh = { decisions: {}, log: [], ...extra } as S;
  const [st, setSt] = useState<S>(() => (isSaved(persist.saved) ? { ...fresh, ...reviveDates<S>(persist.saved) } : fresh));
  useSyncDecisions(persist.save, st, (saved) => { if (isSaved(saved)) setSt({ ...fresh, ...reviveDates<S>(saved) }); });

  /** Free-form change of the whole state (always saved). */
  const update = useCallback((fn: (s: S) => S) => setSt(fn), []);
  /** Records a decision (the decision may carry a note) and prepends the audit entry. */
  const decide = useCallback((id: string, d: D, entry: (prev: D | undefined) => L) => {
    setSt((s) => ({ ...s, decisions: { ...s.decisions, [id]: d }, log: [entry(s.decisions[id]), ...s.log] }));
  }, []);
  /** Takes a decision back and logs it. */
  const undo = useCallback((id: string, entry: (prev: D | undefined) => L) => {
    setSt((s) => {
      const decisions = { ...s.decisions };
      delete decisions[id];
      return { ...s, decisions, log: [entry(s.decisions[id]), ...s.log] };
    });
  }, []);

  return { state: st, decisions: st.decisions, log: st.log, update, decide, undo };
}

/** The standard case: confirm / reject / undo with a reason code and screen-defined `meta` in the audit log.
 *  Every entry records the role picked in the shell as `by`. */
export function useDecisions<M = undefined>(persist: Persist<DecisionsState<Decision, LogEntry<M>>>) {
  const s = useDecisionStore<Decision, LogEntry<M>>(persist);
  const { decide: put, undo: drop } = s;
  const by = useRoleId();
  const decide = useCallback((id: string, action: LogAction, meta: M, reason?: number) => {
    const entry = (): LogEntry<M> => ({ at: new Date(), id, action, reason, ...(by ? { by } : {}), meta });
    if (action === "undone") drop(id, entry);
    else put(id, { action, reason }, entry);
  }, [put, drop, by]);
  return { decisions: s.decisions, log: s.log, decide };
}

// ---- Approval queue: AI suggestions with bulk approval and an all-clear moment ----

export interface QueueItem { id: string; conf: number; amount: number; flag?: boolean }
export type QueueDecision = "approved" | "rejected";
export type QueueAction = QueueDecision | "undone";
export type QueueExtra<T> = { items: T[]; clearAt: Date | null; sampleN: number };
export type QueueState<T, L> = DecisionsState<QueueDecision, L, QueueExtra<T>>;

/** Confidence bands: high >= 90, medium 70-89, low < 70. */
export const band = (c: number) => (c >= 90 ? "high" : c >= 70 ? "med" : "low");

/** What the screen decides: who may approve what, and what its audit lines look like. The hook only calls these. */
export interface QueueRules<T extends QueueItem, L> {
  /** null = allowed; otherwise the audit entry for the refused attempt (the attempt changes nothing else). */
  refuse(action: "approve" | "reject" | "undo" | "bulk", item: T | null): L | null;
  /** May the current user approve this item? `null` asks "may they approve at all". */
  canApprove(item: T | null): boolean;
  decision(d: { id: string; action: QueueAction; before: string; after: string; bulk: boolean }): L;
  cleared(c: { at: Date; n: number; approved: number; rejected: number }): L;
}

const tally = <T extends QueueItem>(items: T[], decisions: Record<string, QueueDecision>) => {
  const v = Object.values(decisions);
  const approved = v.filter((d) => d === "approved").length, rejected = v.filter((d) => d === "rejected").length;
  return { approved, rejected, pending: items.length - approved - rejected };
};

/** Queue flavour of the decision hook. Role limits and audit wording stay in the screen as `rules`. */
export function useQueueDecisions<T extends QueueItem, L>(persist: Persist<QueueState<T, L>>, initial: T[], rules: QueueRules<T, L>) {
  const store = useDecisionStore<QueueDecision, L, QueueExtra<T>>(persist, { items: initial, clearAt: null, sampleN: 0 });
  const { state: s, update } = store;
  const r = useRef(rules);
  r.current = rules;

  // One audit line per item: before -> after. Bulk approvals log every item separately.
  const apply = (p: QueueState<T, L>, id: string, action: QueueAction, bulk: boolean): QueueState<T, L> => {
    const before = p.decisions[id] ?? "pending";
    const decisions = { ...p.decisions };
    if (action === "undone") delete decisions[id]; else decisions[id] = action;
    return { ...p, decisions, log: [r.current.decision({ id, action, before, after: action === "undone" ? "pending" : action, bulk }), ...p.log] };
  };
  // All clear: the moment the last pending suggestion is decided, one line goes to the audit log.
  const afterDecide = (p: QueueState<T, L>, wasPending: number): QueueState<T, L> => {
    const c = tally(p.items, p.decisions);
    if (c.pending === 0 && wasPending > 0) { const at = new Date(); return { ...p, clearAt: at, log: [r.current.cleared({ at, n: p.items.length, ...c }), ...p.log] }; }
    return c.pending > 0 ? { ...p, clearAt: null } : p;
  };
  const refused = (p: QueueState<T, L>, e: L): QueueState<T, L> => ({ ...p, log: [e, ...p.log] });

  const decide = useCallback((id: string, action: QueueAction) => update((p) => {
    const a = p.items.find((x) => x.id === id);
    if (!a) return p;
    const e = r.current.refuse(action === "approved" ? "approve" : action === "rejected" ? "reject" : "undo", a);
    if (e) return refused(p, e);
    return afterDecide(apply(p, id, action, false), tally(p.items, p.decisions).pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [update]);

  const bulkApprove = useCallback((ids: string[]) => update((p) => {
    const e = r.current.refuse("bulk", null);
    if (e) return refused(p, e);
    let n = p;
    ids.forEach((id) => { if (!n.decisions[id]) n = apply(n, id, "approved", true); });
    return afterDecide(n, tally(p.items, p.decisions).pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [update]);

  const refuseBulk = useCallback(() => update((p) => { const e = r.current.refuse("bulk", null); return e ? refused(p, e) : p; }), [update]);

  /** Adds one invented suggestion (id s1, s2, ...) so the queue can be tried again. */
  const addSample = useCallback((make: (id: string, n: number) => T) => update((p) => {
    const n = p.sampleN + 1;
    return { ...p, items: [...p.items, make("s" + n, n)], clearAt: null, sampleN: n };
  }), [update]);

  // Flagged items (impossible reading, copied value, any rule flag) are never bulk-approvable, even at high confidence.
  const pendingHigh = s.items.filter((a) => !s.decisions[a.id] && band(a.conf) === "high");
  const candidates = pendingHigh.filter((a) => !a.flag);
  const canAny = rules.canApprove(null);
  const highPending = canAny ? candidates.filter((a) => rules.canApprove(a)) : candidates;

  return {
    items: s.items, decisions: s.decisions, log: s.log, clearAt: s.clearAt, counts: tally(s.items, s.decisions),
    decide, bulkApprove, refuseBulk, addSample,
    highPending, heldBack: pendingHigh.filter((a) => a.flag).length, over: candidates.length - highPending.length, canAny,
  };
}
