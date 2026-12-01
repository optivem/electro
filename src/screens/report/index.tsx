import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { PrintDocButton } from "@/module-template/ConnectsTo";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ConfidenceChip, ConfidenceMeter, confidenceBand } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { StickyAction } from "@/module-template/StickyAction";
import { PhotoThumb } from "@/components/ui/photo-lightbox";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, ReportDto, Text } from "@/lib/contracts";
import type { DailyReport } from "./data";
import { formatDate, formatSeconds, needsObstructionNotice, tasksFor } from "./logic";
import "./style.css";

type Meta = { report: string; kind: "report" | "task" };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta) => void;
type Home = HomeDto["data"];

const status = (d: Decisions, id: string) => (d[id]?.action === "confirmed" ? "accepted" : d[id]?.action === "rejected" ? "rejected" : null);

function useText() {
  const { i18n } = useTranslation("report");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

function siteLabel(home: Home, r: DailyReport, tx: (x: Text) => string) {
  const site = home.sites.find((s) => s.id === r.site);
  return `${r.site} ${site ? tx(site.city) : ""}`.trim();
}

/** Switches between the day's reports (one per site); every step shows the chosen one. */
function Picker({ reports, home, current, onPick }: { reports: DailyReport[]; home: Home; current: string; onPick: (id: string) => void }) {
  const { t } = useTranslation("report");
  const tx = useText();
  return (
    <div className="tabs rp-picker" role="group" aria-label={t("picker")}>
      {reports.map((r) => (
        <button key={r.id} type="button" className={r.id === current ? "on" : undefined} aria-pressed={r.id === current} data-testid={`pick-${r.site}`} onClick={() => onPick(r.id)}>
          {siteLabel(home, r, tx)} · {formatDate(r.date)}
        </button>
      ))}
    </div>
  );
}

type Rec = "idle" | "recording" | "done";
const REC_MS = 2500;

/** One large mic button; plays a simulated recording (no microphone, no audio) and then shows the voice message. */
function Mic({ phase, setPhase }: { phase: Rec; setPhase: (p: Rec) => void }) {
  const { t } = useTranslation("report");
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (phase !== "recording") return;
    setMs(0);
    const t0 = Date.now();
    const tick = setInterval(() => setMs(Math.min(REC_MS, Date.now() - t0)), 100);
    const end = setTimeout(() => setPhase("done"), REC_MS);
    return () => { clearInterval(tick); clearTimeout(end); };
  }, [phase, setPhase]);
  const time = `0:0${Math.floor(ms / 1000)}`;
  if (phase === "done") {
    return (
      <div className="rp-mic-links">
        <button type="button" data-testid="mic-again" onClick={() => setPhase("recording")}>{t("phone.again")}</button>
      </div>
    );
  }
  return (
    <div className="rp-mic">
      <StickyAction>
        {phase === "idle" ? (
          <button type="button" className="rp-mic-btn" data-testid="mic" onClick={() => setPhase("recording")}>
            <span aria-hidden="true">🎙</span>{t("phone.record")}
          </button>
        ) : (
          <button type="button" className="rp-mic-btn rec" data-testid="mic-stop" onClick={() => setPhase("done")}>
            <span className="rp-levels" role="img" aria-label={t("phone.level")}><i /><i /><i /><i /><i /><i /><i /></span>
            {t("phone.skip")}
          </button>
        )}
      </StickyAction>
      <p className="muted small" role="status">{phase === "idle" ? t("phone.idle") : t("phone.recording", { time })}</p>
    </div>
  );
}

