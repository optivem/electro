import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { PrintDocButton } from "@/module-template/ConnectsTo";
import { StickyAction } from "@/module-template/StickyAction";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { RoleNote, useGate } from "@/module-template/RoleNote";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, TestsDto, Text } from "@/lib/contracts";
import type { Reading, TestsData } from "./data";
import {
  FIELDS, LIMITS, UNIT, checkNew, effective, findings, formatNumber, formatValue, loopMax, parseValue, reasonOk, released, reportDe,
  type Field, type Finding, type How, type Resolution,
} from "./logic";
import "./style.css";

type Decide = (id: string, action: "confirmed" | "undone", meta: Resolution) => void;
type Home = HomeDto["data"];
type Resolved = Record<string, Resolution | undefined>;

function useFmt() {
  const { t, i18n } = useTranslation("tests");
  const lang = langOf(i18n.language);
  const locale = localeOf(i18n.language);
  const tx = (x: Text) => x[lang];
  const num = (n: number) => formatNumber(n, locale);
  return { t, tx, num, locale };
}

/** The current resolution of every finding: the latest logged decision of an id that is still decided. */
function resolutions(decisions: Decisions, log: LogEntry<Resolution>[]): Resolved {
  const out: Resolved = {};
  for (const id of Object.keys(decisions)) out[id] = log.find((e) => e.id === id && e.action !== "undone")?.meta;
  return out;
}

const formula = (ratedA: number) => `${LIMITS.voltage} V / (${LIMITS.factor} × ${ratedA} A)`;

/** What a value must be, as text: "≥ 1 MΩ", "≤ 2,88 Ω (230 V / (5 × 16 A) für B16)", "über 0 und ≤ 300 ms". */
function useExpected(r: Reading) {
  const { t, num } = useFmt();
  return (field: Field) =>
    field === "insulationMOhm" ? t("expected.insulationMOhm", { v: num(LIMITS.insulationMinMOhm) })
      : field === "loopOhm" ? t("expected.loopOhm", { v: num(loopMax(r.ratedA)), formula: formula(r.ratedA), prot: r.protection })
      : t("expected.rcdMs", { v: LIMITS.rcdMaxMs });
}

function Banner() {
  const { t } = useFmt();
  return (
    <p className="ts-banner" role="note" data-testid="limits-banner">
      {t("banner", { ins: LIMITS.insulationMinMOhm, zs: `${LIMITS.voltage} V / (${LIMITS.factor} × In)`, rcd: LIMITS.rcdMaxMs })}
    </p>
  );
}

/** The building type of the tested site and, for a hospital, the stricter-checks note (invented, simplified). */
function BuildingNote({ type }: { type: TestsData["building"] }) {
  const { t } = useFmt();
  const applies = type === "hospital";
  return (
    <p className={`ts-banner ${applies ? "ts-hospital" : ""}`} role="note" data-testid="building-note" data-building={type} data-applies={applies}>
      {t("building.type", { type: t(`building.${type}`) })} {applies ? t("building.noteHospital") : t("building.noteOther")}
    </p>
  );
}

function Kpis({ data, all, res }: { data: TestsData; all: Finding[]; res: Resolved }) {
  const { t } = useFmt();
  const open = all.filter((f) => !res[f.id]).length;
  const flagged = new Set(all.filter((f) => !res[f.id]).map((f) => f.reading.circuit));
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={[
          { label: t("kpi.circuits"), value: data.readings.length },
          { label: t("kpi.ok"), value: <span data-testid="kpi-ok">{data.readings.filter((r) => !flagged.has(r.circuit)).length}</span>, tone: "good" },
          { label: t("kpi.open"), value: <span data-testid="kpi-open">{open}</span>, tone: "warn" },
          { label: t("kpi.resolved"), value: <span data-testid="kpi-resolved">{`${all.length - open}/${all.length}`}</span>, tone: "ai" },
        ]}
      />
    </div>
  );
}

