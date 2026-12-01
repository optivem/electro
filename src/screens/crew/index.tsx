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
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { CrewDto, HomeDto, Text } from "@/lib/contracts";
import { formatUntil } from "@/screens/papers/logic";
import type { CrewConflict, CrewData, Posting, Week, WeekKey } from "./data";
import { dayMonth, doubleBooked, hasForeman, inWeek, papersAtRisk, paperRisk, workersPosted, type PaperRisk } from "./logic";
import "./style.css";

type Who = "office" | "lead";
/** Who decided and, for an edited swap, the text the person wrote. */
type Meta = { by: Who; edit?: string };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta) => void;
type Home = HomeDto["data"];
type Tx = (x: Text) => string;

function useText(): Tx {
  const { i18n } = useTranslation("crew");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

const personName = (home: Home, id: string, tx: Tx) => {
  const p = home.people.find((x) => x.id === id);
  return p ? tx(p.name) : id;
};
const siteOf = (home: Home, id: string) => home.sites.find((x) => x.id === id);
const siteLabel = (home: Home, id: string, tx: Tx) => {
  const s = siteOf(home, id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
};

const GLYPH = { ok: "✓", soon: "◆", expired: "✕", none: "?" } as const;
const TAG = { ok: "ok", soon: "warn", expired: "bad", none: "" } as const;

/** The papers of one posting as a tag with a glyph, never colour alone. */
function PapersTag({ risk, label }: { risk: PaperRisk; label: (k: string) => string }) {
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
  return <span className={`tag cr-tag ${TAG[risk.status]}`}><i aria-hidden="true">{GLYPH[risk.status]} </i>{text}</span>;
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
            {crew.length === 0 && <p className="muted small">{t("site.empty")}</p>}
            <ul className="cr-crew">
              {crew.map((p: Posting) => (
                <li key={p.id} className="cr-member" data-testid={`posting-${p.id}`}>
                  <div className="cr-member-head">
                    <strong>{personName(home, p.worker, tx)}</strong>
                    <small className="muted">{t(`role.${p.role}`)}</small>
                    {double.has(p.id) && <span className="tag bad cr-tag"><i aria-hidden="true">✕ </i>{t("site.double")}</span>}
                  </div>
                  <dl>
                    <div className="cr-row"><dt>{t("member.posting")}</dt><dd>{dayMonth(p.from)}–{dayMonth(p.to)}</dd></div>
                    <div className="cr-row"><dt>{t("member.travel")}</dt><dd>{t("member.travelDays", { out: dayMonth(p.travelOut), back: dayMonth(p.travelBack) })}</dd></div>
                    <div className="cr-row"><dt>{t("member.housing")}</dt><dd>{tx(p.housing)}</dd></div>
                    <div className="cr-row"><dt>{t("member.van")}</dt><dd className="mono">{p.van}</dd></div>
                    <div className="cr-row"><dt>{t("member.papers")}</dt><dd><PapersTag risk={paperRisk(data.papers, p, data.today, data.warnDays)} label={label} /></dd></div>
                  </dl>
                </li>
              ))}
            </ul>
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
  return e?.meta.edit ? { kind: "edited" as const, text: e.meta.edit } : { kind: "accepted" as const };
};

function ConflictCard({ c, home, by, decisions, log, decide }: { c: CrewConflict; home: Home; by: Who; decisions: Decisions; log: LogEntry<Meta>[]; decide: Decide }) {
  const { t } = useTranslation("crew");
  const tx = useText();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(tx(c.suggestion));
  const s = shown(decisions, log, c.id);
  const low = confidenceBand(c.conf) === "low";
  return (
    <article className={`ai ${s ? (s.kind === "rejected" ? "rejected" : "confirmed") : ""} ${low && !s ? "flag" : ""}`} data-testid={`conflict-${c.id}`}>
      <div className="ai-row cr-split">
        <div className="ai-main">
          <div className="ai-kind">{t(`kind.${c.kind}`)} · {c.sites.map((id) => siteLabel(home, id, tx)).join(" / ")}</div>
          <div className="ai-line"><strong>{tx(c.title)}</strong></div>
          <p>{t("conflicts.why", { reason: tx(c.reason) })}</p>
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

function Crew({ dto, home }: { dto: CrewDto; home: Home }) {
  const { t, i18n } = useTranslation("crew");
  const tx = useText();
  const data = dto.data;
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.crew.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const [by, setBy] = useState<Who>("office");

  const open = (id: string) => !decisions[id];
  const openCount = data.conflicts.filter((c) => open(c.id)).length;
  const risk = papersAtRisk(data.postings, data.weeks, data.papers, data.today, data.warnDays);
  const kpis = (
    <KpiTiles
      items={[
        { label: t("kpi.posted"), value: workersPosted(data.postings, data.weeks) },
        { label: t("kpi.open"), value: openCount, tone: openCount ? "ai" : "good" },
        { label: t("kpi.risk"), value: risk, tone: risk ? "warn" : "good" },
      ]}
    />
  );

  const locale = localeOf(i18n.language);
  const rows: AuditRow[] = log.map((e: LogEntry<Meta>, i) => {
    const c = data.conflicts.find((x) => x.id === e.id);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: e.action === "undone" ? t("log.undone") : e.action === "rejected" ? t("log.rejected") : e.meta.edit ? t("log.edited") : t("log.accepted"),
      tone: e.action === "undone" ? "" : undefined,
      title: c ? tx(c.title) : e.id,
      by: t(`who.${e.meta.by}`),
      change: e.meta.edit,
    };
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
              {data.conflicts.map((c) => <ConflictCard key={c.id} c={c} home={home} by={by} decisions={decisions} log={log} decide={decide} />)}
            </div>
          </div>
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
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
