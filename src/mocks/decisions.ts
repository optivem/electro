// The server side of POST /api/<slug>/decisions: record the decisions and their audit entries in the screen's saved state.
// Generic for every module; the screen-specific wording of an audit entry arrives in `meta.entries`.
import type { DecisionRequest } from "@/lib/contracts";
import { isObj } from "./seed";

type State = { decisions: Record<string, unknown>; log: unknown[] } & Record<string, unknown>;

export function applyDecision(saved: Record<string, unknown> | null, req: DecisionRequest): State {
  const s: State = isObj(saved) && isObj(saved.decisions) && Array.isArray(saved.log) ? (saved as State) : { decisions: {}, log: [] };
  const at = new Date().toISOString();
  const changes = req.meta?.decisions ?? { [req.id]: req.action === "undone" ? null : { action: req.action, ...(req.note ? { note: req.note } : {}) } };
  const decisions = { ...s.decisions };
  for (const [id, d] of Object.entries(changes)) { if (d === null) delete decisions[id]; else decisions[id] = d; }
  const entries = (req.meta?.entries ?? [{ id: req.id, action: req.action }]).map((e) => (isObj(e) ? { at, ...e } : e));
  return { ...s, ...req.meta?.patch, decisions, log: [...entries, ...s.log] };
}
