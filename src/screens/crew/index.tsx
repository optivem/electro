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
import { UserX } from "lucide-react";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { langOf, localeOf } from "@/i18n";
import type { CrewDto, HomeDto, Text } from "@/lib/contracts";
import { formatUntil } from "@/screens/papers/logic";
import type { CrewConflict, CrewData, Posting, SkillSuggestion, StepKey, TaskKey, Week, WeekKey } from "./data";
import { applyByFor, dayMonth, doubleBooked, hasForeman, inWeek, mayAlone, pairsFor, papersAtRisk, paperRisk, unpairedHelpers, workersPosted, type ApplyBy, type PaperRisk } from "./logic";
import "./style.css";

type Who = "office" | "lead";
/**
 * What the audit log keeps. A conflict: who decided (office / project lead) and, for an edited swap, the text the person wrote.
 * Skills: a task set to alone / only with a fitter, a checklist step done or reopened, an AI next step decided
 * (the person is the role picked in the shell, kept as `by` of the entry).
 */
type Meta =
  | { kind?: undefined; by: Who; edit?: string }
  | { kind: "skill"; worker: string; task: TaskKey; alone: boolean; via?: "ai" }
  | { kind: "step"; worker: string; step: StepKey; done: boolean }
  | { kind: "suggest"; worker: string; task: TaskKey };
type ConflictMeta = Extract<Meta, { by: Who }>;
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];
type Tx = (x: Text) => string;

