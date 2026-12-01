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
import { EmptyState } from "@/module-template/EmptyState";
import { StackTable, initialsOf } from "@/module-template/StackTable";
import { CalendarCheck } from "lucide-react";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { RoleNote, useGate } from "@/module-template/RoleNote";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, PapersDto, Text } from "@/lib/contracts";
import type { PaperAction, PaperKey, PaperValue, PapersData, PaperWarning, WorkerPapers } from "./data";
import { applyByRows, cellStatus, countStatuses, formatUntil, needsApplying, scanItems, withCorrections, worstStatus, APPLY_PAPERS, type ApplyByRow, type PaperStatus, type ScanItem } from "./logic";
import { completedInductions, weekConfirmations } from "@/screens/safety/logic";
import "./style.css";

/** Safety briefings confirmed this week on /safety, per worker (feeds the safety-training column). */
type Briefed = ReturnType<typeof weekConfirmations>;
/** First-week inductions completed on /safety, per worker (also feeds the safety-training column). */
type Inducted = ReturnType<typeof completedInductions>;

type Meta = { kind: "scan"; corrected?: string } | { kind: "warning"; choice: PaperAction };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];

const GLYPH: Record<PaperStatus, string> = { ok: "✓", soon: "◆", expired: "✕" };
const TAG: Record<PaperStatus, string> = { ok: "ok", soon: "warn", expired: "bad" };

