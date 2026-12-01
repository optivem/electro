import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "./insight.css";

export interface InsightItem { id: string; label: string; text: string; basis: [string, string | number][] }

interface RowState { status: "draft" | "confirmed" | "edited"; text: string | null; editing: boolean }

/** One pre-written sentence per KPI with an "AI-drafted" chip, the figures behind it, and Confirm / Edit that write to a review log. */
export function InsightLines({ items }: { items: InsightItem[] }) {
  const { t } = useTranslation();
  const uid = useId();
  const [state, setState] = useState<Record<string, RowState>>({});
  const [log, setLog] = useState<{ id: string; status: "confirmed" | "edited" }[]>([]);
  const area = useRef<HTMLTextAreaElement>(null);
  const st = (id: string): RowState => state[id] ?? { status: "draft", text: null, editing: false };
  const patch = (id: string, p: Partial<RowState>) => setState((s) => ({ ...s, [id]: { ...st(id), ...p } }));
  const focus = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());

  return (
    <div className="insight">
      <h3 className="ins-title">{t("insight.title")}</h3>
      <p className="ins-note">{t("insight.note")}</p>
      <div className="ins-rows">
        {items.map((it) => {
          const s = st(it.id), text = s.text ?? it.text;
          return (
            <section key={it.id} className="ins-row" aria-label={it.label}>
              <div className="ins-head">
                <b>{it.label}</b>
                <span className={`ins-chip ${s.status === "draft" ? "" : s.status}`}>{t(s.status === "draft" ? "insight.ai" : s.status === "confirmed" ? "insight.confirmed" : "insight.edited")}</span>
              </div>
              {s.editing ? (
                <>
                  <label className="ins-edit-l" htmlFor={`${uid}-${it.id}`}>{t("insight.editLabel")}</label>
                  <textarea id={`${uid}-${it.id}`} rows={3} defaultValue={text} ref={area} />
                  <div className="ins-btns">
                    <button type="button" className="primary" data-ins={`save-${it.id}`} onClick={() => {
                      const v = area.current?.value.trim();
                      if (v) { patch(it.id, { editing: false, text: v, status: "edited" }); setLog((l) => [...l, { id: it.id, status: "edited" }]); }
                      else patch(it.id, { editing: false });
                      focus(`[data-ins="edit-${it.id}"]`);
                    }}>{t("insight.save")}</button>
                    <button type="button" onClick={() => { patch(it.id, { editing: false }); focus(`[data-ins="edit-${it.id}"]`); }}>{t("insight.cancel")}</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="ins-text">{text}</p>
                  <details className="ins-basis">
                    <summary>{t("insight.basis")}</summary>
                    <dl>{it.basis.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  </details>
                  <div className="ins-btns">
                    <button type="button" className="primary" disabled={s.status === "confirmed"} onClick={() => {
                      patch(it.id, { status: "confirmed" }); setLog((l) => [...l, { id: it.id, status: "confirmed" }]); focus(`[data-ins="edit-${it.id}"]`);
                    }}>{t("insight.confirm")}</button>
                    <button type="button" data-ins={`edit-${it.id}`} onClick={() => { patch(it.id, { editing: true }); focus(`#${CSS.escape(`${uid}-${it.id}`)}`); }}>{t("insight.edit")}</button>
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      <div className="ins-log">
        <h4>{t("insight.logTitle")}</h4>
        <ul aria-live="polite">
          {log.length === 0 && <li className="ins-empty">{t("insight.logEmpty")}</li>}
          {log.map((e, i) => <li key={i}><b>{items.find((x) => x.id === e.id)?.label ?? e.id}</b>: {t(e.status === "confirmed" ? "insight.logC" : "insight.logE")}, {t("insight.date")}</li>)}
        </ul>
      </div>
    </div>
  );
}
