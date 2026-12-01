import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export type StackRole = "party" | "amount" | "status" | "date" | "act";

export interface StackColumn {
  label: string;
  /** Role in the phone card layout (below 480px): party first, amount and status/date on the next lines, actions last. */
  role?: StackRole;
  className?: string;
}

/** Table that turns into one card per row on phones; columns without a role go into a "More details" disclosure.
 *  `footer` is a totals row: one cell per column (null leaves it empty); on phones it stays one card. */
export function StackTable({ columns, rows, className = "", footer }: { columns: StackColumn[]; rows: { key: string; cells: ReactNode[] }[]; className?: string; footer?: ReactNode[] }) {
  const { t } = useTranslation();
  const more = columns.map((c, i) => ({ c, i })).filter(({ c }) => !c.role);
  return (
    <table className={`stack-table ${className}`}>
      <thead><tr>{columns.map((c, i) => <th key={i} className={c.className}>{c.label}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            {r.cells.map((cell, i) => {
              const c = columns[i];
              return <td key={i} data-label={c.label} className={[c.role ? `st-${c.role}` : "st-more", c.className].filter(Boolean).join(" ")}>{cell}</td>;
            })}
            {more.length > 0 && (
              <td className="st-more-cell">
                <details><summary>{t("template.moreDetails")}</summary>
                  <dl>{more.map(({ c, i }) => <div key={i} className="contents"><dt>{c.label}</dt><dd>{r.cells[i]}</dd></div>)}</dl>
                </details>
              </td>
            )}
          </tr>
        ))}
      </tbody>
      {footer && (
        <tfoot>
          <tr>
            {footer.map((cell, i) => {
              const c = columns[i];
              return <td key={i} data-label={c.label} className={[c.role ? `st-${c.role}` : "st-more", c.className].filter(Boolean).join(" ")}>{cell}</td>;
            })}
          </tr>
        </tfoot>
      )}
    </table>
  );
}
