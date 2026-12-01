import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ConfidenceChip, ConfidenceMeter, confidenceBand } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { StackTable } from "@/module-template/StackTable";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { useDecisionStore, type Persist } from "@/module-template/useDecisions";
import { useRole, useRoleId } from "@/lib/useRole";
import { langOf, localeOf } from "@/i18n";
import type { Text } from "@/lib/contracts";
import type { ProgressData, ProgressDecision, ProgressLog, ProgressSiteId, ProgressState, Section } from "./data";
import { api } from "@/lib/api";
import type { ProgressDto } from "@/lib/contracts";
import { avg, doneOf, parsePct, statusOf, type ProgressStatus } from "./logic";
import "./style.css";

function useText() {
  const { i18n } = useTranslation("progress");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

const STATUS_TONE: Record<ProgressStatus, string> = { ahead: "ok", onPlan: "info", behind: "warn" };

function StatusTag({ status }: { status: ProgressStatus }) {
  const { t } = useTranslation("progress");
  return <span className={`tag ${STATUS_TONE[status]}`} data-status={status}>{t(`status.${status}`)}</span>;
}

/** Planned vs done as two bars: the plan as a thin marker line, done as the filled bar. */
function Bar({ planned, done, status }: { planned: number; done: number; status: ProgressStatus }) {
  const { t } = useTranslation("progress");
  return (
    <div className={`pg-bar ${status}`} role="img" aria-label={t("bar", { done, planned })}>
      <span className="pg-fill" style={{ width: `${done}%` }} />
      <span className="pg-plan" style={{ left: `${planned}%` }} />
    </div>
  );
}

interface EstimateProps { s: Section; site: string; decision?: ProgressDecision; onAccept: (value?: number) => void; onReject: () => void; onUndo: () => void }

/** One AI estimate: the report it read, the estimate with reason and confidence; a person accepts, edits or rejects. */
function Estimate({ s, site, decision, onAccept, onReject, onUndo }: EstimateProps) {
  const { t } = useTranslation("progress");
  const tx = useText();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(s.ai.estimate));
  const n = parsePct(val);
  const d = decision?.action === "confirmed" ? "accepted" : decision?.action === "rejected" ? "rejected" : null;
  const flag = !d && confidenceBand(s.ai.conf) === "low";
  return (
    <article className={`ai ${d ?? ""} ${flag ? "flag" : ""}`} data-testid={`est-${s.id}`}>
      <div className="ai-row pg-split">
        <div className="ai-main">
          <div className="ai-kind">{tx(s.name)} · {site}</div>
          <blockquote className="pg-report" lang="sr">
            <small className="muted">{t("est.report", { date: s.report.date.split("-").reverse().join(".") })}</small>
            <span>{s.report.text}</span>
          </blockquote>
          <p className="ai-line"><b data-testid={`est-${s.id}-figure`}>{t("est.figure", { from: s.done, to: s.ai.estimate })}</b></p>
          <p className="muted small">{t("est.why", { reason: tx(s.ai.reason) })}</p>
          {flag && <p className="pg-flag" role="note">{t("est.lowFlag")}</p>}
          {decision?.value !== undefined && <p className="tag info">{t("est.edited", { value: decision.value })}</p>}
          {editing && !d && (
            <div className="pg-edit">
              <label htmlFor={`pct-${s.id}`} className="small">{t("est.editLabel")}</label>
              <div className="pg-edit-row">
                <input id={`pct-${s.id}`} type="text" inputMode="numeric" autoComplete="off" value={val} onChange={(e) => setVal(e.target.value)} aria-invalid={n === null || undefined} data-testid={`pct-${s.id}`} />
                <span aria-hidden="true">%</span>
              </div>
              {n === null && <p className="pg-err small" role="alert">{t("est.editInvalid")}</p>}
              <div className="ai-btns">
                <Button variant="ok" disabled={n === null} data-testid={`save-${s.id}`} onClick={() => { if (n === null) return; setEditing(false); onAccept(n === s.ai.estimate ? undefined : n); }}>{t("est.save")}</Button>
                <Button onClick={() => { setEditing(false); setVal(String(s.ai.estimate)); }}>{t("common:template.cancel")}</Button>
              </div>
            </div>
          )}
        </div>
        <div className="ai-side">
          <ConfidenceChip value={s.ai.conf} />
          <ConfidenceMeter value={s.ai.conf} />
          {!editing || d ? (
            <DecisionButtons
              decision={d}
              labels={{ accept: t("est.accept"), reject: t("est.reject"), undo: t("common:template.undo"), accepted: t("est.accepted"), rejected: t("est.rejected") }}
              onAccept={() => onAccept()}
              onReject={onReject}
              onUndo={onUndo}
              acceptAttrs={{ "data-testid": `accept-${s.id}` }}
              other={!d ? <Button data-testid={`edit-${s.id}`} onClick={() => { setVal(String(s.ai.estimate)); setEditing(true); }}>{t("est.edit")}</Button> : undefined}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Progress({ dto }: { dto: ProgressDto }) {
  const { t, i18n } = useTranslation("progress");
  const tx = useText();
  const { who } = useRole();
  const by = useRoleId();
  const data: ProgressData = dto.data;
  const locale = localeOf(i18n.language);
  const persist = { saved: dto.state, save: api.progress.save } as unknown as Persist<ProgressState>;
  const { decisions, log, decide, undo } = useDecisionStore<ProgressDecision, ProgressLog>(persist);
  const [site, setSite] = useState<ProgressSiteId | "all">("all");

  const siteOf = (id: ProgressSiteId) => data.sites.find((x) => x.id === id)!;
  const siteLabel = (id: ProgressSiteId) => `${id} ${tx(siteOf(id).city)}`;
  const shown = data.sections.filter((s) => site === "all" || s.site === site);
  const rows = shown.map((s) => {
    const done = doneOf(s, decisions[s.id]);
    return { s, done, status: statusOf(done, s.planned, data.behindBy) };
  });
  const open = shown.filter((s) => !decisions[s.id]).length;
  const behind = rows.filter((r) => r.status === "behind").length;
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

  // ---- decisions: every one logged with who and when, before -> after ----
  const accept = (s: Section, value?: number) => {
    const at = new Date();
    const after = value ?? s.ai.estimate;
    decide(s.id, { action: "confirmed", at, ...(value !== undefined ? { value } : {}) }, () => ({ at, id: s.id, action: "confirmed", ...(by ? { by } : {}), meta: { site: s.site, before: s.done, after, edited: value !== undefined } }));
  };
  const reject = (s: Section) => {
    const at = new Date();
    decide(s.id, { action: "rejected", at }, () => ({ at, id: s.id, action: "rejected", ...(by ? { by } : {}), meta: { site: s.site, before: s.done, after: s.done } }));
  };
  const undoIt = (s: Section) => undo(s.id, (prev) => {
    const at = new Date();
    return { at, id: s.id, action: "undone", ...(by ? { by } : {}), meta: { site: s.site, before: prev ? doneOf(s, prev) : s.done, after: s.done } };
  });

  const picker = (
    <div className="pg-sites" role="group" aria-label={t("site.label")}>
      <Button variant={site === "all" ? "primary" : "default"} aria-pressed={site === "all"} data-testid="site-all" onClick={() => setSite("all")}>{t("site.all")}</Button>
      {data.sites.map((x) => (
        <Button key={x.id} variant={site === x.id ? "primary" : "default"} aria-pressed={site === x.id} data-testid={`site-${x.id}`} onClick={() => setSite(x.id)}>{siteLabel(x.id)}</Button>
      ))}
    </div>
  );
  const head = (
    <>
      <div className="card pg-head">
        <p className="pg-date">{t("asOf", { date: data.date.split("-").reverse().join(".") })}</p>
        {picker}
        {site !== "all" && <p className="muted small">{t("site.foreman", { name: tx(siteOf(site).foreman) })}</p>}
      </div>
      <KpiTiles
        items={[
          { label: t("kpi.done"), value: <span data-testid="kpi-done">{avg(rows.map((r) => r.done))}</span>, unit: "%", delta: { value: `${avg(rows.map((r) => r.s.planned))}%`, vs: t("kpi.planned") } },
          { label: t("kpi.behind"), value: <span data-testid="kpi-behind">{behind}</span>, unit: `/ ${rows.length}`, tone: behind ? "warn" : "good" },
          { label: t("kpi.open"), value: <span data-testid="kpi-open">{open}</span>, tone: open ? "ai" : "good" },
        ]}
      />
    </>
  );

  const audit: AuditRow[] = log.map((e, i) => {
    const s = data.sections.find((x) => x.id === e.id);
    const label = e.action === "undone" ? t("log.undone") : e.action === "rejected" ? t("log.rejected") : e.meta.edited ? t("log.edited") : t("log.accepted");
    return {
      key: `${e.at.getTime()}-${i}`,
      time: time(e.at),
      action: e.action,
      actionLabel: label,
      title: s ? tx(s.name) : e.id,
      subject: siteLabel(e.meta.site),
      by: who(e.by),
      change: e.meta.before === e.meta.after ? `${e.meta.after}%` : `${e.meta.before}% → ${e.meta.after}%`,
    };
  });

  const csv = () => [
    [t("table.site"), t("table.section"), t("table.planned"), t("table.done"), t("table.gap"), t("table.status")],
    ...data.sections.map((s) => {
      const done = doneOf(s, decisions[s.id]);
      return [siteLabel(s.site), tx(s.name), s.planned, done, done - s.planned, t(`status.${statusOf(done, s.planned, data.behindBy)}`)];
    }),
  ];

  const steps = [
    {
      label: t("steps.estimates"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
          {head}
          <div className="card">
            <h3>{t("est.title")}</h3>
            <p className="muted small">{t("est.lead")}</p>
            <div className="ai-list">
              {shown.map((s) => (
                <Estimate key={s.id} s={s} site={siteLabel(s.site)} decision={decisions[s.id]} onAccept={(v) => accept(s, v)} onReject={() => reject(s)} onUndo={() => undoIt(s)} />
              ))}
            </div>
          </div>
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.progress"),
      render: () => (
        <>
          {head}
          <div className="card">
            <h3>{t("table.title")}</h3>
            <p className="muted small">{t("table.lead", { n: data.behindBy })}</p>
            <StackTable
              className="pg-table"
              columns={[
                { label: t("table.section"), role: "party" },
                { label: t("table.progress"), role: "amount" },
                { label: t("table.status"), role: "status" },
                { label: t("table.gap") },
                { label: t("table.source") },
              ]}
              rows={rows.map(({ s, done, status }) => {
                const d = decisions[s.id];
                return {
                  key: s.id,
                  cells: [
                    <span className="pg-name" data-testid={`row-${s.id}`}><b>{tx(s.name)}</b><small className="muted">{siteLabel(s.site)}</small></span>,
                    <span className="pg-cell"><span className="pg-nums" data-testid={`done-${s.id}`}>{t("table.figures", { done, planned: s.planned })}</span><Bar planned={s.planned} done={done} status={status} /></span>,
                    <StatusTag status={status} />,
                    <span className="mono">{done - s.planned > 0 ? "+" : ""}{done - s.planned}</span>,
                    <span className="small">{d?.action === "confirmed" ? t("table.fromAi") : d?.action === "rejected" ? t("table.kept") : t("table.waiting")}</span>,
                  ],
                };
              })}
            />
          </div>
          <AuditLog rows={audit} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions extra={<CsvExportButton label={t("csv")} filename={`progress-${data.date}.csv`} rows={csv} />} />
        </>
      ),
    },
  ];
  return <ModulePage slug="progress" lead={t("lead")} steps={steps} />;
}

export default function ProgressScreen() {
  return moduleRoutes("progress", <ApiScreen load={api.progress.get}>{(dto) => <Progress dto={dto} />}</ApiScreen>);
}
