import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { EmptyState } from "@/module-template/EmptyState";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, MaterialDto, Text } from "@/lib/contracts";
import type { MaterialData, Shortage, Unit } from "./data";
import { CHECK_BELOW, bySite, dueThisWeek, isLate, lineQty, parseQty, validEta, type SiteLine } from "./logic";
import "./style.css";

/** `line`: the foreman on the AI's order line (with the changed quantity, if any); `order`: the office marked it ordered with the expected delivery. */
type Meta = { kind: "line" | "order"; ref: string; qty?: number; eta?: string };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];

const orderId = (id: string) => `order-${id}`;

function useTx() {
  const { i18n } = useTranslation("material");
  const lang = langOf(i18n.language);
  const locale = localeOf(i18n.language);
  const date = (iso: string) =>
    new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).toLocaleDateString(locale, { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" });
  return { lang, locale, date, tx: (x: Text) => x[lang] };
}

/** The latest still-valid meta of a decision id (newest log entry, unless it was an undo). */
const current = (log: LogEntry<Meta>[], id: string) => {
  const e = log.find((x) => x.id === id);
  return e && e.action !== "undone" ? e.meta : undefined;
};

/** Everything the KPIs and the lists need, after the decisions made on this screen. */
function derive(data: MaterialData, decisions: Decisions, log: LogEntry<Meta>[]) {
  const qty = (s: Shortage) => lineQty(s, current(log, s.id)?.qty);
  const ordered = (s: Shortage) => decisions[orderId(s.id)]?.action === "confirmed";
  const eta = (s: Shortage) => (ordered(s) ? current(log, orderId(s.id))?.eta ?? s.eta : null);
  const confirmed = data.shortages.filter((s) => decisions[s.id]?.action === "confirmed");
  const toConfirm = data.shortages.filter((s) => !decisions[s.id]);
  const waiting = confirmed.filter((s) => !ordered(s));
  const lines: SiteLine[] = [
    ...data.orders.map((o) => ({ id: o.id, site: o.site, article: o.article, qty: o.qty, unit: o.unit, eta: o.eta })),
    ...confirmed.map((s) => ({ id: s.id, site: s.site, article: s.article, qty: qty(s), unit: s.unit, eta: eta(s) })),
  ];
  const open = lines.filter((l) => l.eta !== null);
  const due = open.filter((l) => dueThisWeek(l.eta!, data.today));
  return { qty, ordered, eta, confirmed, toConfirm, waiting, lines, open, due };
}
type Derived = ReturnType<typeof derive>;

function useNames(home: Home) {
  const { tx } = useTx();
  const person = (id: string) => { const p = home.people.find((x) => x.id === id); return p ? tx(p.name) : id; };
  const site = (id: string) => { const s = home.sites.find((x) => x.id === id); return `${id} ${s ? tx(s.city) : ""}`.trim(); };
  const foreman = (siteId: string) => person(home.sites.find((x) => x.id === siteId)?.foreman ?? siteId);
  return { person, site, foreman };
}

function Amount({ qty, unit }: { qty: number; unit: Unit }) {
  const { t } = useTranslation("material");
  const { locale } = useTx();
  return <span className="mt-qty">{new Intl.NumberFormat(locale).format(qty)} {t(`unit.${unit}`)}</span>;
}

function Kpis({ data, d }: { data: MaterialData; d: Derived }) {
  const { t } = useTranslation("material");
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={[
          { label: t("kpi.confirm"), value: <span data-testid="kpi-confirm">{d.toConfirm.length}</span>, unit: `/ ${data.shortages.length}`, tone: d.toConfirm.length ? "warn" : "good" },
          { label: t("kpi.office"), value: <span data-testid="kpi-office">{d.waiting.length}</span>, tone: d.waiting.length ? "warn" : "good" },
          { label: t("kpi.open"), value: <span data-testid="kpi-open">{d.open.length}</span> },
          { label: t("kpi.due"), value: <span data-testid="kpi-due">{d.due.length}</span>, tone: "ai" },
        ]}
      />
    </div>
  );
}

