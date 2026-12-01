import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, InboxDto, Text } from "@/lib/contracts";
import type { SiteId } from "@/screens/home/data";
import { ITEM_TYPES, type HandlerId, type InboxData, type InboxItem, type Routing } from "./data";
import { destinationOf, formatReceived, inboxCounts, isLow, sameRouting } from "./logic";
import "./style.css";

type Meta = { route: Routing; prev?: Routing };
type Home = HomeDto["data"];
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta) => void;

function useText() {
  const { i18n } = useTranslation("inbox");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

/** Labels of a routing: type, site and handler, in the viewer's language. */
function useLabels(data: InboxData, home: Home) {
  const { t } = useTranslation("inbox");
  const tx = useText();
  const site = (id: SiteId | null) => {
    if (!id) return t("noSite");
    const s = home.sites.find((x) => x.id === id);
    return `${id} ${s ? tx(s.city) : ""}`.trim();
  };
  const handler = (id: HandlerId | null) => {
    const h = data.handlers.find((x) => x.id === id);
    return h ? tx(h.name) : t("noHandler");
  };
  const routing = (r: Routing) => `${t(`type.${r.type}`)} · ${site(r.site)} · ${handler(r.handler)}`;
  /** Where the item goes, as plain text (audit log). */
  const destText = (r: Routing) => {
    const d = destinationOf(r);
    return d.kind === "module" ? t(`common:modules.${d.slug}`) : t("dest.archive", { folder: t(`folder.${d.type}`), site: r.site ?? t("noSite") });
  };
  return { site, handler, routing, destText };
}

function Destination({ route, labels }: { route: Routing; labels: ReturnType<typeof useLabels> }) {
  const { t } = useTranslation("inbox");
  const d = destinationOf(route);
  return d.kind === "module"
    ? <Link className="ib-dest" to={`/${d.slug}`}>{t("dest.open", { module: t(`common:modules.${d.slug}`) })}</Link>
    : <span className="ib-dest ib-archive">{labels.destText(route)}</span>;
}

/** A placeholder instead of the real file: a page outline with the file type. */
function Thumb({ item }: { item: InboxItem }) {
  const { t } = useTranslation("inbox");
  const ext = item.file.split(".").pop()?.toUpperCase() ?? "";
  return (
    <div className={`ib-thumb ib-${item.channel}`} role="img" aria-label={t("thumb", { file: item.file })}>
      <span aria-hidden="true">{ext}</span>
    </div>
  );
}

interface ItemProps { item: InboxItem; data: InboxData; home: Home; decisions: Decisions; current?: Routing; decide: Decide }

function Item({ item, data, home, decisions, current, decide }: ItemProps) {
  const { t } = useTranslation("inbox");
  const tx = useText();
  const labels = useLabels(data, home);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Routing>(item.suggestion);
  const dec = decisions[item.id]?.action;
  const low = isLow(item.conf);
  const s = item.suggestion;

  const save = () => {
    if (sameRouting(form, s)) decide(item.id, "confirmed", { route: form });
    else decide(item.id, "rejected", { route: form, prev: s });
    setEditing(false);
  };

  return (
    <article className={`ai ib-item ${dec ? "accepted" : low ? "flag" : ""}`} data-testid={`item-${item.id}`}>
      <div className="ib-row">
        <Thumb item={item} />
        <div className="ai-main">
          <div className="ai-kind">{t(`channel.${item.channel}`)} · {formatReceived(item.received)}</div>
          <div className="ai-line"><strong>{tx(item.from)}</strong></div>
          <p className="ib-subject">{tx(item.subject)}</p>
          <p className="ib-file">{item.file}</p>
          {item.letter && (
            <div className="ib-letter">
              <details open>
                <summary>{t("letter.original")}</summary>
                <blockquote lang="de">{item.letter.original}</blockquote>
              </details>
              <div className="ib-sum" lang="sr">
                <b>{t("letter.summary")}</b>
                <p>{item.letter.summarySr}</p>
              </div>
            </div>
          )}
          <div className="ib-sugg">
            <b>{t("suggest.title")}</b>
            <dl>
              <div><dt>{t("suggest.type")}</dt><dd>{t(`type.${s.type}`)}</dd></div>
              <div><dt>{t("suggest.site")}</dt><dd>{labels.site(s.site)}</dd></div>
              <div><dt>{t("suggest.handler")}</dt><dd>{labels.handler(s.handler)}</dd></div>
            </dl>
            <p>{t("suggest.why", { reason: tx(item.reason) })}</p>
          </div>
          {dec && current && (
            <p className="ib-routed" data-testid={`routed-${item.id}`}>
              <b>{t("routed.to")}</b> <Destination route={current} labels={labels} />
              {dec === "rejected" && <small>{labels.routing(current)}</small>}
            </p>
          )}
          {editing && !dec && (
            <form className="ib-fix" onSubmit={(e) => { e.preventDefault(); save(); }} data-testid={`fix-${item.id}`}>
              <label>{t("suggest.type")}
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Routing["type"] })} data-testid={`type-${item.id}`}>
                  {ITEM_TYPES.map((k) => <option key={k} value={k}>{t(`type.${k}`)}</option>)}
                </select>
              </label>
              <label>{t("suggest.site")}
                <select value={form.site ?? ""} onChange={(e) => setForm({ ...form, site: (e.target.value || null) as SiteId | null })} data-testid={`site-${item.id}`}>
                  {home.sites.map((x) => <option key={x.id} value={x.id}>{labels.site(x.id)}</option>)}
                  <option value="">{t("noSite")}</option>
                </select>
              </label>
              <label>{t("suggest.handler")}
                <select value={form.handler ?? ""} onChange={(e) => setForm({ ...form, handler: (e.target.value || null) as HandlerId | null })} data-testid={`handler-${item.id}`}>
                  {data.handlers.map((h) => <option key={h.id} value={h.id}>{tx(h.name)} · {tx(h.role)}</option>)}
                  <option value="">{t("noHandler")}</option>
                </select>
              </label>
              <div className="ib-fix-btns">
                <Button type="submit" variant="primary">{t("fix.save")}</Button>
                <Button onClick={() => { setForm(s); setEditing(false); }}>{t("fix.cancel")}</Button>
              </div>
            </form>
          )}
        </div>
        <div className="ai-side ib-side">
          <ConfidenceChip value={item.conf} />
          <ConfidenceMeter value={item.conf} />
          {(!editing || dec) && (
            <DecisionButtons
              decision={dec ? "accepted" : null}
              labels={{ accept: t("btn.confirm"), reject: t("btn.correct"), undo: t("common:template.undo"), accepted: dec === "rejected" ? t("btn.corrected") : t("btn.confirmed"), rejected: t("btn.corrected") }}
              onAccept={() => decide(item.id, "confirmed", { route: s })}
              onReject={() => { setForm(s); setEditing(true); }}
              onUndo={() => decide(item.id, "undone", { route: current ?? s })}
            />
          )}
        </div>
      </div>
    </article>
  );
}

