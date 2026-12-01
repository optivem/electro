import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useRole } from "@/lib/useRole";
import type { Decisions } from "./useDecisions";
import { ConfidenceChip, ConfidenceMeter } from "./confidence";
import { EmptyState } from "./EmptyState";
import { QueueTabs, inView, type QueueView } from "./QueueTabs";

export interface Suggestion {
  id: string;
  kicker: string;
  title: string;
  body: ReactNode;
  /** 0-100. Below `lowBelow` the card is flagged and a person must check before confirming. */
  confidence: number;
  /** Shown under the body; depends on the decision, so the screen builds it. */
  impact: ReactNode;
}

interface Props {
  items: Suggestion[];
  decisions: Decisions;
  rejectReasons: string[];
  lowBelow: number;
  lowFlag: string;
  empty: string;
  onConfirm: (id: string) => void;
  onReject: (id: string, reason: number) => void;
  onUndo: (id: string) => void;
  /** Permission-matrix action a suggestion's decision needs (one for all, or per id). Blocked rows are disabled, show the reason and are never bulk-selectable. */
  action?: string | ((id: string) => string | undefined);
}

/** AI suggestion queue: compact rows with status tabs and counts, a checkbox per open row and "Confirm N selected"
 *  (sticky at the bottom on phones). Each row shows reason and confidence; a person confirms, rejects (with a reason) or undoes.
 *  Low-confidence rows are flagged and never bulk-selectable: a person checks them one by one. */
export function SuggestionQueue({ items, decisions, rejectReasons, lowBelow, lowFlag, empty, onConfirm, onReject, onUndo, action }: Props) {
  const { t } = useTranslation();
  const { can, why } = useRole();
  const blockedWhy = (id: string) => { const a = typeof action === "function" ? action(id) : action; return a && !can(a) ? why(a) : null; };
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [view, setView] = useState<QueueView>("all");
  const [picked, setPicked] = useState<string[]>([]);
  const select = useRef<HTMLSelectElement>(null);

  useEffect(() => { if (rejecting) select.current?.focus(); }, [rejecting]);

  if (!items.length) return <EmptyState title={empty} />;

  const open = items.filter((s) => !decisions[s.id]);
  const pickable = open.filter((s) => s.confidence >= lowBelow && !blockedWhy(s.id)).map((s) => s.id);
  const sel = picked.filter((id) => pickable.includes(id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const confirmed = Object.values(decisions).filter((d) => d.action === "confirmed").length;
  const shown = items.filter((s) => inView(view, !!decisions[s.id]));

  const cancel = (id: string) => {
    setRejecting(null); setInvalid(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-reject="${id}"]`)?.focus());
  };
  const go = (id: string) => {
    const v = select.current?.value;
    if (!v) { setInvalid(true); select.current?.focus(); return; }
    setRejecting(null); setInvalid(false);
    onReject(id, +v);
  };

  return (
    <div className="q-wrap">
      {open.length === 0 && (
        <EmptyState title={empty} totals={[{ label: t("template.total"), value: t("template.decided", { confirmed, rejected: items.length - confirmed }) }]} />
      )}
      <div className="q-tools">
        <QueueTabs view={view} counts={{ open: open.length, done: items.length - open.length, all: items.length }} onChange={setView} />
        {pickable.length > 1 && (
          <div className="q-bulk">
            <label><input type="checkbox" checked={sel.length === pickable.length} onChange={(e) => setPicked(e.target.checked ? pickable : [])} />{t("template.selectAll")}</label>
          </div>
        )}
      </div>
      {shown.length === 0 && <p className="muted">{t("template.nothingHere")}</p>}
      <div className="ai-list">
      {shown.map((s) => {
        const d = decisions[s.id];
        const low = s.confidence < lowBelow;
        const canPick = pickable.includes(s.id);
        const no = blockedWhy(s.id);
        return (
          <article key={s.id} className={`ai ${d ? d.action : ""} ${low ? "flag" : ""}`} id={`b-${s.id}`}>
            <div className="ai-row">
              {canPick && (
                <label className="ai-pick"><input type="checkbox" checked={sel.includes(s.id)} onChange={() => toggle(s.id)} aria-label={`${t("template.pick")}: ${s.title}`} /></label>
              )}
              <div className="ai-main">
                <div className="ai-kind">{s.kicker}</div>
                <div className="ai-line"><strong>{s.title}</strong></div>
                {s.body}
                {low && <p className="lowflag">{lowFlag}</p>}
                <p className="impact small">{s.impact}</p>
              </div>
              <div className="ai-side">
                <ConfidenceChip value={s.confidence} />
                <ConfidenceMeter value={s.confidence} />
                <div className="ai-btns">
                  {d ? (
                    <>
                      <span className={`tag ${d.action === "confirmed" ? "approved" : "rejected"}`}>{t(`template.${d.action}`)}</span>
                      <Button variant="link" disabled={!!no} onClick={() => onUndo(s.id)}>{t("template.undo")}</Button>
                    </>
                  ) : rejecting === s.id ? null : (
                    <>
                      <Button variant="ok" disabled={!!no} onClick={() => onConfirm(s.id)}>{t("template.confirm")}</Button>
                      <Button variant="no" disabled={!!no} data-reject={s.id} onClick={() => { setRejecting(s.id); }}>{t("template.reject")}</Button>
                    </>
                  )}
                  {no && <p className="role-why" data-role-blocked>{no}</p>}
                </div>
              </div>
            </div>
            {rejecting === s.id && !d && (
              <div className="rej">
                <label htmlFor={`rr-${s.id}`}>{t("template.rejectWhy")}</label>
                <select id={`rr-${s.id}`} ref={select} defaultValue="" aria-invalid={invalid || undefined}>
                  <option value="">{t("template.rejectPick")}</option>
                  {rejectReasons.map((r, i) => <option key={i} value={i}>{r}</option>)}
                </select>
                <div className="rej-btns">
                  <Button variant="no" onClick={() => go(s.id)}>{t("template.rejectGo")}</Button>
                  <Button onClick={() => cancel(s.id)}>{t("template.cancel")}</Button>
                </div>
              </div>
            )}
          </article>
        );
      })}
      </div>
      <div className="q-bulk-bar" hidden={sel.length === 0}>
        <Button variant="ghost" onClick={() => setPicked([])}>{t("template.clearSelection")}</Button>
        <Button variant="ok" onClick={() => { sel.forEach((id) => onConfirm(id)); setPicked([]); }}>{t("template.confirmSelected", { count: sel.length })}</Button>
      </div>
    </div>
  );
}