function useText(): Tx {
  const { i18n } = useTranslation("crew");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

/** A person from the home list, or a newcomer named in the papers record. */
const personName = (home: Home, id: string, tx: Tx, data?: CrewData) => {
  const p = home.people.find((x) => x.id === id);
  const n = data?.papers.find((x) => x.worker === id)?.name;
  return p ? tx(p.name) : n ? tx(n) : id;
};
const siteOf = (home: Home, id: string) => home.sites.find((x) => x.id === id);
const siteLabel = (home: Home, id: string, tx: Tx) => {
  const s = siteOf(home, id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
};

const GLYPH = { ok: "✓", soon: "◆", expired: "✕", none: "?" } as const;
const TAG = { ok: "ok", soon: "warn", expired: "bad", none: "" } as const;

/** The papers of one posting as a tag with a glyph, never colour alone. */
function PapersTag({ risk, label, applyBy }: { risk: PaperRisk; label: (k: string) => string; applyBy: ApplyBy | null }) {
  const { t } = useTranslation("crew");
  const text =
    risk.status === "ok" ? t("papers.ok")
    : risk.status === "none" ? t("papers.none")
    : risk.value.kind === "missing" ? t("papers.missing", { paper: label(risk.paper) })
    : risk.value.kind === "expired" ? t("papers.expired", { paper: label(risk.paper) })
    : risk.value.kind === "pending" ? t("papers.pending", { paper: label(risk.paper) })
    : risk.value.kind === "valid" && risk.lapses ? t("papers.lapses", { paper: label(risk.paper), date: formatUntil(risk.value.until) })
    : risk.value.kind === "valid" ? t("papers.soon", { paper: label(risk.paper), date: formatUntil(risk.value.until) })
    : t("papers.ok");
  return (
    <>
      <span className={`tag cr-tag ${TAG[risk.status]}`}><i aria-hidden="true">{GLYPH[risk.status]} </i>{text}</span>
      {applyBy && <small className={`cr-applyby ${applyBy.late ? "late" : ""}`} data-testid="apply-by">{t(applyBy.late ? "papers.applyLate" : "papers.applyBy", { date: dayMonth(applyBy.applyBy) })}</small>}
    </>
  );
}

/** Pairs of one site and week: helper + fitter, or a helper without a fitter (red, links to the conflict). */
function Pairs({ data, home, site, week, open }: { data: CrewData; home: Home; site: string; week: Week; open: (id: string) => boolean }) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const pairs = pairsFor(data.postings, site, week);
  if (!pairs.length) return null;
  return (
    <div className="cr-pairs" data-testid={`pairs-${site}`}>
      <b>{t("pairs.title")}</b>
      <ul>
        {pairs.map(({ helper, fitter }) => {
          const c = data.conflicts.find((x) => x.kind === "pair" && x.worker === helper.worker && x.sites.includes(site as never));
          return (
            <li key={helper.id} data-testid={`pair-${helper.id}`}>
              {fitter
                ? <span className="tag ok cr-tag"><i aria-hidden="true">✓ </i>{t("pairs.pair", { helper: personName(home, helper.worker, tx, data), fitter: personName(home, fitter.worker, tx, data) })}</span>
                : <span className="tag bad cr-tag"><i aria-hidden="true">✕ </i>{t("pairs.alone", { helper: personName(home, helper.worker, tx, data) })}</span>}
              {!fitter && c?.fitter && (
                <a href="#step-2" className="cr-pair-link">{t(open(c.id) ? "pairs.suggested" : "pairs.decided", { fitter: personName(home, c.fitter, tx, data) })}</a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface PlanProps { data: CrewData; home: Home; week: Week; open: (id: string) => boolean }

function SiteCards({ data, home, week, open }: PlanProps) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const double = doubleBooked(data.postings, week);
  const label = (k: string) => tx(data.paperLabels.find((p) => p.key === k)!.label);
  return (
    <ul className="cr-sites" data-testid="sites">
      {data.sites.map((id) => {
        const site = siteOf(home, id);
        const crew = data.postings.filter((p) => p.site === id && inWeek(p, week));
        const foreman = crew.find((p) => p.role === "foreman" && p.from <= week.to && p.to >= week.from);
        const conflicts = data.conflicts.filter((c) => c.week === week.key && c.sites.includes(id));
        return (
          <li key={id} className={`card cr-site ${conflicts.some((c) => open(c.id)) ? "cr-has-conflict" : ""}`} data-testid={`site-${id}`}>
            <div className="cr-site-head">
              <h3>{siteLabel(home, id, tx)}</h3>
              {site && <p className="muted small">{tx(site.work)}</p>}
              {hasForeman(data.postings, id, week) && foreman
                ? <span className="tag ok cr-tag"><i aria-hidden="true">✓ </i>{t("site.foreman", { name: personName(home, foreman.worker, tx) })}</span>
                : <span className="tag bad cr-tag"><i aria-hidden="true">✕ </i>{t("site.noForeman")}</span>}
            </div>
            {crew.length === 0 && <EmptyState compact pending icon={UserX} title={t("site.empty")} />}
            <Pairs data={data} home={home} site={id} week={week} open={open} />
            {crew.length > 0 && (
              <StackTable
                layout="list"
                className="cr-crew"
                columns={[
                  { label: t("member.name"), role: "party" },
                  { label: t("member.flag"), role: "status" },
                  { label: t("member.posting"), role: "date" },
                  { label: t("member.papers"), role: "note" },
                  { label: t("member.travel") },
                  { label: t("member.housing") },
                  { label: t("member.van") },
                ]}
                rows={crew.map((p: Posting) => {
                  const name = personName(home, p.worker, tx, data);
                  return {
                    key: p.id,
                    lead: { initials: initialsOf(name) },
                    attrs: { "data-testid": `posting-${p.id}` },
                    cells: [
                      name,
                      double.has(p.id) ? <span className="tag bad cr-tag"><i aria-hidden="true">✕ </i>{t("site.double")}</span> : null,
                      <>{t(`role.${p.role}`)} · {dayMonth(p.from)}–{dayMonth(p.to)}</>,
                      <PapersTag risk={paperRisk(data.papers, p, data.today, data.warnDays)} label={label} applyBy={applyByFor(data.papers, p, data.today, data.leadWeeks, data.bufferWeeks)} />,
                      t("member.travelDays", { out: dayMonth(p.travelOut), back: dayMonth(p.travelBack) }),
                      tx(p.housing),
                      <span className="mono">{p.van}</span>,
                    ],
                  };
                })}
              />
            )}
            {conflicts.length > 0 && (
              <ul className="cr-flags">
                {conflicts.map((c) => (
                  <li key={c.id}>
                    <a href="#step-2" className={`tag cr-tag ${open(c.id) ? "warn" : "ok"}`}>
                      <i aria-hidden="true">{open(c.id) ? "◆ " : "✓ "}</i>{t(`kind.${c.kind}`)} · {open(c.id) ? t("site.open") : t("site.decided")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Plan({ data, home, open }: { data: CrewData; home: Home; open: (id: string) => boolean }) {
  const { t } = useTranslation("crew");
  const [key, setKey] = useState<WeekKey>("this");
  const week = data.weeks.find((w) => w.key === key)!;
  return (
    <>
      <div className="tabs cr-weeks" role="group" aria-label={t("week.label")}>
        {data.weeks.map((w) => (
          <button key={w.key} type="button" className={w.key === key ? "on" : undefined} aria-pressed={w.key === key} onClick={() => setKey(w.key)} data-week={w.key}>
            {t(`week.${w.key}`)} <small>{t("week.range", { n: w.number, from: dayMonth(w.from), to: dayMonth(w.to) })}</small>
          </button>
        ))}
      </div>
      <SiteCards data={data} home={home} week={week} open={open} />
    </>
  );
}

const shown = (decisions: Decisions, log: LogEntry<Meta>[], id: string) => {
  const d = decisions[id];
  if (!d) return null;
  if (d.action === "rejected") return { kind: "rejected" as const };
  const e = log.find((x) => x.id === id && x.action === "confirmed");
  const edit = e && !e.meta.kind ? e.meta.edit : undefined;
  return edit ? { kind: "edited" as const, text: edit } : { kind: "accepted" as const };
};

function ConflictCard({ c, data, home, by, decisions, log, decide }: { c: CrewConflict; data: CrewData; home: Home; by: Who; decisions: Decisions; log: LogEntry<Meta>[]; decide: Decide }) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(tx(c.suggestion));
  const s = shown(decisions, log, c.id);
  const low = confidenceBand(c.conf) === "low";
  const posting = data.postings.find((p) => p.worker === c.worker && c.sites.includes(p.site));
  const rule = c.kind === "applyBy" && posting ? applyByFor(data.papers, posting, data.today, data.leadWeeks, data.bufferWeeks) : null;
  const paperLabel = (k: string) => tx(data.paperLabels.find((p) => p.key === k)!.label);
  return (
    <article className={`ai ${s ? (s.kind === "rejected" ? "rejected" : "confirmed") : ""} ${low && !s ? "flag" : ""}`} data-testid={`conflict-${c.id}`}>
      <div className="ai-row cr-split">
        <div className="ai-main">
          <div className="ai-kind">{c.kind === "applyBy" ? t("conflicts.ruleKind") : t(`kind.${c.kind}`)} · {c.sites.map((id) => siteLabel(home, id, tx)).join(" / ")}</div>
          <div className="ai-line"><strong>{tx(c.title)}</strong></div>
          <p>{t("conflicts.why", { reason: tx(c.reason) })}</p>
          {rule && (
            <p className={`cr-rule ${rule.late ? "late" : ""}`} data-testid={`rule-${c.id}`}>
              {t(rule.late ? "conflicts.ruleLate" : "conflicts.rule", { papers: rule.papers.map(paperLabel).join(", "), travel: dayMonth(rule.travel), date: dayMonth(rule.applyBy), days: Math.abs(rule.daysLeft), lead: data.leadWeeks, buffer: data.bufferWeeks })}
            </p>
          )}
          {c.fitter && <p className="cr-fitter"><b>{t("conflicts.fitter")}</b> {personName(home, c.fitter, tx, data)}</p>}
          <div className="cr-swap">
            <b>{t("conflicts.swap")}</b>
            <p>{s?.kind === "edited" ? s.text : tx(c.suggestion)}</p>
            {s?.kind === "edited" && <small className="muted">{t("conflicts.editedNote")}</small>}
          </div>
          {low && !s && <p className="lowflag">{t("conflicts.low")}</p>}
          {editing && !s && (
            <form className="cr-edit" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { decide(c.id, "confirmed", { by, edit: text.trim() }); setEditing(false); } }}>
              <label>{t("conflicts.editLabel")}<textarea rows={3} required value={text} onChange={(e) => setText(e.target.value)} data-testid={`edit-${c.id}`} /></label>
              <div className="cr-edit-btns">
                <Button type="submit" variant="primary">{t("conflicts.save")}</Button>
                <Button onClick={() => setEditing(false)}>{t("conflicts.cancel")}</Button>
              </div>
            </form>
          )}
        </div>
        <div className="ai-side">
          <ConfidenceChip value={c.conf} />
          <ConfidenceMeter value={c.conf} label={t("conflicts.conf")} />
          {editing && !s ? null : (
            <DecisionButtons
              decision={s ? (s.kind === "rejected" ? "rejected" : "accepted") : null}
              labels={{ accept: t("conflicts.accept"), reject: t("conflicts.reject"), undo: t("common:template.undo"), accepted: s?.kind === "edited" ? t("conflicts.edited") : t("conflicts.accepted"), rejected: t("conflicts.rejected") }}
              onAccept={() => decide(c.id, "confirmed", { by })}
              onReject={() => decide(c.id, "rejected", { by })}
              onUndo={() => decide(c.id, "undone", { by })}
              other={s ? undefined : <Button onClick={() => { setText(tx(c.suggestion)); setEditing(true); }}>{t("conflicts.edit")}</Button>}
            />
          )}
        </div>
      </div>
    </article>
  );
}

/** The current value of a skill or checklist step: a person's newest decision (reason 1 = yes, 0 = no) over the seed. */
const decidedYes = (decisions: Decisions, id: string): boolean | undefined => {
  const d = decisions[id];
  return d?.action === "confirmed" && d.reason !== undefined ? d.reason === 1 : undefined;
};
const skillId = (worker: string, task: TaskKey) => `K-${worker}-${task}`;
const stepId = (worker: string, step: StepKey) => `L-${worker}-${step}`;

function SuggestionCard({ s, data, home, decisions, decide }: { s: SkillSuggestion; data: CrewData; home: Home; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const d = decisions[s.id];
  const kid = skillId(s.worker, s.task);
  const already = !d && mayAlone(data.skills, s.worker, s.task, decidedYes(decisions, kid));
  const task = tx(data.tasks.find((x) => x.key === s.task)!.label);
  const name = personName(home, s.worker, tx, data);
  return (
    <article className={`ai ${d ? (d.action === "rejected" ? "rejected" : "confirmed") : ""}`} data-testid={`suggestion-${s.id}`}>
      <div className="ai-row cr-split">
        <div className="ai-main">
          <div className="ai-kind">{t("skills.aiKind")}</div>
          <div className="ai-line"><strong>{t("skills.suggest", { name, task })}</strong></div>
          <p>{t("conflicts.why", { reason: tx(s.reason) })}</p>
        </div>
        <div className="ai-side">
          <ConfidenceChip value={s.conf} />
          <ConfidenceMeter value={s.conf} label={t("skills.conf")} />
          {already ? <small>{t("skills.already")}</small> : (
            <DecisionButtons
              decision={d ? (d.action === "rejected" ? "rejected" : "accepted") : null}
              labels={{ accept: t("skills.accept"), reject: t("conflicts.reject"), undo: t("common:template.undo"), accepted: t("skills.accepted"), rejected: t("conflicts.rejected") }}
              onAccept={() => { decide(s.id, "confirmed", { kind: "suggest", worker: s.worker, task: s.task }); decide(kid, "confirmed", { kind: "skill", worker: s.worker, task: s.task, alone: true, via: "ai" }, 1); }}
              onReject={() => decide(s.id, "rejected", { kind: "suggest", worker: s.worker, task: s.task })}
              onUndo={() => {
                decide(s.id, "undone", { kind: "suggest", worker: s.worker, task: s.task });
                if (d?.action === "confirmed" && decidedYes(decisions, kid)) decide(kid, "confirmed", { kind: "skill", worker: s.worker, task: s.task, alone: false, via: "ai" }, 0);
              }}
            />
          )}
        </div>
      </div>
    </article>
  );
}

/** Per worker: what they may do alone or only with a fitter; for helpers the helper -> fitter checklist with progress. */
function Skills({ data, home, decisions, decide }: { data: CrewData; home: Home; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const roleOf = (w: string) => data.postings.find((p) => p.worker === w)?.role ?? "helper";
  const helpers = data.skills.filter((s) => roleOf(s.worker) === "helper");
  const others = data.skills.filter((s) => roleOf(s.worker) !== "helper");

  const taskRows = (worker: string) => (
    <ul className="cr-tasks">
      {data.tasks.map((task) => {
        const alone = mayAlone(data.skills, worker, task.key, decidedYes(decisions, skillId(worker, task.key)));
        return (
          <li key={task.key} className="cr-task" data-testid={`skill-${worker}-${task.key}`} data-alone={alone}>
            <span className="cr-task-name">{tx(task.label)}</span>
            <span className={`tag cr-tag ${alone ? "ok" : "warn"}`}><i aria-hidden="true">{alone ? "✓ " : "◆ "}</i>{t(alone ? "skills.alone" : "skills.withFitter")}</span>
            <Button className="cr-task-btn" onClick={() => decide(skillId(worker, task.key), "confirmed", { kind: "skill", worker, task: task.key, alone: !alone }, alone ? 0 : 1)}>
              {t(alone ? "skills.setWithFitter" : "skills.setAlone")}
            </Button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <div className="card">
        <h3>{t("skills.title")}</h3>
        <p className="muted small">{t("skills.lead")}</p>
        <div className="ai-list" data-testid="suggestions">
          {data.suggestions.map((s) => <SuggestionCard key={s.id} s={s} data={data} home={home} decisions={decisions} decide={decide} />)}
        </div>
      </div>
      <ul className="cr-skills" data-testid="skills">
        {helpers.map((s) => {
          const done = data.steps.filter((st) => decidedYes(decisions, stepId(s.worker, st.key)) ?? !!s.done?.includes(st.key));
          const pct = Math.round((done.length / data.steps.length) * 100);
          return (
            <li key={s.worker} className="card cr-skill" data-testid={`skills-${s.worker}`}>
              <div className="cr-site-head">
                <h3>{personName(home, s.worker, tx, data)}</h3>
                <small className="muted">{t("role.helper")}</small>
              </div>
              {taskRows(s.worker)}
              <h4 className="cr-path-title">{t("skills.path")}</h4>
              <div className="cr-progress" data-testid={`progress-${s.worker}`}>
                <div className="cr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={data.steps.length} aria-valuenow={done.length} aria-label={t("skills.path")}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="cr-progress-text">{t("skills.progress", { done: done.length, total: data.steps.length })}</span>
              </div>
              <ul className="cr-steps">
                {data.steps.map((st) => {
                  const on = done.some((x) => x.key === st.key);
                  return (
                    <li key={st.key}>
                      <label className="cr-step">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => decide(stepId(s.worker, st.key), "confirmed", { kind: "step", worker: s.worker, step: st.key, done: !on }, on ? 0 : 1)}
                          data-testid={`step-${s.worker}-${st.key}`}
                        />
                        <span>{tx(st.label)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      <div className="card" data-testid="skills-others">
        <h3>{t("skills.othersTitle")}</h3>
        <p className="muted small">{t("skills.othersLead")}</p>
        <ul className="cr-others">
          {others.map((s) => {
            const n = data.tasks.filter((task) => mayAlone(data.skills, s.worker, task.key, decidedYes(decisions, skillId(s.worker, task.key)))).length;
            return (
              <li key={s.worker}>
                <details>
                  <summary>
                    <strong>{personName(home, s.worker, tx, data)}</strong> <small className="muted">{t(`role.${roleOf(s.worker)}`)}</small>{" "}
                    <span className={`tag cr-tag ${n === data.tasks.length ? "ok" : "warn"}`}>{t("skills.count", { n, total: data.tasks.length })}</span>
                  </summary>
                  {taskRows(s.worker)}
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function Crew({ dto, home }: { dto: CrewDto; home: Home }) {
  const { t, i18n } = useTranslation("crew");
  const tx = useText();
  const data = dto.data;
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.crew.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const [by, setBy] = useState<Who>("office");
  const { who } = useRole();

  const open = (id: string) => !decisions[id];
  const openCount = data.conflicts.filter((c) => open(c.id)).length;
  const unpaired = unpairedHelpers(data.postings, data.sites, data.weeks);
  const risk = papersAtRisk(data.postings, data.weeks, data.papers, data.today, data.warnDays);
  const kpis = (
    <KpiTiles
      items={[
        { label: t("kpi.posted"), value: workersPosted(data.postings, data.weeks) },
        { label: t("kpi.open"), value: openCount, tone: openCount ? "ai" : "good" },
        { label: t("kpi.risk"), value: risk, tone: risk ? "warn" : "good" },
        { label: t("kpi.unpaired"), value: unpaired, tone: unpaired ? "warn" : "good" },
      ]}
    />
  );

  const locale = localeOf(i18n.language);
  const time = (e: LogEntry<Meta>) => e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const rows: AuditRow[] = log.flatMap((e: LogEntry<Meta>, i) => {
    if (e.meta.kind) return [];
    const m = e.meta as ConflictMeta;
    const c = data.conflicts.find((x) => x.id === e.id);
    return [{
      key: `${e.at.getTime()}-${i}`,
      time: time(e),
      action: e.action,
      actionLabel: e.action === "undone" ? t("log.undone") : e.action === "rejected" ? t("log.rejected") : m.edit ? t("log.edited") : t("log.accepted"),
      tone: e.action === "undone" ? "" : undefined,
      title: c ? tx(c.title) : e.id,
      by: t(`who.${m.by}`),
      change: m.edit,
    }];
  });
  const taskLabel = (k: TaskKey) => tx(data.tasks.find((x) => x.key === k)!.label);
  const skillRows: AuditRow[] = log.flatMap((e: LogEntry<Meta>, i) => {
    const m = e.meta;
    if (!m.kind) return [];
    const base = { key: `${e.at.getTime()}-${i}`, time: time(e), action: e.action, title: personName(home, m.worker, tx, data), by: who(e.by) };
    if (m.kind === "skill") return [{ ...base, actionLabel: t(m.alone ? "log.alone" : "log.withFitter"), tone: m.alone ? "approved" : "warn", subject: taskLabel(m.task), change: m.via ? t("log.viaAi") : undefined }];
    if (m.kind === "step") return [{ ...base, actionLabel: t(m.done ? "log.stepDone" : "log.stepOpen"), tone: m.done ? "approved" : "", subject: tx(data.steps.find((x) => x.key === m.step)!.label) }];
    return [{ ...base, actionLabel: e.action === "undone" ? t("log.undone") : e.action === "rejected" ? t("log.suggestRejected") : t("log.suggestAccepted"), tone: e.action === "undone" ? "" : undefined, subject: taskLabel(m.task) }];
  });

  const steps = [
    {
      label: t("steps.plan"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
          {kpis}
          <Plan data={data} home={home} open={open} />
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.conflicts"),
      render: () => (
        <>
          {kpis}
          <div className="card">
            <h3>{t("conflicts.title")}</h3>
            <p className="muted small">{t("conflicts.lead")}</p>
            <div className="tabs cr-who" role="group" aria-label={t("who.label")}>
              <span className="cr-who-label">{t("who.label")}</span>
              {(["office", "lead"] as Who[]).map((w) => (
                <button key={w} type="button" className={w === by ? "on" : undefined} aria-pressed={w === by} onClick={() => setBy(w)}>{t(`who.${w}`)}</button>
              ))}
            </div>
            <div className="ai-list" data-testid="conflicts">
              {data.conflicts.map((c) => <ConflictCard key={c.id} c={c} data={data} home={home} by={by} decisions={decisions} log={log} decide={decide} />)}
            </div>
          </div>
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.skills"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("skills.guard")}</ResponsibleAiNote>
          <Skills data={data} home={home} decisions={decisions} decide={decide} />
          <AuditLog rows={skillRows} title={t("log.skillsTitle")} lead={t("log.skillsLead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
  ];
  return <ModulePage slug="crew" lead={t("lead")} steps={steps} />;
}

export default function CrewScreen() {
  return moduleRoutes(
    "crew",
    <ApiScreen load={api.crew.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Crew dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
