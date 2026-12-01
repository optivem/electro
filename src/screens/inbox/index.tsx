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
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { useRole } from "@/lib/useRole";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { StackTable } from "@/module-template/StackTable";
import { Clock, DraftingCompass, File as FileIcon, IdCard, Mail, Receipt, TriangleExclamationPoint, Truck, type LucideIcon } from "lucide-react";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, InboxDto, Text } from "@/lib/contracts";
import type { SiteId } from "@/screens/home/data";
import { ITEM_TYPES, type HandlerId, type InboxData, type InboxItem, type ItemType, type Routing } from "./data";
import { destinationOf, formatReceived, inboxCounts, isLow, sameRouting } from "./logic";
import "./style.css";

type RouteMeta = { route: Routing; prev?: Routing };
/** Audit meta of a reply draft: what happened, the AI's confidence, and the text the office accepted (when edited). */
type ReplyStep = "requested" | "accepted" | "edited" | "rejected" | "sent" | "unsent" | "undone";
type ReplyMeta = { reply: ReplyStep; conf: number; text?: string };
type Meta = RouteMeta | ReplyMeta;
type Home = HomeDto["data"];
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;

const isReply = (m: Meta): m is ReplyMeta => "reply" in m;
// Decision ids of the reply flow, next to the routing decision (keyed by the item id):
// asked = the office asked for a draft, reply = accept/edit/reject of the draft, sent = the office sent it from its own mail.
const askedId = (id: string) => `ask:${id}`;
const replyId = (id: string) => `reply:${id}`;
const sentId = (id: string) => `sent:${id}`;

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

/** Line icon per item type, leading the rows of "Where the items went" (decorative; the type is in the text). */
const TYPE_ICON: Record<ItemType, LucideIcon> = { delivery: Truck, invoice: Receipt, plan: DraftingCompass, letter: Mail, paper: IdCard, defects: TriangleExclamationPoint, timesheet: Clock, other: FileIcon };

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