function useText() {
  const { i18n } = useTranslation("papers");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

/** A person from the home list, or a newcomer named in the papers seed. */
const personName = (home: Home, id: string, tx: (x: Text) => string, workers?: WorkerPapers[]) => {
  const p = home.people.find((x) => x.id === id);
  const n = workers?.find((x) => x.worker === id)?.name;
  return p ? tx(p.name) : n ? tx(n) : id;
};
const siteLabel = (home: Home, id: string, tx: (x: Text) => string) => {
  const s = home.sites.find((x) => x.id === id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
};
const isoToDots = (iso: string) => iso.split("-").reverse().join(".");

/** The value written in a cell: the expiry, "yes", "in progress", "missing" or "expired on". */
function useCellText() {
  const { t } = useTranslation("papers");
  return (v: PaperValue) =>
    v.kind === "valid" ? formatUntil(v.until)
    : v.kind === "done" ? t("value.done")
    : v.kind === "pending" ? t("value.pending")
    : v.kind === "missing" ? t("value.missing")
    : t("value.expired", { date: isoToDots(v.on) });
}

interface CellProps { v: PaperValue; status: PaperStatus; corrected: boolean; handled?: string; briefed?: string; inducted?: string; applyBy?: ApplyByRow }

/** One cell: an ok paper stays quiet; yellow and red get a tag with a glyph, never colour alone. */
function Cell({ v, status, corrected, handled, briefed, inducted, applyBy }: CellProps) {
  const { t } = useTranslation("papers");
  const text = useCellText()(v);
  return (
    <span className="pp-cell">
      {status === "ok"
        ? <span className="pp-ok"><i aria-hidden="true">{GLYPH.ok} </i>{text}</span>
        : <span className={`tag ${TAG[status]}`} title={t(`status.${status}`)}><i aria-hidden="true">{GLYPH[status]} </i>{text}<span className="sr-only"> · {t(`status.${status}`)}</span></span>}
      {v.kind === "valid" && v.conf !== undefined && !corrected && <small className="pp-ai">{t("matrix.aiRead", { conf: v.conf })}</small>}
      {corrected && <small className="pp-ai">{t("matrix.corrected")}</small>}
      {handled && <small className="pp-handled">→ {handled}</small>}
      {briefed && <small className="pp-handled" data-testid="briefed">✓ {t("matrix.briefed", { date: briefed })}</small>}
      {inducted && <small className="pp-handled" data-testid="inducted">✓ {t("matrix.inducted", { date: inducted })}</small>}
      {applyBy && <small className={applyBy.late ? "pp-late" : "pp-applyby"}>{t(applyBy.late ? "apply.cellLate" : "apply.cell", { date: isoToDots(applyBy.applyBy) })}</small>}
    </span>
  );
}

interface MatrixProps { data: PapersData; workers: WorkerPapers[]; home: Home; corrections: Record<string, string>; handled: Record<string, string>; briefed: Briefed; inducted: Inducted; applyBy: ApplyByRow[] }

function Matrix({ data, workers, home, corrections, handled, briefed, inducted, applyBy }: MatrixProps) {
  const { t } = useTranslation("papers");
  const tx = useText();
  const keys = data.papers.map((p) => p.key);
  const cell = (w: WorkerPapers, k: PaperKey) => {
    const v = w.papers[k];
    const ab = APPLY_PAPERS.includes(k) && needsApplying(v) ? applyBy.find((r) => r.worker === w.worker) : undefined;
    // Newcomers have not been on a site yet, so they have no briefing or induction on /safety.
    const b = (briefed as Partial<Record<string, { at: string }>>)[w.worker];
    const ind = (inducted as Partial<Record<string, { at: string }>>)[w.worker];
    return <Cell applyBy={ab} v={v} status={cellStatus(v, data.today, data.warnDays)} corrected={!!corrections[`S-${w.worker}-${k}`]} handled={handled[`${w.worker}:${k}`]} briefed={k === "safety" && b ? isoToDots(b.at.slice(0, 10)) : undefined} inducted={k === "safety" && ind ? isoToDots(ind.at.slice(0, 10)) : undefined} />;
  };
  const statusOf = (w: WorkerPapers) => worstStatus(keys.map((k) => cellStatus(w.papers[k], data.today, data.warnDays)));
  return (
    <div className="card pp-matrix">
      <h3>{t("matrix.title")}</h3>
      <p className="muted small">{t("matrix.lead", { date: isoToDots(data.today), days: data.warnDays })}</p>
      <ul className="pp-legend" aria-label={t("matrix.legend")}>
        {(["ok", "soon", "expired"] as PaperStatus[]).map((s) => (
          <li key={s}><span className={s === "ok" ? "pp-ok" : `tag ${TAG[s]}`}><i aria-hidden="true">{GLYPH[s]} </i>{t(`status.${s}`)}</span></li>
        ))}
      </ul>

      {/* Desktop and tablet: the worker × papers table. */}
      <table className="pp-table" data-testid="matrix">
        <thead>
          <tr><th scope="col">{t("matrix.worker")}</th>{data.papers.map((p) => <th key={p.key} scope="col">{tx(p.label)}</th>)}</tr>
        </thead>
        <tbody>
          {workers.map((w) => (
            <tr key={w.worker} data-status={statusOf(w)}>
              <th scope="row"><span className="pp-name">{personName(home, w.worker, tx, workers)}</span><small className="muted">{siteLabel(home, w.site, tx)}</small>{w.travel && <small className="muted">{t("apply.travels", { date: isoToDots(w.travel) })}</small>}</th>
              {keys.map((k) => <td key={k}>{cell(w, k)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Phones: one card per worker. */}
      <ul className="pp-cards" data-testid="matrix-cards">
        {workers.map((w) => {
          const s = statusOf(w);
          return (
            <li key={w.worker} className={`pp-card pp-${s}`} data-testid={`card-${w.worker}`}>
              <div className="pp-card-head">
                <div><strong>{personName(home, w.worker, tx, workers)}</strong><small className="muted">{siteLabel(home, w.site, tx)}</small>{w.travel && <small className="muted">{t("apply.travels", { date: isoToDots(w.travel) })}</small>}</div>
                <span className={s === "ok" ? "tag ok" : `tag ${TAG[s]}`}><i aria-hidden="true">{GLYPH[s]} </i>{t(`status.${s}`)}</span>
              </div>
              <dl>
                {data.papers.map((p) => (
                  <div key={p.key} className="pp-row"><dt>{tx(p.label)}</dt><dd>{cell(w, p.key)}</dd></div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      <p className="muted small pp-note">{t("matrix.note")}</p>
    </div>
  );
}

/** The apply-by rule per worker: a fixed rule from the planned travel date, not an AI guess. Past rows are red with the reason. */
function ApplyBy({ data, workers, home, rows }: { data: PapersData; workers: WorkerPapers[]; home: Home; rows: ApplyByRow[] }) {
  const { t } = useTranslation("papers");
  const tx = useText();
  const label = (k: PaperKey) => tx(data.papers.find((p) => p.key === k)!.label);
  return (
    <div className="card" data-testid="apply-by">
      <h3>{t("apply.title")}</h3>
      <p className="muted small">{t("apply.lead", { lead: data.leadWeeks, buffer: data.bufferWeeks })}</p>
      <p className="pp-demo small" role="note">{t("apply.demo", { lead: data.leadWeeks })}</p>
      {rows.length === 0 ? <EmptyState compact icon={CalendarCheck} title={t("apply.none")} /> : (
        <StackTable
          className="pp-apply"
          columns={[
            { label: t("matrix.worker"), role: "party" },
            { label: t("apply.byCol"), role: "status" },
            { label: t("apply.travel"), role: "date" },
            { label: t("apply.papers"), role: "note" },
          ]}
          rows={rows.map((r) => {
            const name = personName(home, r.worker, tx, workers);
            return {
              key: r.worker,
              lead: { initials: initialsOf(name) },
              className: r.late ? "pp-apply-late" : undefined,
              attrs: { "data-testid": `apply-${r.worker}`, "data-late": String(r.late) },
              cells: [
                <><span className="pp-name">{name}</span><small className="muted pp-sub">{siteLabel(home, r.site, tx)}</small></>,
                <span className={`tag ${r.late ? "bad" : "warn"}`}><i aria-hidden="true">{r.late ? GLYPH.expired : GLYPH.soon} </i>{t("apply.by", { date: isoToDots(r.applyBy) })}</span>,
                t("apply.travels", { date: isoToDots(r.travel) }),
                <div className="pp-apply-note">
                  <span className="pp-apply-papers"><span className="pp-apply-label">{t("apply.papers")}: </span>{r.papers.map(label).join(", ")}</span>
                  <span className={r.late ? "pp-apply-why" : "muted small pp-apply-left"}>
                    {r.late
                      ? t("apply.late", { travel: isoToDots(r.travel), date: isoToDots(r.applyBy), days: -r.daysLeft, lead: data.leadWeeks, buffer: data.bufferWeeks })
                      : t("apply.left", { days: r.daysLeft })}
                  </span>
                </div>,
              ],
            };
          })}
        />
      )}
    </div>
  );
}

const status = (d: Decisions, id: string) => (d[id]?.action === "confirmed" ? "accepted" : d[id]?.action === "rejected" ? "rejected" : null);

function ScanRow({ s, home, paperLabel, decisions, corrected, decide }: { s: ScanItem; home: Home; paperLabel: string; decisions: Decisions; corrected?: string; decide: Decide }) {
  const { t } = useTranslation("papers");
  const tx = useText();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(s.until.length === 10 ? s.until : "");
  const d = status(decisions, s.id);
  const low = confidenceBand(s.conf) !== "high";
  return (
    <article className={`ai ${d ?? ""} ${low && !d ? "flag" : ""}`} data-testid={`scan-${s.id}`}>
      <div className="ai-row pp-split">
        <div className="ai-main">
          <div className="ai-kind">{paperLabel}</div>
          <div className="ai-line"><strong>{personName(home, s.worker, tx)}</strong> · {t("scan.read", { date: formatUntil(s.until) })}</div>
          <p>{low ? t("scan.whyLow", { conf: s.conf }) : t("scan.whyHigh", { conf: s.conf })}</p>
          {editing && !d && (
            <form className="pp-fix" onSubmit={(e) => { e.preventDefault(); if (value) { decide(s.id, "rejected", { kind: "scan", corrected: value }); setEditing(false); } }}>
              <label>{t("scan.newDate")}<input type="date" required value={value} onChange={(e) => setValue(e.target.value)} data-testid={`date-${s.id}`} /></label>
              <div className="pp-fix-btns">
                <Button type="submit" variant="primary">{t("scan.save")}</Button>
                <Button onClick={() => setEditing(false)}>{t("scan.cancel")}</Button>
              </div>
            </form>
          )}
        </div>
        <div className="ai-side">
          <ConfidenceChip value={s.conf} />
          <ConfidenceMeter value={s.conf} />
          {!editing || d ? (
            <DecisionButtons
              decision={d}
              labels={{ accept: t("scan.accept"), reject: t("scan.correct"), undo: t("common:template.undo"), accepted: t("scan.accepted"), rejected: t("scan.corrected", { date: corrected ? isoToDots(corrected) : "" }) }}
              onAccept={() => decide(s.id, "confirmed", { kind: "scan" })}
              onReject={() => setEditing(true)}
              onUndo={() => decide(s.id, "undone", { kind: "scan" })}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Scans({ data, home, items, decisions, corrections, decide }: { data: PapersData; home: Home; items: ScanItem[]; decisions: Decisions; corrections: Record<string, string>; decide: Decide }) {
  const { t } = useTranslation("papers");
  const tx = useText();
  const label = (k: PaperKey) => tx(data.papers.find((p) => p.key === k)!.label);
  return (
    <div className="card">
      <h3>{t("scan.title")}</h3>
      <p className="muted small">{t("scan.lead")}</p>
      <div className="ai-list" data-testid="scans">
        {items.map((s) => <ScanRow key={s.id} s={s} home={home} paperLabel={label(s.paper)} decisions={decisions} corrected={corrections[s.id]} decide={decide} />)}
      </div>
    </div>
  );
}

function Warnings({ data, home, decisions, decide }: { data: PapersData; home: Home; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("papers");
  const tx = useText();
  const gate = useGate("who-travels");
  return (
    <div className="card">
      <h3>{t("warn.title")}</h3>
      <p className="muted small">{t("warn.lead")}</p>
      <RoleNote action="who-travels" />
      <div className="ai-list" data-testid="warnings">
        {data.warnings.map((w: PaperWarning) => {
          const dec = decisions[w.id];
          const choice = dec?.reason !== undefined ? w.actions[dec.reason] : undefined;
          return (
            <article key={w.id} className={`ai ${dec ? "accepted" : "flag"}`} data-testid={`warning-${w.id}`}>
              <div className="ai-row pp-split">
                <div className="ai-main">
                  <div className="ai-kind">{t("warn.rule")} · {siteLabel(home, data.workers.find((x) => x.worker === w.worker)?.site ?? "", tx)}</div>
                  <div className="ai-line"><strong>{tx(w.title)}</strong></div>
                  <p>{t("warn.why", { reason: tx(w.reason) })}</p>
                </div>
                <div className="ai-side">
                  {w.conf !== null ? (<><ConfidenceChip value={w.conf} /><ConfidenceMeter value={w.conf} label={t("warn.dateConf")} /></>) : <small>{t("warn.noScan")}</small>}
                  <div className="ai-btns">
                    {choice ? (
                      <>
                        <span className="tag approved">{t(`done.${choice}`)}</span>
                        <Button variant="link" disabled={!gate.ok} onClick={() => decide(w.id, "undone", { kind: "warning", choice })}>{t("common:template.undo")}</Button>
                      </>
                    ) : (
                      w.actions.map((a, i) => (
                        <Button key={a} variant={i === 0 ? "ok" : "default"} disabled={!gate.ok} onClick={() => decide(w.id, "confirmed", { kind: "warning", choice: a }, i)}>
                          <span>{t(`action.${a}`)}{i === 0 && <small className="pp-suggested"> · {t("warn.suggested")}</small>}</span>
                        </Button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Papers({ dto, home, briefed, inducted }: { dto: PapersDto; home: Home; briefed: Briefed; inducted: Inducted }) {
  const { t, i18n } = useTranslation("papers");
  const tx = useText();
  const data = dto.data;
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.papers.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const { who: byRole } = useRole();

  const scans = scanItems(data.workers);
  // The current correction of a scan is its newest "rejected" entry while the decision stands.
  const corrections: Record<string, string> = {};
  for (const s of scans) {
    if (decisions[s.id]?.action !== "rejected") continue;
    const e = log.find((x) => x.id === s.id && x.action === "rejected");
    if (e?.meta.kind === "scan" && e.meta.corrected) corrections[s.id] = e.meta.corrected;
  }
  const workers = withCorrections(data.workers, corrections);
  const handled: Record<string, string> = {};
  for (const w of data.warnings) {
    const r = decisions[w.id]?.reason;
    if (r !== undefined && w.actions[r]) handled[`${w.worker}:${w.paper}`] = t(`done.${w.actions[r]}`);
  }

  const counts = countStatuses(workers, data.today, data.warnDays);
  const applyBy = applyByRows(workers, data.today, data.leadWeeks, data.bufferWeeks);
  const late = applyBy.filter((r) => r.late).length;
  const openWarnings = data.warnings.filter((w) => !decisions[w.id]).length;
  const openScans = scans.filter((s) => !decisions[s.id]).length;
  const open = openWarnings + openScans;
  const kpis = (
    <KpiTiles
      items={[
        { label: t("kpi.workers"), value: workers.filter((w) => !w.travel).length },
        { label: t("kpi.soon", { days: data.warnDays }), value: counts.soon, tone: counts.soon ? "warn" : "good" },
        { label: t("kpi.expired"), value: counts.expired, tone: counts.expired ? "warn" : "good" },
        { label: t("kpi.late"), value: late, tone: late ? "warn" : "good" },
        { label: t("kpi.open"), value: open, tone: open ? "ai" : "good", delta: { value: t("kpi.openSplit", { w: openWarnings, s: openScans }), vs: "" } },
      ]}
    />
  );

  const locale = localeOf(i18n.language);
  const paperLabel = (k: PaperKey) => tx(data.papers.find((p) => p.key === k)!.label);
  const rows: AuditRow[] = log.map((e: LogEntry<Meta>, i) => {
    const scan = scans.find((s) => s.id === e.id);
    const warning = data.warnings.find((w) => w.id === e.id);
    const who = scan?.worker ?? warning?.worker;
    const paper = scan?.paper ?? warning?.paper;
    const label =
      e.action === "undone" ? t("log.undone")
      : e.meta.kind === "warning" ? t(`done.${e.meta.choice}`)
      : e.action === "confirmed" ? t("log.scanOk")
      : t("log.scanFix");
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      tone: e.action === "undone" ? "" : e.meta.kind === "warning" ? "warn" : undefined,
      title: who ? personName(home, who, tx, workers) : e.id,
      subject: paper ? paperLabel(paper) : undefined,
      change: e.meta.kind === "scan" && e.meta.corrected && scan ? `${formatUntil(scan.until)} → ${isoToDots(e.meta.corrected)}` : undefined,
      by: byRole(e.by) ?? t("log.office"),
    };
  });

  const steps = [
    {
      label: t("steps.matrix"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
          <p className="pp-banner" role="note">{t("banner")}</p>
          {kpis}
          <Matrix data={data} workers={workers} home={home} corrections={corrections} handled={handled} briefed={briefed} inducted={inducted} applyBy={applyBy} />
          <ApplyBy data={data} workers={workers} home={home} rows={applyBy} />
          <StepActions />
        </>
      ),
    },
    { label: t("steps.scan"), render: () => (<>{kpis}<Scans data={data} home={home} items={scans} decisions={decisions} corrections={corrections} decide={decide} /><StepActions /></>) },
    {
      label: t("steps.warnings"),
      render: () => (
        <>
          {kpis}
          <Warnings data={data} home={home} decisions={decisions} decide={decide} />
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
  ];
  return <ModulePage slug="papers" lead={t("lead")} steps={steps} />;
}

export default function PapersScreen() {
  return moduleRoutes(
    "papers",
    <ApiScreen load={api.papers.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <ApiScreen load={api.safety.get}>{(safety) => <Papers dto={dto} home={home.data} briefed={weekConfirmations(safety)} inducted={completedInductions(safety)} />}</ApiScreen>}</ApiScreen>}</ApiScreen>,
  );
}