/** The quote from the daily report, the AI's reason, and the foreman's quantity change. */
function LineBody({ s, qty, open, decide }: { s: Shortage; qty: number; open: boolean; decide: Decide }) {
  const { t } = useTranslation("material");
  const { tx, date } = useTx();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(qty));
  const n = parseQty(val);
  return (
    <>
      <figure className="mt-quote">
        <blockquote lang="sr" data-testid={`quote-${s.id}`}>„{s.quote}“</blockquote>
        <figcaption className="muted small">{t("line.from", { date: date(s.date) })}</figcaption>
      </figure>
      <p>{t("line.why", { reason: tx(s.reason) })}</p>
      {editing && open ? (
        <form className="mt-form" onSubmit={(e) => { e.preventDefault(); if (n !== null) { setEditing(false); decide(s.id, "confirmed", { kind: "line", ref: s.id, qty: n }); } }}>
          <label htmlFor={`qty-${s.id}`}>{t("line.qtyLabel", { unit: t(`unit.${s.unit}`) })}</label>
          <input id={`qty-${s.id}`} type="text" inputMode="numeric" autoComplete="off" value={val} onChange={(e) => setVal(e.target.value)} aria-invalid={n === null || undefined} data-testid={`qty-${s.id}`} />
          {n === null && <small className="mt-err">{t("line.qtyBad")}</small>}
          <div className="mt-btns">
            <Button type="submit" variant="ok" disabled={n === null}>{t("line.saveQty")}</Button>
            <Button onClick={() => { setEditing(false); setVal(String(qty)); }}>{t("common:template.cancel")}</Button>
          </div>
        </form>
      ) : (
        open && <Button data-testid={`editqty-${s.id}`} onClick={() => { setVal(String(qty)); setEditing(true); }}>{t("line.editQty")}</Button>
      )}
    </>
  );
}