function Readings({ data, all, res }: { data: TestsData; all: Finding[]; res: Resolved }) {
  const { t, tx, locale } = useFmt();
  return (
    <div className="card">
      <h3>{t("table.title")}</h3>
      <p className="muted small">{t("table.lead")}</p>
      <div className="ts-scroll">
        <table className="ts-table" data-testid="readings">
          <thead>
            <tr>
              <th>{t("table.circuit")}</th>
              <th>{t("table.what")}</th>
              <th>{t("table.protection")}</th>
              {FIELDS.map((f) => <th key={f} className="num">{t(`short.${f}`)} {UNIT[f]}</th>)}
              <th>{t("table.check")}</th>
            </tr>
          </thead>
          <tbody>
            {data.readings.map((r0) => {
              const f = all.find((x) => x.reading.circuit === r0.circuit);
              const done = f ? res[f.id] : undefined;
              const r = effective(r0, done);
              return (
                <tr key={r.circuit} data-testid={`row-${r.circuit}`}>
                  <td className="ts-c" data-head={` · ${tx(r.what)} · ${r.protection}`}>{r.circuit}</td>
                  <td className="ts-what">{tx(r.what)}</td>
                  <td className="ts-prot">{r.protection}</td>
                  {FIELDS.map((field) => {
                    const cls = done ? "" : f?.ai.some((a) => a.field === field) ? "ts-warn" : f?.fails.includes(field) ? "ts-bad" : "";
                    return (
                      <td key={field} className={`num ts-val ${cls}`} data-label={`${t(`short.${field}`)} ${UNIT[field]}`}>
                        {formatValue(field, r, locale)}
                      </td>
                    );
                  })}
                  <td className="ts-check">
                    {!f ? <span className="tag ok">{t("check.ok")}</span>
                      : done ? <span className="tag approved">{t("check.resolved")}</span>
                      : (
                        <span className="ts-tags">
                          {f.fails.length > 0 && <span className="tag bad">{t("check.fail")}</span>}
                          {f.ai.length > 0 && <span className="tag warn">{t("check.ai")}</span>}
                        </span>
                      )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The form for one way of resolving a finding: new values (re-measure, correct) or a required reason (accept). */
function ResolveForm({ f, how, onSave, onCancel }: { f: Finding; how: How; onSave: (res: Resolution) => void; onCancel: () => void }) {
  const { t } = useFmt();
  const uid = useId();
  const [vals, setVals] = useState<Partial<Record<Field, string>>>({});
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const r = f.reading;

  const valueErr = (field: Field) => checkNew(field, vals[field] ?? "", r.ratedA);
  const errs = how === "accept" ? (reasonOk(note) ? [] : ["note"]) : f.fields.filter((x) => valueErr(x));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (errs.length) return;
    if (how === "accept") onSave({ circuit: r.circuit, how, note: note.trim() });
    else {
      const values: Partial<Record<Field, number>> = {};
      const old: Partial<Record<Field, number>> = {};
      f.fields.forEach((x) => { values[x] = parseValue(vals[x] ?? "") ?? 0; old[x] = r[x]; });
      onSave({ circuit: r.circuit, how, values, old });
    }
  };

  const expected = useExpected(r);

  return (
    <form className="ts-form" onSubmit={submit} noValidate data-testid={`form-${f.id}`}>
      {how === "accept" ? (
        <div className="ts-input">
          <label htmlFor={`${uid}-note`}>{t("resolve.note")}</label>
          <textarea id={`${uid}-note`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={tried && errs.length > 0} data-testid="note" />
          {tried && errs.length > 0 && (
            <ValidationIssue field={t("resolve.err.noteField")} seen={note.trim()} mono={false} expected={t("resolve.err.noteExpected")} reason={t("resolve.err.noteReason")} source="user" fix={{ text: t("resolve.err.noteFix") }} issue="reason_missing" alert />
          )}
        </div>
      ) : (
        f.fields.map((field) => {
          const err = tried ? valueErr(field) : null;
          return (
            <div className="ts-input" key={field}>
              <label htmlFor={`${uid}-${field}`}>{t("resolve.newValue", { field: t(`field.${field}`), unit: UNIT[field] })}</label>
              <input id={`${uid}-${field}`} type="text" inputMode="decimal" autoComplete="off" value={vals[field] ?? ""} onChange={(e) => setVals({ ...vals, [field]: e.target.value })} aria-invalid={!!err} data-testid={`value-${field}`} />
              {err && (
                <ValidationIssue field={t(`field.${field}`)} seen={vals[field]?.trim() ? `${vals[field]} ${UNIT[field]}` : ""} expected={expected(field)} reason={t(`resolve.err.${err}`)} source="user" fix={{ text: t("resolve.err.fixValue") }} issue={`${field}_new`} alert />
              )}
            </div>
          );
        })
      )}
      <StickyAction>
        <div className="ts-form-btns">
          <Button variant="ok" type="submit" data-testid="save">{t("resolve.save")}</Button>
          <Button variant="link" onClick={onCancel}>{t("resolve.cancel")}</Button>
        </div>
      </StickyAction>
    </form>
  );
}

function FindingCard({ f, res, who, decide }: { f: Finding; res?: Resolution; who: string; decide: Decide }) {
  const { t, tx, num, locale } = useFmt();
  const [how, setHow] = useState<How | null>(null);
  const r = f.reading;
  const gate = useGate("sign-test");
  const role = useRole();

  const expected = useExpected(r);

  return (
    <article className={`ai ts-finding ${res ? "confirmed" : f.ai.length ? "flag" : ""}`} data-testid={`finding-${f.id}`}>
      <div className="ai-line"><strong>{t("circuit", { n: r.circuit, what: tx(r.what) })}</strong> <span className="muted small">· {r.protection}</span></div>

      {f.fails.map((field) => (
        <ValidationIssue
          key={field}
          field={t(`field.${field}`)}
          seen={`${formatValue(field, r, locale)} ${UNIT[field]}`}
          expected={expected(field)}
          reason={t(`why.${field}`)}
          source="meter"
          fix={{ text: t(`fix.${field}`) }}
          issue={`${field}_limit`}
        />
      ))}

      {f.ai.map((a) => (
        <div key={a.field} className="ts-ai" data-testid={`ai-${f.id}-${a.field}`}>
          <div className="ts-ai-text">
            <div className="ai-kind">{t("ai.kind", { field: t(`field.${a.field}`) })}</div>
            <p className="ts-ai-seen">{t("ai.seen", { v: `${formatValue(a.field, r, locale)} ${UNIT[a.field]}` })}</p>
            <p>{t("ai.why", { reason: a.reason ? tx(a.reason) : t("ai.copied", { v: `${num(a.copied ?? 0)} ${UNIT[a.field]}` }) })}</p>
          </div>
          <div className="ts-ai-conf">
            <ConfidenceChip value={a.conf} />
            <ConfidenceMeter value={a.conf} />
          </div>
        </div>
      ))}

      {res ? (
        <div className="ts-done" data-testid={`resolved-${f.id}`}>
          <span className="tag approved">{t(`resolve.done.${res.how}`)}</span>
          {res.values && f.fields.map((x) => (
            <span key={x} className="small">{t("resolve.change", { field: t(`short.${x}`), old: num(res.old?.[x] ?? r[x]), now: num(res.values?.[x] ?? 0), unit: UNIT[x] })}</span>
          ))}
          {res.note && <span className="small ts-note">„{res.note}“</span>}
          <small className="muted">{t("resolve.by", { who: role.who(res.by) ?? res.by ?? who })}</small>
          <Button variant="link" disabled={!gate.ok} onClick={() => decide(f.id, "undone", res)} data-testid={`undo-${f.id}`}>{t("resolve.undo")}</Button>
        </div>
      ) : (
        <>
          <div className="ts-hows" role="group" aria-label={t("circuit", { n: r.circuit, what: tx(r.what) })}>
            {(["remeasure", "correct", "accept"] as How[]).map((h) => (
              <Button key={h} variant={how === h ? "primary" : "default"} aria-pressed={how === h} disabled={!gate.ok} onClick={() => setHow(how === h ? null : h)} data-testid={`how-${f.id}-${h}`}>
                {t(`resolve.${h}`)}
              </Button>
            ))}
          </div>
          <RoleNote action="sign-test" />
          {how && gate.ok && <ResolveForm key={how} f={f} how={how} onCancel={() => setHow(null)} onSave={(x) => { decide(f.id, "confirmed", { ...x, by: role.role }); setHow(null); }} />}
        </>
      )}
    </article>
  );
}

function Review({ all, res, who, decide }: { all: Finding[]; res: Resolved; who: string; decide: Decide }) {
  const { t } = useFmt();
  return (
    <div className="card">
      <h3>{t("review.title")}</h3>
      <p className="muted small">{t("review.lead")}</p>
      {all.length === 0 && <p className="muted">{t("review.none")}</p>}
      <div className="ai-list" data-testid="findings">
        {all.map((f) => <FindingCard key={f.id} f={f} res={res[f.id]} who={who} decide={decide} />)}
      </div>
    </div>
  );
}

function Protocol({ data, all, res }: { data: TestsData; all: Finding[]; res: Resolved }) {
  const { t } = useFmt();
  const ok = released(all, res);
  const open = all.filter((f) => !res[f.id]).length;
  return (
    <div className="card">
      <h3>{t("report.title")}</h3>
      <p className="muted small">{t("report.lead")}</p>
      <p className={`tag ${ok ? "approved" : "warn"}`} data-testid="report-status" data-released={ok}>
        {ok ? t("report.ready") : t("report.pending", { n: open })}
      </p>
      <p className="doc-print"><PrintDocButton targetId="tests-protocol" /></p>
      <pre className="ts-doc" lang="de" data-testid="report-doc" id="tests-protocol">{reportDe(data.reportHeadDe, data.readings, all, res)}</pre>
    </div>
  );
}

function Tests({ dto, home }: { dto: TestsDto; home: Home }) {
  const { t, tx, num, locale } = useFmt();
  const data = dto.data;
  const all = findings(data.readings, data.suspicions);
  const { decisions, log, decide } = useDecisions<Resolution>({ saved: dto.state, save: api.tests.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Resolution>>>);
  const res = resolutions(decisions, log);
  const role = useRole();
  const person = home.people.find((p) => p.id === data.measuredBy);
  const who = person ? tx(person.name) : data.measuredBy;
  const site = home.sites.find((s) => s.id === data.site);

  const reading = (c: string): Reading | undefined => data.readings.find((r) => r.circuit === c);
  const rows: AuditRow[] = log.map((e, i) => {
    const r = reading(e.meta?.circuit ?? "");
    const change = e.meta?.values && r
      ? (Object.keys(e.meta.values) as Field[]).map((x) => t("resolve.change", { field: t(`short.${x}`), old: num(e.meta.old?.[x] ?? r[x]), now: num(e.meta.values?.[x] ?? 0), unit: UNIT[x] })).join("; ")
      : undefined;
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: e.action === "undone" ? t("log.undone") : t(`resolve.done.${e.meta?.how ?? "remeasure"}`),
      title: r ? t("circuit", { n: r.circuit, what: tx(r.what) }) : e.id,
      by: role.who(e.by) ?? role.who(e.meta?.by) ?? e.meta?.by ?? who,
      change: e.action === "undone" ? undefined : change,
      reason: e.action === "undone" ? undefined : e.meta?.note,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const meta = <p className="muted small ts-meta">{t("meta", { site: `${data.site} ${site ? tx(site.city) : ""}`.trim(), where: tx(data.where), who, meter: tx(data.meter) })}</p>;

  const steps = [
    {
      label: t("steps.readings"),
      render: () => (<><ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Banner />{meta}<BuildingNote type={data.building} /><Kpis data={data} all={all} res={res} /><Readings data={data} all={all} res={res} /><StepActions /></>),
    },
    {
      label: t("steps.review"),
      render: () => (<><Banner /><Kpis data={data} all={all} res={res} /><Review all={all} res={res} who={who} decide={decide} />{audit}<StepActions /></>),
    },
    {
      label: t("steps.report"),
      render: () => (<><Banner />{meta}<Protocol data={data} all={all} res={res} />{audit}<StepActions /></>),
    },
  ];
  return <ModulePage slug="tests" lead={t("lead")} steps={steps} />;
}

export default function TestsScreen() {
  return moduleRoutes(
    "tests",
    <ApiScreen load={api.tests.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Tests dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
