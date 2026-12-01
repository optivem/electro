import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StackTable } from "@/module-template/StackTable";
import { CsvExportButton } from "@/module-template/CsvExportButton";
import { CardTop, ModulePage, StepActions } from "@/module-template/ModulePage";
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { ConfidenceChip } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { RoleNote, useGate } from "@/module-template/RoleNote";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, HoursDto, Text } from "@/lib/contracts";
import { CLOCK_STEPS, type ClockStep, type HoursData, type HoursNote, type RegieWork } from "./data";
import type { SiteId } from "@/screens/home/data";
import { breakMissing, clock, clockState, dayFlags, dayMonth, daysOverTen, hm, nextSteps, regieAmount, regieStatus, restBefore, signatureLate, weekTotal, workedHours, type RegieStatus } from "./logic";
import "./style.css";

/** `note`: a decision on an AI note or a rule hit; `signature`: the office records that the supervisor's signature came back. */
type Meta = { kind: "note" | "signature" | "clock" | "break"; ref: string; edited?: string; step?: ClockStep };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];

const sigId = (regie: string) => `sig-${regie}`;
const clockId = (worker: string, step: ClockStep) => `clk-${worker}-${step}`;
const breakId = (worker: string) => `brk-${worker}`;
/** Confidence of the AI's break suggestion: the rule is simple, but a break may have been taken without being tapped. */
const BREAK_CONF = 92;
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
  // The day's clocked hours feed the week: a worker clocked out replaces the planned hours of today.
  const workers = data.workers.map((w) => {
    const c = data.today.times[w.worker];
    const steps = CLOCK_STEPS.filter((st) => confirmed(clockId(w.worker, st)));
    if (!c || !steps.includes("out")) return w;
    const hours = [...w.hours];
    const start = [...w.start];
    hours[data.today.day] = workedHours(c, steps, data.rules, confirmed(breakId(w.worker)));
    start[data.today.day] = c.in;
    return { ...w, hours, start };
  });
  const over = daysOverTen(workers, data.rules);
  const ruleNote = (worker: string, day: number) => data.notes.find((n) => n.kind === "rule" && n.ref === worker && n.day === day);
  const overOpen = over.filter((o) => { const n = ruleNote(o.worker, o.day); return !n || !decisions[n.id]; });
  const sum = (st: RegieStatus) => regie.filter((x) => x.st === st);
  return {
    workers,
    clocks: data.workers.flatMap((w) => {
      const times = data.today.times[w.worker];
      if (!times) return [];
      const steps = CLOCK_STEPS.filter((st) => confirmed(clockId(w.worker, st)));
      const state = clockState(steps);
      const suggest = breakMissing(times, steps, data.rules);
      const accepted = confirmed(breakId(w.worker));
      const worked = state === "out" ? workedHours(times, steps, data.rules, accepted) : null;
      return [{ w, times, steps, state, suggest, accepted, worked }];
    }),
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

/** "Today on site": the foreman taps in, break, back, out per worker. Times are shown and logged with who; no location is tracked. */
function Today({ data, home, d, decisions, decide }: { data: HoursData; home: Home; d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("hours");
  const { tx, num } = useFmt();
  const [site, setSite] = useState<SiteId>(data.today.site);
  const crew = d.clocks.filter((c) => c.w.site === site);
  const dur = (h: number) => { const x = hm(h); return t("today.dur", { h: x.h, m: String(x.m).padStart(2, "0") }); };
  const rule = `${Math.round(data.rules.breaks[0].hours * 60)} min / ${data.rules.breaks[0].over} h`;
  return (
    <div className="card" data-testid="today">
      <h3>{t("today.title")}</h3>
      <p className="muted small" data-testid="no-tracking">{t("today.noTracking")}</p>
      <div className="hr-sites" role="group" aria-label={t("today.site")}>
        {home.sites.map((s) => (
          <button key={s.id} type="button" aria-pressed={site === s.id} data-testid={`today-site-${s.id}`} onClick={() => setSite(s.id as SiteId)}>{siteLabel(home, s.id, tx)}</button>
        ))}
      </div>
      <p className="small" data-testid="today-reason">{site === data.today.site ? t("today.planned", { reason: tx(data.today.reason) }) : t("today.notPlanned")}</p>
      <ul className="hr-clocks">
        {crew.map(({ w, times, steps, state, suggest, accepted, worked }) => {
          const last = steps[steps.length - 1];
          const meta = (step: ClockStep): Meta => ({ kind: "clock", ref: w.worker, step });
          const bMeta: Meta = { kind: "break", ref: w.worker };
          const flags = worked !== null ? dayFlags({ ...w, hours: w.hours.map((h, i) => (i === data.today.day ? worked : h)), start: w.start.map((x, i) => (i === data.today.day ? times.in : x)) }, data.today.day, data.week.days, data.rules) : [];
          const bAct = decisions[breakId(w.worker)]?.action;
          const bDec = bAct === "confirmed" ? "accepted" : bAct === "rejected" ? "rejected" : null;
          return (
            <li key={w.worker} className="hr-clock" data-testid={`clock-${w.worker}`}>
              <div className="hr-clock-head">
                <b>{personName(home, w.worker, tx)}</b>
                <span className={`tag ${state === "out" ? "ok" : state === "off" ? "" : "info"}`}>{t(`today.state.${state}`)}</span>
              </div>
              <p className="small hr-times">
                {steps.length === 0 ? <span className="muted">{t("today.none")}</span> : steps.map((st) => <span key={st}>{t(`today.step.${st}`)} <b>{clock(times[st])}</b></span>)}
              </p>
              {worked !== null && (
                <p className="small hr-total" data-testid={`day-${w.worker}`}>
                  {t("today.total", { time: dur(worked), hours: num(worked) })}
                  {flags.map((f) => <span key={f} className={`tag ${f === "over" ? "bad" : "warn"}`}>{t(`flagShort.${f}`)}</span>)}
                </p>
              )}
              <div className="hr-clock-btns">
                {nextSteps(state).map((st) => (
                  <Button key={st} variant={st === "out" ? "ok" : undefined} data-testid={`tap-${w.worker}-${st}`} onClick={() => decide(clockId(w.worker, st), "confirmed", meta(st))}>{t(`today.tap.${st}`)}</Button>
                ))}
                {last && <Button variant="link" data-testid={`untap-${w.worker}`} onClick={() => decide(clockId(w.worker, last), "undone", meta(last))}>{t("today.undo", { step: t(`today.step.${last}`) })}</Button>}
              </div>
              {suggest && (
                <div className="hr-brk" data-testid={`brk-${w.worker}`}>
                  <div className="ai-kind">{t("today.ai.kind")} <ConfidenceChip value={BREAK_CONF} /> <small className="muted">{BREAK_CONF}%</small></div>
                  <p>{t("today.ai.text", { time: dur(times.out - times.in) })}</p>
                  <p className="muted small">{t("ai.why", { reason: t("today.ai.reason", { rule }) })}</p>
                  <DecisionButtons
                    decision={bDec}
                    labels={{ accept: t("today.ai.accept"), reject: t("today.ai.reject"), undo: t("common:template.undo"), accepted: t("today.ai.accepted"), rejected: t("today.ai.rejected") }}
                    onAccept={() => decide(breakId(w.worker), "confirmed", bMeta)}
                    onReject={() => decide(breakId(w.worker), "rejected", bMeta)}
                    onUndo={() => decide(breakId(w.worker), "undone", bMeta)}
                  />
                  {accepted && <p className="muted small">{t("today.ai.deducted")}</p>}
                </div>
              )}
            </li>
          );
        })}
        {crew.length === 0 && <li className="muted small">{t("today.empty")}</li>}
      </ul>
    </div>
  );
}

function Week({ data, home, workers }: { data: HoursData; home: Home; workers: HoursData["workers"] }) {
  const { t } = useTranslation("hours");
  const { tx, num, weekday } = useFmt();
  const { days } = data.week;
  const rows = workers.map((w) => {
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
  // Payroll / accounting hand-off: one row per worker, hours per day and the week total.
  const csv = () => [
    [t("week.worker"), ...days.map((iso) => `${weekday(iso)} ${dayMonth(iso)}`), t("week.total")],
    ...workers.map((w) => [`${personName(home, w.worker, tx)} · ${siteLabel(home, w.site, tx)}`, ...w.hours.map(num), num(weekTotal(w))]),
  ];
  return (
    <div className="card">
      <CardTop
        title={t("week.title", { n: data.week.number, from: dayMonth(days[0]), to: dayMonth(days[days.length - 1]) })}
        action={<CsvExportButton label={t("week.csv")} filename={`hours-week-${data.week.number}.csv`} rows={csv} />}
      />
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
  const nameOf = (id: string) => home.people.find((p) => p.id === id);

  const rows: AuditRow[] = log.map((e, i) => {
    const note = data.notes.find((n) => n.id === e.id);
    const person = e.meta?.kind === "clock" || e.meta?.kind === "break" ? nameOf(e.meta.ref) : undefined;
    const label =
      e.action === "undone" ? t("log.undone")
      : e.meta?.kind === "clock" ? t(`log.clock.${e.meta.step}`)
      : e.meta?.kind === "break" ? t(`log.break.${e.action}`)
      : e.meta?.kind === "signature" ? t("log.signature")
      : e.meta?.edited ? t("log.edited")
      : t(`log.${note?.kind === "rule" ? "rule" : "ai"}.${e.action}`);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      title: person ? tx(person.name) : note ? tx(note.title) : e.meta?.ref ?? e.id,
      subject: e.meta?.kind === "clock" && e.meta.step ? `${t(`today.step.${e.meta.step}`)} ${clock(data.today.times[e.meta.ref as keyof typeof data.today.times]![e.meta.step])}` : undefined,
      by: who(e.by) ?? t("log.office"),
      reason: e.action === "rejected" && e.reason !== undefined ? t(`ai.rejectWhy.${e.reason}`) : undefined,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const kpis = <Kpis data={data} d={d} />;

  const steps = [
    { label: t("steps.week"), render: () => (<>{kpis}<Today data={data} home={home} d={d} decisions={decisions} decide={decide} /><Week data={data} home={home} workers={d.workers} /><RuleNotes data={data} decisions={decisions} decide={decide} />{audit}<StepActions /></>) },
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
