export interface AuditRow {
  key: string;
  time: string;
  action: string;
  actionLabel: string;
  title?: string;
  subject?: string;
  by?: string;
  change?: string;
  reason?: string;
  /** Overrides the colour of the action tag (e.g. "rejected" for a refused attempt). */
  tone?: string;
  /** Extra small tag after the change (e.g. "bulk"). */
  badge?: string;
}

/** Audit log: every confirmation, rejection and undo with time, subject, reason and the figures before and after. Newest first. */
export function AuditLog({ rows, title, lead, empty }: { rows: AuditRow[]; title: string; lead: string; empty: string }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <p className="muted small">{lead}</p>
      <ul className="audit" aria-live="polite">
        {rows.length === 0 && <li className="muted">{empty}</li>}
        {rows.map((r) => (
          <li key={r.key}>
            <span className="mono">{r.time}</span>{" "}
            <span className={`tag ${r.tone ?? (r.action === "confirmed" ? "approved" : r.action === "rejected" ? "rejected" : "")}`}>{r.actionLabel}</span>{" "}
            {r.title && <strong>{r.title}</strong>}{r.title && r.subject && " · "}{r.subject}{r.by && <> <small className="muted">{r.by}</small></>}
            {r.change && <> <span className="aud-chg">{r.change}</span></>}
            {r.badge && <> <span className="tag">{r.badge}</span></>}
            {r.reason && <> <small className="muted">{r.reason}</small></>}
          </li>
        ))}
      </ul>
    </div>
  );
}
