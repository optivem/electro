import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StackTable } from "@/module-template/StackTable";
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { RoleNote, useGate } from "@/module-template/RoleNote";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, HoursDto, Text } from "@/lib/contracts";
import type { HoursData, HoursNote, RegieWork } from "./data";
import { clock, dayFlags, dayMonth, daysOverTen, regieAmount, regieStatus, restBefore, signatureLate, weekTotal, type RegieStatus } from "./logic";
import "./style.css";

/** `note`: a decision on an AI note or a rule hit; `signature`: the office records that the supervisor's signature came back. */
type Meta = { kind: "note" | "signature"; ref: string; edited?: string };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];

const sigId = (regie: string) => `sig-${regie}`;
const status = (d: Decisions, id: string) => (d[id]?.action === "confirmed" ? "accepted" : d[id]?.action === "rejected" ? "rejected" : null);

function useFmt() {
  const { i18n } = useTranslation("hours");
  const lang = langOf(i18n.language);
  const locale = localeOf(i18n.language);
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 });
  return {
    tx: (x: Text) => x[lang],
    locale,
    num,
    eur: (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 0 })} €`,
    weekday: (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: "short" }),
  };
}

const personName = (home: Home, id: string, tx: (x: Text) => string) => {
  const p = home.people.find((x) => x.id === id);
  return p ? tx(p.name) : id;
};
const siteLabel = (home: Home, id: string, tx: (x: Text) => string) => {
  const s = home.sites.find((x) => x.id === id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
};

/** Everything the KPIs and the tables need, after the office's decisions. */
function derive(data: HoursData, decisions: Decisions, log: LogEntry<Meta>[]) {
  const noteFor = (kind: HoursNote["kind"], ref: string) => data.notes.find((n) => n.kind === kind && n.ref === ref);
  const confirmed = (id?: string) => !!id && decisions[id]?.action === "confirmed";
  const regie = data.regie.map((r) => {
    const st: RegieStatus = regieStatus(r, confirmed(sigId(r.id)), confirmed(noteFor("ai", r.id)?.id));
    const draft = noteFor("draft", r.id);
    const edited = draft ? log.find((e) => e.id === draft.id && e.meta?.edited)?.meta.edited : undefined;
    return { r, st, sent: confirmed(draft?.id), recorded: confirmed(sigId(r.id)), edited };
  });
  const over = daysOverTen(data.workers, data.rules);
  const ruleNote = (worker: string, day: number) => data.notes.find((n) => n.kind === "rule" && n.ref === worker && n.day === day);
  const overOpen = over.filter((o) => { const n = ruleNote(o.worker, o.day); return !n || !decisions[n.id]; });
  const sum = (st: RegieStatus) => regie.filter((x) => x.st === st);
  return {
    regie,
    waiting: sum("waiting"),
    signed: sum("signed"),
    held: sum("held"),
    over,
    overOpen,
  };
}

type Derived = ReturnType<typeof derive>;

function Kpis({ data, d }: { data: HoursData; d: Derived }) {
  const { t } = useTranslation("hours");
  const { eur, num } = useFmt();
  const hrs = (xs: { r: RegieWork }[]) => xs.reduce((a, x) => a + x.r.hours, 0);
  const money = (xs: { r: RegieWork }[]) => xs.reduce((a, x) => a + regieAmount(x.r, data.rate), 0);
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={[
          { label: t("kpi.waiting", { hours: num(hrs(d.waiting)), rate: data.rate }), value: <span data-testid="kpi-waiting">{eur(money(d.waiting))}</span>, tone: d.waiting.length ? "warn" : "good" },
          { label: t("kpi.ready", { count: d.signed.length }), value: <span data-testid="kpi-ready">{eur(money(d.signed))}</span>, tone: "good" },
          { label: t("kpi.over", { total: d.over.length }), value: <span data-testid="kpi-over">{d.overOpen.length}</span>, unit: `/ ${d.over.length}`, tone: d.overOpen.length ? "warn" : "good" },
          { label: t("kpi.saved"), value: data.savedHoursWeek, unit: "h", tone: "ai" },
        ]}
      />
    </div>
  );
}

function Week({ data, home }: { data: HoursData; home: Home }) {
  const { t } = useTranslation("hours");
  const { tx, num, weekday } = useFmt();
  const { days } = data.week;
  const rows = data.workers.map((w) => {
    const flags = days.map((_, i) => dayFlags(w, i, days, data.rules));
    const all = [...new Set(flags.flat())];
    return {
      key: w.worker,
      cells: [
        <span key="n">{personName(home, w.worker, tx)} <small className="muted">· {siteLabel(home, w.site, tx)}</small></span>,
        <ol key="d" className="hr-strip" aria-label={t("week.days")}>
          {days.map((iso, i) => {
            const rest = restBefore(w, i, data.rules);
            const tip = [
              w.hours[i] ? t("week.tip", { start: clock(w.start[i]), hours: num(w.hours[i]) }) : t("week.off"),
              ...flags[i].map((f) => t(`flag.${f}`, { rest: rest === null ? "" : num(rest) })),
            ].join(" · ");
            return (
              <li key={iso} className={flags[i].length ? (flags[i].includes("over") ? "bad" : "warn") : w.hours[i] ? "" : "off"} title={tip} aria-label={`${weekday(iso)} ${dayMonth(iso)}: ${tip}`}>
                <span className="hr-d">{weekday(iso)}</span>
                <b>{w.hours[i] ? num(w.hours[i]) : "—"}</b>
              </li>
            );
          })}
        </ol>,
        <span key="t">{num(weekTotal(w))} h</span>,
        all.length ? (
          <span key="f" className="hr-flags">{all.map((f) => <span key={f} className={`tag ${f === "over" ? "bad" : "warn"}`}>{t(`flagShort.${f}`)}</span>)}</span>
        ) : (
          <span key="f" className="tag ok">{t("week.ok")}</span>
        ),
      ],
    };
  });
  return (
    <div className="card">
      <h3>{t("week.title", { n: data.week.number, from: dayMonth(days[0]), to: dayMonth(days[days.length - 1]) })}</h3>
      <p className="muted small">{t("week.lead")}</p>
      <StackTable
        className="hr-week"
        columns={[
          { label: t("week.worker"), role: "party" },
          { label: t("week.days"), role: "date" },
          { label: t("week.total"), role: "amount", className: "num" },
          { label: t("week.rules"), role: "status" },
        ]}
        rows={rows}
      />
      <p className="muted small hr-rules" data-testid="rules">
        {t("week.rulesText", { max: data.rules.maxHoursDay, rest: data.rules.minRestHours })}
      </p>
    </div>
  );
}

function RuleNotes({ data, decisions, decide }: { data: HoursData; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("hours");
  const { tx, weekday } = useFmt();
  const notes = data.notes.filter((n) => n.kind === "rule");
  return (
    <div className="card">
      <h3>{t("rules.title")}</h3>
      <p className="muted small">{t("rules.lead")}</p>
      <div className="ai-list">
        {notes.map((n) => {
          const d = status(decisions, n.id);
          const meta: Meta = { kind: "note", ref: n.ref };
          return (
            <article key={n.id} className={`ai ${d ?? ""}`} data-testid={`rule-${n.id}`}>
              <div className="ai-row hr-note">
                <div className="ai-main">
                  <div className="ai-kind">{t("kind.rule")}{n.day !== undefined && <> · {weekday(data.week.days[n.day])} {dayMonth(data.week.days[n.day])}</>}</div>
                  <div className="ai-line"><strong>{tx(n.title)}</strong></div>
                  <p>{tx(n.reason)}</p>
                </div>
                <div className="ai-side">
                  <span className="tag">{t("rules.noAi")}</span>
                  <DecisionButtons
                    decision={d}
                    labels={{ accept: t("rules.accept"), reject: t("rules.reject"), undo: t("common:template.undo"), accepted: t("rules.accepted"), rejected: t("rules.rejected") }}
                    onAccept={() => decide(n.id, "confirmed", meta)}
                    onReject={() => decide(n.id, "rejected", meta)}
                    onUndo={() => decide(n.id, "undone", meta)}
                    action="approve-hours"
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

function Regie({ data, home, d, decide }: { data: HoursData; home: Home; d: Derived; decide: Decide }) {
  const { t } = useTranslation("hours");
  const { tx, eur, num } = useFmt();
  const gate = useGate("approve-hours");
  const rows = d.regie.map(({ r, st, sent, recorded }) => {
    const meta: Meta = { kind: "signature", ref: r.id };
    const tag =
      st === "signed" ? <span className="tag ok">{t(recorded ? "regie.signedNow" : "regie.signed")}</span>
      : st === "held" ? <span className="tag info">{t("regie.held")}</span>
      : <span className={`tag ${signatureLate(r.daysWaiting, data.redAfterDays) ? "bad" : "warn"}`}>{t("regie.waiting", { count: r.daysWaiting })}</span>;
    return {
      key: r.id,
      cells: [
        <span key="w"><b>{r.id}</b> <span className="hr-what">{tx(r.what)}</span></span>,
        <span key="s">{siteLabel(home, r.site, tx)}</span>,
        <span key="a">{eur(regieAmount(r, data.rate))}<small className="muted hr-calc">{num(r.hours)} h × {data.rate} €</small></span>,
        <span key="st" className="hr-flags">{tag}{sent && st === "waiting" && <small className="muted">{t("regie.sent")}</small>}</span>,
        st === "waiting" ? (
          <Button key="b" data-testid={`sig-${r.id}`} disabled={!gate.ok} onClick={() => decide(sigId(r.id), "confirmed", meta)}>{t("regie.record")}</Button>
        ) : recorded ? (
          <Button key="b" variant="link" disabled={!gate.ok} onClick={() => decide(sigId(r.id), "undone", meta)}>{t("common:template.undo")}</Button>
        ) : null,
      ],
    };
  });
  return (
    <div className="card" data-testid="regie">
      <h3>{t("regie.title")}</h3>
      <p className="muted small">{t("regie.lead", { days: data.redAfterDays })}</p>
      <RoleNote action="approve-hours" />
      <StackTable
        className="hr-regie"
        columns={[
          { label: t("regie.what"), role: "party" },
          { label: t("regie.site"), role: "date" },
          { label: t("regie.amount"), role: "amount", className: "num" },
          { label: t("regie.signature"), role: "status" },
          { label: t("regie.action"), role: "act" },
        ]}
        rows={rows}
      />
    </div>
  );
}

function DraftBody({ note, draft, edited, open, decide }: { note: HoursNote; draft: string; edited?: string; open: boolean; decide: Decide }) {
  const { t } = useTranslation("hours");
  const { tx } = useFmt();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(edited ?? draft);
  const gate = useGate("send-regie");
  return (
    <>
      <p>{t("ai.why", { reason: tx(note.reason) })}</p>
      {editing ? (
        <div className="hr-edit">
          <label htmlFor={`ed-${note.id}`} className="small">{t("ai.editLabel")}</label>
          <textarea id={`ed-${note.id}`} lang="de" value={text} rows={9} onChange={(e) => setText(e.target.value)} />
          <div className="ai-btns">
            <Button variant="ok" onClick={() => { setEditing(false); decide(note.id, "confirmed", { kind: "note", ref: note.ref, edited: text }); }}>{t("ai.saveEdit")}</Button>
            <Button onClick={() => { setEditing(false); setText(edited ?? draft); }}>{t("common:template.cancel")}</Button>
          </div>
        </div>
      ) : (
        <>
          <pre className="hr-doc" lang="de" data-testid={`draft-${note.ref}`}>{edited ?? draft}</pre>
          {edited && <p className="tag info">{t("ai.edited")}</p>}
          {open && <Button data-testid={`edit-${note.id}`} disabled={!gate.ok} onClick={() => setEditing(true)}>{t("ai.edit")}</Button>}
        </>
      )}
    </>
  );
}

function Suggestions({ data, d, decisions, decide }: { data: HoursData; d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("hours");
  const { tx, eur, num } = useFmt();
  const notes = data.notes.filter((n) => n.kind !== "rule");
  const items: Suggestion[] = notes.map((n) => {
    const reg = d.regie.find((x) => x.r.id === n.ref);
    const dec = decisions[n.id]?.action ?? "open";
    const vars = reg ? { hours: num(reg.r.hours), eur: eur(regieAmount(reg.r, data.rate)) } : {};
    return {
      id: n.id,
      kicker: t(`kind.${n.kind}`),
      title: tx(n.title),
      confidence: n.conf ?? 0,
      body: n.kind === "draft" && reg?.r.draftDe
        ? <DraftBody key={`${n.id}-${reg.edited ?? ""}`} note={n} draft={reg.r.draftDe} edited={reg.edited} open={!decisions[n.id]} decide={decide} />
        : <p>{t("ai.why", { reason: tx(n.reason) })}</p>,
      impact: t(`impact.${n.kind}.${dec}`, vars),
    };
  });
  return (
    <div className="card" data-testid="suggestions">
      <h3>{t("ai.title")}</h3>
      <p className="muted small">{t("ai.lead")}</p>
      <SuggestionQueue
        items={items}
        decisions={decisions}
        rejectReasons={[t("ai.rejectWhy.0"), t("ai.rejectWhy.1"), t("ai.rejectWhy.2")]}
        lowBelow={80}
        lowFlag={t("ai.low")}
        empty={t("ai.empty")}
        onConfirm={(id) => decide(id, "confirmed", { kind: "note", ref: notes.find((n) => n.id === id)?.ref ?? id })}
        onReject={(id, reason) => decide(id, "rejected", { kind: "note", ref: notes.find((n) => n.id === id)?.ref ?? id }, reason)}
        onUndo={(id) => decide(id, "undone", { kind: "note", ref: notes.find((n) => n.id === id)?.ref ?? id })}
        action={(id) => (notes.find((n) => n.id === id)?.kind === "draft" ? "send-regie" : undefined)}
      />
    </div>
  );
}

function Hours({ dto, home }: { dto: HoursDto; home: Home }) {
  const { t } = useTranslation("hours");
  const { tx, locale } = useFmt();
  const data = dto.data;
  const { decisions, log, decide: put } = useDecisions<Meta>({ saved: dto.state, save: api.hours.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const decide: Decide = (id, action, meta, reason) => put(id, action, meta, reason);
  const d = derive(data, decisions, log);
  const { who } = useRole();

  const rows: AuditRow[] = log.map((e, i) => {
    const note = data.notes.find((n) => n.id === e.id);
    const label =
      e.action === "undone" ? t("log.undone")
      : e.meta?.kind === "signature" ? t("log.signature")
      : e.meta?.edited ? t("log.edited")
      : t(`log.${note?.kind === "rule" ? "rule" : "ai"}.${e.action}`);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      title: note ? tx(note.title) : e.meta?.ref ?? e.id,
      by: who(e.by) ?? t("log.office"),
      reason: e.action === "rejected" && e.reason !== undefined ? t(`ai.rejectWhy.${e.reason}`) : undefined,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const kpis = <Kpis data={data} d={d} />;

  const steps = [
    { label: t("steps.week"), render: () => (<>{kpis}<Week data={data} home={home} /><RuleNotes data={data} decisions={decisions} decide={decide} />{audit}<StepActions /></>) },
    { label: t("steps.regie"), render: () => (<>{kpis}<Regie data={data} home={home} d={d} decide={decide} />{audit}<StepActions /></>) },
    {
      label: t("steps.ai"),
      render: () => (<>{kpis}<ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Suggestions data={data} d={d} decisions={decisions} decide={decide} />{audit}<StepActions /></>),
    },
  ];
  return <ModulePage slug="hours" lead={t("lead", { n: data.week.number })} steps={steps} />;
}

export default function HoursScreen() {
  return moduleRoutes(
    "hours",
    <ApiScreen load={api.hours.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Hours dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
