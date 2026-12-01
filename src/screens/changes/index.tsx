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
import { ConfidenceChip } from "@/module-template/confidence";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useFormat } from "@/lib/format";
import { langOf } from "@/i18n";
import type { ChangesDto, HomeDto, Text } from "@/lib/contracts";
import type { ChangeOrder, ChangeStatus, ChangesData } from "./data";
import { CHECK_BELOW, STATUSES, estimateTotal, priced, statusOf, sumByStatus } from "./logic";
import "./style.css";

/** `draft`: the project lead on the AI's draft; `sent`: the office marked it sent; `answer`: the office recorded the customer's answer. */
type Meta = { kind: "draft" | "sent" | "answer"; ref: string; edited?: string };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];

const sentId = (id: string) => `sent-${id}`;
const ansId = (id: string) => `ans-${id}`;

function useTx() {
  const { i18n } = useTranslation("changes");
  const lang = langOf(i18n.language);
  return { lang, tx: (x: Text) => x[lang] };
}

/** Every order with its total, its status after the decisions and the lead's edited text. */
function derive(data: ChangesData, decisions: Decisions, log: LogEntry<Meta>[]) {
  const act = (id: string) => decisions[id]?.action;
  const items = data.changes.map((c) => {
    const approved = act(c.id) === "confirmed";
    const sent = approved && act(sentId(c.id)) === "confirmed";
    const a = act(ansId(c.id));
    const steps = { approved, sent, answer: a === "confirmed" ? "accepted" as const : a === "rejected" ? "rejected" as const : null };
    const edited = approved ? log.find((e) => e.id === c.id && e.action === "confirmed")?.meta?.edited : undefined;
    return { c, total: estimateTotal(c.lines, data.prices), status: statusOf(c, steps), approved, sentHere: sent, answeredHere: !!steps.answer, edited };
  });
  return { items, sums: sumByStatus(items) };
}
type Derived = ReturnType<typeof derive>;
type Item = Derived["items"][number];

const TONE: Record<ChangeStatus, string> = { draft: "", sent: "warn", accepted: "ok", rejected: "bad" };

function StatusTag({ it }: { it: Item }) {
  const { t } = useTranslation("changes");
  if (it.status === "draft" && it.approved) return <span className="tag info">{t("status.approved")}</span>;
  return <span className={`tag ${TONE[it.status]}`} data-testid={`status-${it.c.id}`}>{t(`status.${it.status}`)}</span>;
}

function Kpis({ d }: { d: Derived }) {
  const { t } = useTranslation("changes");
  const { money } = useFormat();
  const tone: Record<ChangeStatus, "warn" | "good" | "ai" | undefined> = { draft: "ai", sent: "warn", accepted: "good", rejected: undefined };
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={STATUSES.map((s) => ({
          label: t(`kpi.${s}`, { count: d.sums[s].n }),
          value: <span data-testid={`kpi-${s}`}>{money(d.sums[s].sum)}</span>,
          tone: tone[s],
        }))}
      />
    </div>
  );
}

function siteName(home: Home, id: string, tx: (x: Text) => string) {
  const s = home.sites.find((x) => x.id === id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
}

function List({ home, d }: { home: Home; d: Derived }) {
  const { t } = useTranslation("changes");
  const { tx, lang } = useTx();
  const { money, locale } = useFormat();
  const rows = d.items.map((it) => ({
    key: it.c.id,
    cells: [
      <span key="t"><b>{it.c.id}</b> {tx(it.c.title)} <small className="muted ch-site">{siteName(home, it.c.site, tx)}</small></span>,
      <span key="s" className="ch-num">{money(it.total)}</span>,
      <StatusTag key="st" it={it} />,
      <span key="d">{new Date(it.c.date).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })}</span>,
      <span key="o" className="ch-orig"><span lang="sr">{it.c.sr}</span>{lang !== "sr" && <small className="muted">{tx(it.c.gloss)}</small>}</span>,
    ],
  }));
  return (
    <div className="card" data-testid="list">
      <h3>{t("list.title")}</h3>
      <p className="muted small">{t("list.lead")}</p>
      <StackTable
        className="ch-list"
        columns={[
          { label: t("list.order"), role: "party" },
          { label: t("list.sum"), role: "amount" },
          { label: t("list.status"), role: "status" },
          { label: t("list.date"), role: "date" },
          { label: t("list.site") },
        ]}
        rows={rows}
      />
    </div>
  );
}

function Why({ conf, reason }: { conf: number; reason: Text }) {
  const { t } = useTranslation("changes");
  const { tx } = useTx();
  return <p className="ch-why"><ConfidenceChip value={conf} /> <small className="muted">{conf}% · {t("ai.why", { reason: tx(reason) })}</small></p>;
}