const showDraft = (id: string) =>
  requestAnimationFrame(() => document.getElementById(`b-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));

/** Under a German letter: ask the AI for a reply draft, or jump to the one already asked for. */
function AskReply({ item, decisions, decide }: { item: InboxItem; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("inbox");
  if (!item.reply) return null;
  const asked = !!decisions[askedId(item.id)];
  return (
    <div className="ib-ask" data-testid={`ask-${item.id}`}>
      {asked ? (
        <>
          <span className="small muted">{t("reply.asked")}</span>
          <Button variant="link" onClick={() => showDraft(item.id)}>{t("reply.show")}</Button>
        </>
      ) : (
        <Button className="ib-ask-btn" onClick={() => { decide(askedId(item.id), "confirmed", { reply: "requested", conf: item.reply!.conf }); showDraft(item.id); }}>{t("reply.ask")}</Button>
      )}
    </div>
  );
}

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
              <AskReply item={item} decisions={decisions} decide={decide} />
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

/** The reply text and how it stands: open, accepted (as drafted or edited), rejected; plus when it was marked sent. */
interface ReplyState { item: InboxItem; text: string; edited: boolean; decision?: Decision; sent?: LogEntry<Meta> }

function ReplyBody({ r, decide }: { r: ReplyState; decide: Decide }) {
  const { t, i18n } = useTranslation("inbox");
  const tx = useText();
  const draft = r.item.reply!;
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(r.text);
  const save = () => {
    setEditing(false);
    const text = val.trim();
    if (!text || text === draft.de) decide(replyId(r.item.id), "confirmed", { reply: "accepted", conf: draft.conf });
    else decide(replyId(r.item.id), "confirmed", { reply: "edited", conf: draft.conf, text });
  };
  return (
    <div className="ib-reply">
      {editing ? (
        <div className="ib-edit">
          <label htmlFor={`re-${r.item.id}`} className="small">{t("reply.editLabel")}</label>
          <textarea id={`re-${r.item.id}`} lang="de" rows={10} value={val} onChange={(e) => setVal(e.target.value)} data-testid={`reply-edit-${r.item.id}`} />
          <div className="ai-btns">
            <Button variant="ok" onClick={save}>{t("reply.saveEdit")}</Button>
            <Button onClick={() => { setEditing(false); setVal(r.text); }}>{t("common:template.cancel")}</Button>
          </div>
        </div>
      ) : (
        <>
          <b className="ib-reply-h">{t("reply.text")}</b>
          <pre className="ib-reply-de" lang="de" data-testid={`reply-text-${r.item.id}`}>{r.text}</pre>
          {r.edited && <p className="tag info">{t("reply.edited")}</p>}
          {!r.decision && <Button onClick={() => { setVal(r.text); setEditing(true); }} data-testid={`reply-editbtn-${r.item.id}`}>{t("reply.edit")}</Button>}
        </>
      )}
      <div className="ib-sum" lang={langOf(i18n.language)}>
        <b>{t(r.edited ? "reply.summaryDraft" : "reply.summary")}</b>
        <p>{tx(draft.summary)}</p>
      </div>
      <p className="small">{t("reply.why", { reason: tx(draft.reason) })}</p>
    </div>
  );
}

/** The reply drafts the office asked for, in the shared suggestion queue: accept, edit or reject, then send from the office mail and mark it sent. */
function Replies({ replies, home, decisions, decide }: { replies: ReplyState[]; home: Home; decisions: Decisions; decide: Decide }) {
  const { t, i18n } = useTranslation("inbox");
  const tx = useText();
  const { who } = useRole();
  const locale = localeOf(i18n.language);
  const siteOf = (id: SiteId | null) => { const s = home.sites.find((x) => x.id === id); return id ? `${id} ${s ? tx(s.city) : ""}`.trim() : t("noSite"); };
  const conf = (id: string) => replies.find((r) => r.item.id === id)?.item.reply?.conf ?? 0;
  const items: Suggestion[] = replies.map((r) => {
    const id = r.item.id;
    const dec = r.decision?.action;
    const impact = dec === "rejected" ? t("reply.rejectedNote")
      : dec !== "confirmed" ? t("reply.open")
      : r.sent ? (
        <span className="ib-sent" data-testid={`sent-${id}`}>
          <span className="tag approved">{t("reply.sent", { who: who(r.sent.by) ?? t("log.office"), time: r.sent.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) })}</span>
          <Button variant="link" onClick={() => decide(sentId(id), "undone", { reply: "unsent", conf: conf(id) })}>{t("reply.unsend")}</Button>
        </span>
      ) : (
        <span className="ib-sent">
          <span>{t("reply.toSend")}</span>
          <Button variant="primary" onClick={() => decide(sentId(id), "confirmed", { reply: "sent", conf: conf(id) })} data-testid={`mark-sent-${id}`}>{t("reply.markSent")}</Button>
        </span>
      );
    return {
      id,
      kicker: t("reply.kicker", { site: siteOf(r.item.suggestion.site) }),
      title: tx(r.item.short),
      confidence: r.item.reply!.conf,
      body: <ReplyBody key={`${id}-${r.text.length}-${dec ?? ""}`} r={r} decide={decide} />,
      impact,
    };
  });
  return (
    <div className="card" data-testid="replies">
      <h3>{t("reply.title")}</h3>
      <p className="muted small">{t("reply.lead")}</p>
      <SuggestionQueue
        items={items}
        decisions={Object.fromEntries(replies.filter((r) => r.decision).map((r) => [r.item.id, r.decision!]))}
        rejectReasons={[0, 1, 2, 3].map((i) => t(`reply.rejectWhy.${i}`))}
        lowBelow={70}
        lowFlag={t("reply.low")}
        empty={t("reply.empty")}
        onConfirm={(id) => decide(replyId(id), "confirmed", { reply: "accepted", conf: conf(id) })}
        onReject={(id, reason) => decide(replyId(id), "rejected", { reply: "rejected", conf: conf(id) }, reason)}
        onUndo={(id) => {
          // Taking the decision back also takes back "sent": a draft that is open again was not sent.
          if (decisions[sentId(id)]) decide(sentId(id), "undone", { reply: "unsent", conf: conf(id) });
          decide(replyId(id), "undone", { reply: "undone", conf: conf(id) });
        }}
      />
    </div>
  );
}

function Inbox({ dto, home }: { dto: InboxDto; home: Home }) {
  const { t, i18n } = useTranslation("inbox");
  const tx = useText();
  const data = dto.data;
  const labels = useLabels(data, home);
  const { who } = useRole();
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.inbox.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);

  // The current routing of a decided item: the suggestion when confirmed, the newest correction when corrected.
  const current: Record<string, Routing> = {};
  for (const item of data.items) {
    const d = decisions[item.id]?.action;
    if (!d) continue;
    const e = log.find((x) => x.id === item.id && x.action === d);
    current[item.id] = e && !isReply(e.meta) ? e.meta.route : item.suggestion;
  }

  // Reply drafts the office asked for: the current text is the newest accepted edit, else the AI draft.
  const replies: ReplyState[] = data.items.filter((item) => item.reply && decisions[askedId(item.id)]).map((item) => {
    const decision = decisions[replyId(item.id)];
    const accepted = decision?.action === "confirmed" ? log.find((x) => x.id === replyId(item.id) && x.action === "confirmed") : undefined;
    const text = accepted && isReply(accepted.meta) && accepted.meta.text ? accepted.meta.text : item.reply!.de;
    const sent = decisions[sentId(item.id)] ? log.find((x) => x.id === sentId(item.id) && x.action === "confirmed") : undefined;
    return { item, text, edited: text !== item.reply!.de, decision, sent };
  });
  const toSend = replies.filter((r) => r.decision?.action === "confirmed" && !r.sent).length;

  const c = inboxCounts(data.items, (id) => !!decisions[id]);
  const kpis = (
    <KpiTiles
      items={[
        { label: t("kpi.unrouted"), value: c.unrouted, tone: c.unrouted ? "ai" : "good" },
        { label: t("kpi.low"), value: c.low, tone: c.low ? "warn" : "good" },
        { label: t("kpi.routed"), value: c.routed, tone: c.routed ? "good" : undefined },
        { label: t("kpi.toSend"), value: toSend, tone: toSend ? "warn" : undefined },
      ]}
    />
  );

  const locale = localeOf(i18n.language);
  const rows: AuditRow[] = log.map((e: LogEntry<Meta>, i) => {
    const m = e.meta;
    const time = e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    const by = who(e.by) ?? t("log.office");
    if (isReply(m)) {
      const item = data.items.find((x) => e.id.endsWith(`:${x.id}`));
      return {
        key: `${e.at.getTime()}-${i}`,
        time,
        action: e.action,
        actionLabel: t(`log.reply.${m.reply}`),
        tone: m.reply === "rejected" ? "rejected" : m.reply === "accepted" || m.reply === "edited" || m.reply === "sent" ? "approved" : "",
        title: item ? tx(item.short) : e.id,
        subject: t("log.replySubject", { conf: m.conf }),
        change: m.reply === "edited" ? t("reply.edited") : undefined,
        reason: m.reply === "rejected" && e.reason !== undefined ? t(`reply.rejectWhy.${e.reason}`) : undefined,
        by,
      };
    }
    const item = data.items.find((x) => x.id === e.id);
    return {
      key: `${e.at.getTime()}-${i}`,
      time,
      action: e.action,
      actionLabel: t(`log.${e.action}`),
      tone: e.action === "rejected" ? "warn" : undefined,
      title: item ? tx(item.short) : e.id,
      subject: e.action === "undone" ? undefined : labels.destText(m.route),
      change: m.prev ? `${labels.routing(m.prev)} → ${labels.routing(m.route)}` : labels.routing(m.route),
      by,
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
          <Replies replies={replies} home={home} decisions={decisions} decide={decide} />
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
            <div data-testid="routed">
              <StackTable
                className="ib-done"
                columns={[
                  { label: t("done.item"), role: "party" },
                  { label: t("done.where"), role: "status" },
                  { label: t("done.routing"), role: "date" },
                ]}
                rows={data.items.map((item) => {
                  const route = current[item.id];
                  const dest = route ? destinationOf(route) : null;
                  return {
                    key: item.id,
                    lead: { icon: TYPE_ICON[route?.type ?? item.suggestion.type] },
                    to: dest?.kind === "module" ? `/${dest.slug}` : undefined,
                    openLabel: dest?.kind === "module" ? t("dest.open", { module: t(`common:modules.${dest.slug}`) }) : undefined,
                    attrs: { "data-testid": `done-${item.id}` },
                    cells: [
                      <><span className="ib-done-name">{tx(item.short)}</span><small className="muted ib-done-when">{formatReceived(item.received)}</small></>,
                      route ? <span className="tag ok">{labels.destText(route)}</span> : <span className="tag warn">{t("done.waiting")}</span>,
                      route ? labels.routing(route) : null,
                    ],
                  };
                })}
              />
            </div>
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