function Inbox({ dto, home }: { dto: InboxDto; home: Home }) {
  const { t, i18n } = useTranslation("inbox");
  const tx = useText();
  const data = dto.data;
  const labels = useLabels(data, home);
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.inbox.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);

  // The current routing of a decided item: the suggestion when confirmed, the newest correction when corrected.
  const current: Record<string, Routing> = {};
  for (const item of data.items) {
    const d = decisions[item.id]?.action;
    if (!d) continue;
    const e = log.find((x) => x.id === item.id && x.action === d);
    current[item.id] = e?.meta.route ?? item.suggestion;
  }

  const c = inboxCounts(data.items, (id) => !!decisions[id]);
  const kpis = (
    <KpiTiles
      items={[
        { label: t("kpi.unrouted"), value: c.unrouted, tone: c.unrouted ? "ai" : "good" },
        { label: t("kpi.low"), value: c.low, tone: c.low ? "warn" : "good" },
        { label: t("kpi.routed"), value: c.routed, tone: c.routed ? "good" : undefined },
      ]}
    />
  );

  const locale = localeOf(i18n.language);
  const rows: AuditRow[] = log.map((e: LogEntry<Meta>, i) => {
    const item = data.items.find((x) => x.id === e.id);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: t(`log.${e.action}`),
      tone: e.action === "rejected" ? "warn" : undefined,
      title: item ? tx(item.short) : e.id,
      subject: e.action === "undone" ? undefined : labels.destText(e.meta.route),
      change: e.meta.prev ? `${labels.routing(e.meta.prev)} → ${labels.routing(e.meta.route)}` : labels.routing(e.meta.route),
      by: t("log.office"),
    };
  });

  const steps = [
    {
      label: t("steps.queue"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
          {kpis}
          <div className="card">
            <h3>{t("queue.title")}</h3>
            <p className="muted small">{t("queue.lead")}</p>
            <div className="ai-list" data-testid="items">
              {data.items.map((item) => <Item key={item.id} item={item} data={data} home={home} decisions={decisions} current={current[item.id]} decide={decide} />)}
            </div>
          </div>
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.log"),
      render: () => (
        <>
          {kpis}
          <div className="card">
            <h3>{t("done.title")}</h3>
            <p className="muted small">{t("done.lead")}</p>
            <ul className="ib-done" data-testid="routed">
              {data.items.map((item) => (
                <li key={item.id}>
                  <span className="ib-done-name">{tx(item.short)}</span>
                  {current[item.id] ? <Destination route={current[item.id]} labels={labels} /> : <span className="tag warn">{t("done.waiting")}</span>}
                </li>
              ))}
            </ul>
          </div>
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
  ];
  return <ModulePage slug="inbox" lead={t("lead")} steps={steps} />;
}

export default function InboxScreen() {
  return moduleRoutes(
    "inbox",
    <ApiScreen load={api.inbox.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Inbox dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