function Estimate({ c, data }: { c: ChangeOrder; data: ChangesData }) {
  const { t } = useTranslation("changes");
  const { tx } = useTx();
  const { money, unit } = useFormat();
  const lines = priced(c.lines, data.prices);
  return (
    <div className="ch-block" data-testid={`estimate-${c.id}`}>
      <h4>{t("ai.estimate")}</h4>
      <Why conf={c.estConf} reason={c.estReason} />
      <ul className="ch-lines">
        {lines.map((l) => (
          <li key={l.code}>
            <span className="ch-pos"><span lang="de">{l.p.de}</span>{tx(l.p.name) !== l.p.de && <small className="muted">{tx(l.p.name)}</small>}</span>
            <span className="ch-calc">{unit(l.qty, tx(l.p.unit), 0)} × {money(l.p.price)} = <b>{money(l.total)}</b></span>
          </li>
        ))}
      </ul>
      <p className="ch-total">{t("ai.total")} <b data-testid={`total-${c.id}`}>{money(estimateTotal(c.lines, data.prices))}</b> <small className="muted">{t("ai.net")}</small></p>
    </div>
  );
}

function DraftBody({ it, data, open, decide }: { it: Item; data: ChangesData; open: boolean; decide: Decide }) {
  const { t } = useTranslation("changes");
  const { tx, lang } = useTx();
  const { c, edited } = it;
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(edited ?? c.justDe);
  return (
    <div className="ch-body">
      <div className="ch-site-note">
        <div className="ch-text">
          <h4>{t("ai.fromSite")}</h4>
          <p lang="sr">{c.sr}</p>
          {lang !== "sr" && <p className="muted small">{tx(c.gloss)}</p>}
        </div>
        <div className="ch-photo" role="img" aria-label={t("ai.photo", { caption: tx(c.photo) })}>{tx(c.photo)}</div>
      </div>
      <div className="ch-block">
        <h4>{t("ai.justification")}</h4>
        <Why conf={c.justConf} reason={c.justReason} />
        {editing ? (
          <div className="ch-edit">
            <label htmlFor={`ed-${c.id}`} className="small">{t("ai.editLabel")}</label>
            <textarea id={`ed-${c.id}`} lang="de" value={val} rows={9} onChange={(e) => setVal(e.target.value)} />
            <div className="ai-btns">
              <Button variant="ok" onClick={() => { setEditing(false); decide(c.id, "confirmed", { kind: "draft", ref: c.id, edited: val }); }}>{t("ai.saveEdit")}</Button>
              <Button onClick={() => { setEditing(false); setVal(edited ?? c.justDe); }}>{t("common:template.cancel")}</Button>
            </div>
          </div>
        ) : (
          <>
            <pre className="ch-doc" lang="de" data-testid={`just-${c.id}`}>{edited ?? c.justDe}</pre>
            {edited && <p className="tag info">{t("ai.edited")}</p>}
            {open && <Button data-testid={`edit-${c.id}`} onClick={() => { setVal(edited ?? c.justDe); setEditing(true); }}>{t("ai.edit")}</Button>}
          </>
        )}
      </div>
      <Estimate c={c} data={data} />
    </div>
  );
}