function Lines({ data, home, d, decisions, decide }: { data: MaterialData; home: Home; d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("material");
  const { tx, date, locale } = useTx();
  const names = useNames(home);
  const items: Suggestion[] = data.shortages.map((s) => {
    const dec = decisions[s.id]?.action;
    const qty = d.qty(s);
    return {
      id: s.id,
      kicker: t("line.kind", { site: names.site(s.site), who: names.person(s.by) }),
      title: `${tx(s.article)} · ${new Intl.NumberFormat(locale).format(qty)} ${t(`unit.${s.unit}`)}`,
      confidence: s.conf,
      body: <LineBody key={`${s.id}-${qty}`} s={s} qty={qty} open={!dec} decide={decide} />,
      impact: dec === "confirmed"
        ? (d.ordered(s) ? t("line.ordered", { date: date(d.eta(s)!) }) : t("line.toOffice"))
        : t(dec === "rejected" ? "line.rejected" : "line.pending", { who: names.foreman(s.site) }),
    };
  });
  return (
    <div className="card" data-testid="lines">
      <h3>{t("line.title")}</h3>
      <p className="muted small">{t("line.lead")}</p>
      <SuggestionQueue
        items={items}
        decisions={Object.fromEntries(data.shortages.filter((s) => decisions[s.id]).map((s) => [s.id, decisions[s.id]]))}
        rejectReasons={[t("line.rejectWhy.0"), t("line.rejectWhy.1"), t("line.rejectWhy.2")]}
        lowBelow={CHECK_BELOW}
        lowFlag={t("line.low")}
        empty={t("line.empty")}
        onConfirm={(id) => decide(id, "confirmed", { kind: "line", ref: id })}
        onReject={(id, reason) => decide(id, "rejected", { kind: "line", ref: id }, reason)}
        onUndo={(id) => { if (decisions[orderId(id)]) decide(orderId(id), "undone", { kind: "order", ref: id }); decide(id, "undone", { kind: "line", ref: id }); }}
      />
    </div>
  );
}

function OfficeRow({ s, d, today, decide, name, foreman }: { s: Shortage; d: Derived; today: string; decide: Decide; name: string; foreman: string }) {
  const { t } = useTranslation("material");
  const { tx, date } = useTx();
  const [eta, setEta] = useState(s.eta);
  const ok = validEta(eta, today);
  const ordered = d.ordered(s);
  return (
    <article className={`mt-office ${ordered ? "done" : ""}`} data-testid={`office-${s.id}`}>
      <div className="mt-office-text">
        <div className="ai-kind">{name}</div>
        <p className="mt-main">{tx(s.article)} · <Amount qty={d.qty(s)} unit={s.unit} /></p>
        <p className="muted small">{t("office.confirmedBy", { who: foreman })} · {t("office.usual", { date: date(s.eta) })}</p>
      </div>
      <div className="mt-office-side">
        {ordered ? (
          <div className="mt-btns">
            <span className="tag ok" data-testid={`ordered-${s.id}`}>{t("office.orderedOn", { date: date(d.eta(s)!) })}</span>
            <Button variant="link" onClick={() => decide(orderId(s.id), "undone", { kind: "order", ref: s.id })}>{t("common:template.undo")}</Button>
          </div>
        ) : (
          <form className="mt-form" onSubmit={(e) => { e.preventDefault(); if (ok) decide(orderId(s.id), "confirmed", { kind: "order", ref: s.id, eta }); }}>
            <label htmlFor={`eta-${s.id}`}>{t("office.eta")}</label>
            <input id={`eta-${s.id}`} type="date" required min={today} value={eta} onChange={(e) => setEta(e.target.value)} aria-invalid={!ok || undefined} data-testid={`eta-${s.id}`} />
            {!ok && <small className="mt-err">{t("office.etaBad")}</small>}
            <Button type="submit" variant="primary" disabled={!ok} data-testid={`order-${s.id}`}>{t("office.mark")}</Button>
          </form>
        )}
      </div>
    </article>
  );
}

function Office({ data, home, d, decide }: { data: MaterialData; home: Home; d: Derived; decide: Decide }) {
  const { t } = useTranslation("material");
  const names = useNames(home);
  return (
    <div className="card" data-testid="office">
      <h3>{t("office.title")}</h3>
      <p className="muted small">{t("office.lead")}</p>
      {d.confirmed.length === 0 ? (
        <EmptyState pending title={t("office.empty")} />
      ) : (
        <>
          {d.waiting.length === 0 && <EmptyState title={t("office.allDone")} />}
          <div className="mt-cards">
            {d.confirmed.map((s) => <OfficeRow key={s.id} s={s} d={d} today={data.today} decide={decide} name={names.site(s.site)} foreman={names.foreman(s.site)} />)}
          </div>
        </>
      )}
    </div>
  );
}

function Sites({ data, home, d }: { data: MaterialData; home: Home; d: Derived }) {
  const { t } = useTranslation("material");
  const { tx, date } = useTx();
  const names = useNames(home);
  const groups = bySite(home.sites.map((s) => s.id), d.lines);
  return (
    <div className="card" data-testid="sites">
      <h3>{t("sites.title")}</h3>
      <p className="muted small">{t("sites.lead")}</p>
      <div className="mt-sites">
        {groups.map((g) => (
          <section key={g.site} className="mt-site" data-testid={`site-${g.site}`} aria-labelledby={`st-${g.site}`}>
            <h4 id={`st-${g.site}`}>{names.site(g.site)} <small className="muted">· {names.foreman(g.site)}</small></h4>
            {g.lines.length === 0 ? <p className="muted small">{t("sites.none")}</p> : (
              <ul>
                {g.lines.map((l) => (
                  <li key={l.id}>
                    <span className="mt-art">{tx(l.article)} · <Amount qty={l.qty} unit={l.unit} /></span>
                    <span className="mt-when">
                      {l.eta === null ? <span className="tag warn">{t("sites.notOrdered")}</span> : (
                        <>
                          <span>{t("sites.eta", { date: date(l.eta) })}</span>
                          {isLate(l.eta, data.today) ? <span className="tag bad">{t("sites.late")}</span>
                            : dueThisWeek(l.eta, data.today) && <span className="tag info">{t("sites.thisWeek")}</span>}
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function MaterialPage({ dto, home }: { dto: MaterialDto; home: Home }) {
  const { t } = useTranslation("material");
  const { tx, locale, date } = useTx();
  const data = dto.data;
  const { decisions, log, decide: put } = useDecisions<Meta>({ saved: dto.state, save: api.material.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const decide: Decide = (id, action, meta, reason) => put(id, action, meta, reason);
  const d = derive(data, decisions, log);
  const names = useNames(home);

  const rows: AuditRow[] = log.map((e, i) => {
    const s = data.shortages.find((x) => x.id === e.meta?.ref);
    const kind = e.meta?.kind;
    const label =
      e.action === "undone" ? t("log.undone")
      : kind === "order" ? t("log.ordered")
      : e.meta?.qty !== undefined ? t("log.edited")
      : t(`log.line.${e.action}`);
    const change =
      e.action === "undone" ? undefined
      : kind === "order" && e.meta?.eta ? t("log.eta", { date: date(e.meta.eta) })
      : s && e.meta?.qty !== undefined ? t("log.qty", { from: s.qty, to: e.meta.qty, unit: t(`unit.${s.unit}`) })
      : undefined;
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      title: s ? `${s.id} · ${tx(s.article)}` : e.meta?.ref ?? e.id,
      subject: s ? names.site(s.site) : undefined,
      by: kind === "order" ? t("office.name") : s ? names.foreman(s.site) : undefined,
      change,
      reason: e.action === "rejected" && e.reason !== undefined ? t(`line.rejectWhy.${e.reason}`) : undefined,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const kpis = <Kpis data={data} d={d} />;

  const steps = [
    { label: t("steps.lines"), render: () => (<>{kpis}<ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Lines data={data} home={home} d={d} decisions={decisions} decide={decide} />{audit}<StepActions /></>) },
    { label: t("steps.office"), render: () => (<>{kpis}<Office data={data} home={home} d={d} decide={decide} />{audit}<StepActions /></>) },
    { label: t("steps.sites"), render: () => (<>{kpis}<Sites data={data} home={home} d={d} />{audit}<StepActions /></>) },
  ];
  return <ModulePage slug="material" lead={t("lead")} steps={steps} />;
}

export default function Material() {
  return moduleRoutes(
    "material",
    <ApiScreen load={api.material.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <MaterialPage dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