function Phone({ r, home, decisions, decide }: { r: DailyReport; home: Home; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("report");
  const tx = useText();
  const foreman = home.people.find((p) => p.id === r.foreman);
  const meta: Meta = { report: r.id, kind: "report" };
  const [phases, setPhases] = useState<Record<string, Rec>>({});
  const phase = phases[r.id] ?? "idle";
  const setPhase = (p: Rec) => setPhases((o) => ({ ...o, [r.id]: p }));
  return (
    <div className="rp-phone-wrap">
      <div className="rp-lbl">{t("phone.label")}</div>
      <div className="rp-phone" data-testid="phone" data-sticky-scope>
        <div className="rp-bar">{siteLabel(home, r, tx)} · {formatDate(r.date)}</div>
        <Mic phase={phase} setPhase={setPhase} />
        {phase === "done" && (
          <>
            <div className="rp-voice" data-testid="voice">
              <div className="rp-meta"><span aria-hidden="true">🎙 </span>{t("phone.voice", { len: formatSeconds(r.voice.seconds), who: foreman ? tx(foreman.name) : "" })}</div>
              <p lang="sr">{r.voice.transcript}</p>
            </div>
            <p className="muted small" data-testid="drafted">{t("phone.drafted")}</p>
          </>
        )}
        <ul className="rp-photos" aria-label={t("phone.photos")}>
          {r.photos.map((p, i) => (
            <li key={i} className="rp-photo">
              <PhotoThumb caption={tx(p.caption)} url={p.url} label={t("phone.enlarge", { caption: tx(p.caption) })} closeLabel={t("phone.closePhoto")} testid={`photo-${i}`} />
            </li>
          ))}
        </ul>
        <StickyAction>
        <DecisionButtons
          decision={status(decisions, r.id)}
          labels={{ accept: t("phone.confirm"), reject: t("phone.correct"), undo: t("common:template.undo"), accepted: t("phone.confirmed"), rejected: t("phone.corrected") }}
          onAccept={() => decide(r.id, "confirmed", meta)}
          onReject={() => decide(r.id, "rejected", meta)}
          onUndo={() => decide(r.id, "undone", meta)}
          action="send-report"
        />
        </StickyAction>
        <p className="muted small rp-hint">{t("phone.hint")}</p>
      </div>
    </div>
  );
}

function Fields({ r }: { r: DailyReport }) {
  const { t } = useTranslation("report");
  const tx = useText();
  return (
    <div className="card">
      <h3>{t("extract.title")}</h3>
      <p className="muted small">{t("extract.lead")}</p>
      <dl className="rp-fields" data-testid="fields">
        {r.fields.map((f) => (
          <div key={f.key} className={`rp-field ${confidenceBand(f.conf) !== "high" ? "check" : ""}`}>
            <dt>{t(`fields.${f.key}`)}</dt>
            <dd>
              <span className="rp-value">{tx(f.value)}</span>
              <span className="rp-conf">
                <ConfidenceChip value={f.conf} />
                <small className="muted">{f.conf}%{confidenceBand(f.conf) !== "high" && <> · {t("extract.check")}</>}</small>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Diary({ r, decisions }: { r: DailyReport; decisions: Decisions }) {
  const { t } = useTranslation("report");
  const s = status(decisions, r.id);
  return (
    <div className="card">
      <h3>{t("diary.title")}</h3>
      <p className="muted small">{t("diary.lead")}</p>
      <p className={`tag ${s === "accepted" ? "approved" : s === "rejected" ? "rejected" : "warn"}`} data-testid="diary-status">
        {t(s === "accepted" ? "diary.sent" : s === "rejected" ? "diary.corrected" : "diary.pending")}
      </p>
      <p className="doc-print"><PrintDocButton targetId={`diary-${r.id}`} /></p>
      <pre className="rp-doc" lang="de" id={`diary-${r.id}`}>{r.diaryDe}</pre>
    </div>
  );
}

function Tasks({ r, decisions, decide }: { r: DailyReport; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("report");
  const tx = useText();
  const tasks = tasksFor(r);
  return (
    <div className="card">
      <h3>{t("tasks.title")}</h3>
      <p className="muted small">{t("tasks.lead")}</p>
      {!needsObstructionNotice(r) && <p className="muted small">{t("tasks.noBlocker")}</p>}
      <div className="ai-list" data-testid="tasks">
        {tasks.map((task) => {
          const d = status(decisions, task.id);
          const meta: Meta = { report: r.id, kind: "task" };
          return (
            <article key={task.id} className={`ai ${d ?? ""}`} data-kind={task.kind} data-testid={`task-${task.id}`}>
              <div className="ai-row rp-task">
                <div className="ai-main">
                  <div className="ai-kind">{t(`tasks.to.${task.to}`)}</div>
                  <div className="ai-line"><strong>{tx(task.text)}</strong></div>
                  <p>{t("tasks.why", { reason: tx(task.reason) })}</p>
                </div>
                <div className="ai-side">
                  <ConfidenceChip value={r.tasksConf} />
                  <ConfidenceMeter value={r.tasksConf} />
                  <DecisionButtons
                    decision={d}
                    labels={{ accept: t("tasks.accept"), reject: t("tasks.reject"), undo: t("common:template.undo"), accepted: t("tasks.accepted"), rejected: t("tasks.rejected") }}
                    onAccept={() => decide(task.id, "confirmed", meta)}
                    onReject={() => decide(task.id, "rejected", meta)}
                    onUndo={() => decide(task.id, "undone", meta)}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Report({ dto, home }: { dto: ReportDto; home: Home }) {
  const { t, i18n } = useTranslation("report");
  const tx = useText();
  const { reports } = dto.data;
  const [current, setCurrent] = useState(reports[0].id);
  const r = reports.find((x) => x.id === current) ?? reports[0];
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.report.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const { who } = useRole();

  const locale = localeOf(i18n.language);
  const rows: AuditRow[] = log.map((e: LogEntry<Meta>, i) => {
    const rep = reports.find((x) => x.id === e.meta?.report);
    const task = rep?.tasks.find((x) => x.id === e.id);
    const foreman = rep && home.people.find((p) => p.id === rep.foreman);
    const where = rep ? `${siteLabel(home, rep, tx)} · ${formatDate(rep.date)}` : e.id;
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: e.action === "undone" ? t("log.undone") : t(`log.${e.meta?.kind === "task" ? "task" : "report"}.${e.action}`),
      title: where,
      subject: task ? tx(task.text) : undefined,
      by: who(e.by) ?? (e.meta?.kind === "task" ? t("log.office") : foreman ? tx(foreman.name) : undefined),
    };
  });

  const picker = <Picker reports={reports} home={home} current={r.id} onPick={setCurrent} />;
  const steps = [
    { label: t("steps.voice"), render: () => (<>{picker}<ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Phone r={r} home={home} decisions={decisions} decide={decide} /><StepActions /></>) },
    { label: t("steps.extract"), render: () => (<>{picker}<Fields r={r} /><StepActions /></>) },
    { label: t("steps.diary"), render: () => (<>{picker}<Diary r={r} decisions={decisions} /><StepActions /></>) },
    {
      label: t("steps.tasks"),
      render: () => (
        <>
          {picker}
          <Tasks r={r} decisions={decisions} decide={decide} />
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
  ];
  return <ModulePage slug="report" lead={t("lead")} steps={steps} />;
}

export default function ReportScreen() {
  return moduleRoutes(
    "report",
    <ApiScreen load={api.report.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Report dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