function Approve({ data, home, d, decisions, decide }: { data: ChangesData; home: Home; d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("changes");
  const { tx } = useTx();
  const drafts = d.items.filter((it) => it.c.status === "draft");
  const items: Suggestion[] = drafts.map((it) => {
    const dec = decisions[it.c.id]?.action;
    return {
      id: it.c.id,
      kicker: `${it.c.id} · ${siteName(home, it.c.site, tx)}`,
      title: tx(it.c.title),
      confidence: Math.min(it.c.justConf, it.c.estConf),
      body: <DraftBody key={`${it.c.id}-${it.edited ?? ""}`} it={it} data={data} open={!dec} decide={decide} />,
      impact: dec === "confirmed" ? (it.sentHere ? t("ai.sentAlready") : t("ai.approvedNote")) : t(dec === "rejected" ? "ai.rejectedNote" : "ai.pending"),
    };
  });
  return (
    <div className="card" data-testid="drafts">
      <h3>{t("ai.title")}</h3>
      <p className="muted small">{t("ai.lead")}</p>
      <SuggestionQueue
        items={items}
        decisions={Object.fromEntries(drafts.filter((x) => decisions[x.c.id]).map((x) => [x.c.id, decisions[x.c.id]]))}
        rejectReasons={[t("ai.rejectWhy.0"), t("ai.rejectWhy.1"), t("ai.rejectWhy.2")]}
        lowBelow={CHECK_BELOW}
        lowFlag={t("ai.low")}
        empty={t("ai.empty")}
        onConfirm={(id) => decide(id, "confirmed", { kind: "draft", ref: id })}
        onReject={(id, reason) => decide(id, "rejected", { kind: "draft", ref: id }, reason)}
        onUndo={(id) => {
          if (decisions[ansId(id)]) decide(ansId(id), "undone", { kind: "answer", ref: id });
          if (decisions[sentId(id)]) decide(sentId(id), "undone", { kind: "sent", ref: id });
          decide(id, "undone", { kind: "draft", ref: id });
        }}
      />
    </div>
  );
}

function Office({ home, d, decide }: { home: Home; d: Derived; decide: Decide }) {
  const { t } = useTranslation("changes");
  const { tx } = useTx();
  const { money } = useFormat();
  const shown = d.items.filter((it) => it.c.status !== "draft" || it.approved);
  const waitingLead = d.items.filter((it) => it.c.status === "draft" && !it.approved).length;
  return (
    <div className="card" data-testid="office">
      <h3>{t("office.title")}</h3>
      <p className="muted small">{t("office.lead")}</p>
      {waitingLead > 0 && <p className="tag" data-testid="waiting-lead">{t("office.waitingLead", { count: waitingLead })}</p>}
      <div className="ch-cards">
        {shown.map((it) => {
          const id = it.c.id;
          return (
            <article key={id} className="ch-card" data-testid={`order-${id}`}>
              <div className="ch-card-text">
                <div className="ai-kind">{id} · {siteName(home, it.c.site, tx)}</div>
                <p className="ch-main">{tx(it.c.title)}</p>
                <p className="ch-num"><b>{money(it.total)}</b></p>
                <StatusTag it={it} />
              </div>
              <div className="ch-btns">
                {it.status === "draft" && (
                  <Button variant="primary" data-testid={`mark-${id}`} onClick={() => decide(sentId(id), "confirmed", { kind: "sent", ref: id })}>{t("office.markSent")}</Button>
                )}
                {it.status === "sent" && (
                  <>
                    <Button variant="ok" data-testid={`accept-${id}`} onClick={() => decide(ansId(id), "confirmed", { kind: "answer", ref: id })}>{t("office.accepted")}</Button>
                    <Button variant="no" data-testid={`refuse-${id}`} onClick={() => decide(ansId(id), "rejected", { kind: "answer", ref: id })}>{t("office.rejected")}</Button>
                    {it.sentHere && <Button variant="link" onClick={() => decide(sentId(id), "undone", { kind: "sent", ref: id })}>{t("office.undoSent")}</Button>}
                  </>
                )}
                {it.answeredHere && (
                  <Button variant="link" data-testid={`undo-${id}`} onClick={() => decide(ansId(id), "undone", { kind: "answer", ref: id })}>{t("common:template.undo")}</Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function ChangesPage({ dto, home }: { dto: ChangesDto; home: Home }) {
  const { t } = useTranslation("changes");
  const { tx } = useTx();
  const { locale } = useFormat();
  const data = dto.data;
  const { decisions, log, decide: put } = useDecisions<Meta>({ saved: dto.state, save: api.changes.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const decide: Decide = (id, action, meta, reason) => put(id, action, meta, reason);
  const d = derive(data, decisions, log);

  const rows: AuditRow[] = log.map((e, i) => {
    const c = data.changes.find((x) => x.id === e.meta?.ref);
    const kind = e.meta?.kind;
    const label =
      e.action === "undone" ? t("log.undone")
      : kind === "sent" ? t("log.sent")
      : kind === "answer" ? t(`log.answer.${e.action}`)
      : e.meta?.edited ? t("log.edited")
      : t(`log.draft.${e.action}`);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      title: c?.id ?? e.meta?.ref ?? e.id,
      subject: c ? tx(c.title) : undefined,
      by: kind === "draft" ? t("who.lead") : t("who.office"),
      reason: e.action === "rejected" && kind === "draft" && e.reason !== undefined ? t(`ai.rejectWhy.${e.reason}`) : undefined,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const kpis = <Kpis d={d} />;

  const steps = [
    { label: t("steps.list"), render: () => (<>{kpis}<List home={home} d={d} />{audit}<StepActions /></>) },
    { label: t("steps.approve"), render: () => (<>{kpis}<ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Approve data={data} home={home} d={d} decisions={decisions} decide={decide} />{audit}<StepActions /></>) },
    { label: t("steps.office"), render: () => (<>{kpis}<Office home={home} d={d} decide={decide} />{audit}<StepActions /></>) },
  ];
  return <ModulePage slug="changes" lead={t("lead")} steps={steps} />;
}

export default function Changes() {
  return moduleRoutes(
    "changes",
    <ApiScreen load={api.changes.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <ChangesPage dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
