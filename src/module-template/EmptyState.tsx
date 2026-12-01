import type { ReactNode } from "react";

/**
 * One empty / all-clear state: one sentence, the totals that were decided, the next action.
 * `pending` marks a screen or list that has nothing yet (neutral edge instead of the green all-clear).
 */
export function EmptyState({ title, text, totals, action, pending }: { title: string; text?: ReactNode; totals?: { label: string; value: ReactNode }[]; action?: ReactNode; pending?: boolean }) {
  return (
    <div className={`done-card${pending ? " pending" : ""}`} role="status">
      <h3>{!pending && <span aria-hidden="true">✓ </span>}{title}</h3>
      {text && <p>{text}</p>}
      {totals && totals.length > 0 && <ul className="done-totals">{totals.map((x) => <li key={x.label}>{x.label}: <b>{x.value}</b></li>)}</ul>}
      {action && <div className="done-next">{action}</div>}
    </div>
  );
}
