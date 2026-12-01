import { useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions } from "@/module-template/ModulePage";
import { StickyAction } from "@/module-template/StickyAction";
import { PhotoThumb } from "@/components/ui/photo-lightbox";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StackTable } from "@/module-template/StackTable";
import { SuggestionQueue, type Suggestion } from "@/module-template/SuggestionQueue";
import { ConfidenceChip } from "@/module-template/confidence";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { RoleNote, useGate } from "@/module-template/RoleNote";
import { langOf, localeOf } from "@/i18n";
import type { DefectsDto, HomeDto, Text } from "@/lib/contracts";
import type { ClosureDraft, Defect, DefectsData } from "./data";
import type { SiteId } from "@/screens/home/data";
import { CHECK_BELOW, canClose, closureText, hasDraft, isClosed, pinStatus, splitByOwner, type PinStatus } from "./logic";
import "./style.css";

/** `photo`: a foreman attached the closing photo; `close`: the defect is closed; `draft`: the office on the AI's closure message; `sent`: the office marked it sent. */
type Meta = { kind: "photo" | "close" | "draft" | "sent"; ref: string; edited?: string };
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta, reason?: number) => void;
type Home = HomeDto["data"];
type Owner = Defect["owner"];
type Who = Owner | "all";

const photoId = (id: string) => `photo-${id}`;
const closeId = (id: string) => `close-${id}`;
const sentId = (id: string) => `sent-${id}`;

function useTx() {
  const { i18n } = useTranslation("defects");
  const lang = langOf(i18n.language);
  return { lang, locale: localeOf(i18n.language), tx: (x: Text) => x[lang] };
}

/** Everything the KPIs, the list and the drafts need, after the decisions made on this screen. */
function derive(data: DefectsData, home: Home, decisions: Decisions, log: LogEntry<Meta>[]) {
  const ok = (id: string) => decisions[id]?.action === "confirmed";
  const closed = (d: Defect) => isClosed(d, ok(closeId(d.id)));
  const photo = (d: Defect) => d.photo?.caption ?? (ok(photoId(d.id)) ? d.pick : null);
  const docName = (c: ClosureDraft) => home.sites.find((s) => s.id === c.site)?.docName ?? c.site;
  const drafts = data.closures
    .filter((c) => hasDraft(c, data.defects, closed))
    .map((c) => {
      const edited = log.find((e) => e.id === c.id && e.meta?.edited)?.meta.edited;
      return { c, text: closureText(c, data.defects, docName(c), closed), edited, sent: ok(sentId(c.id)) };
    });
  const open = data.defects.filter((d) => !closed(d));
  return { closed, photo, drafts, open, closedCount: data.defects.length - open.length, waiting: drafts.filter((x) => !x.sent) };
}
type Derived = ReturnType<typeof derive>;

function useOwnerName(home: Home) {
  const { t } = useTranslation("defects");
  const { tx } = useTx();
  return (o: Owner) => {
    if (o === "office") return t("office");
    const p = home.people.find((x) => x.id === o);
    return p ? tx(p.name) : o;
  };
}

function Kpis({ data, d }: { data: DefectsData; d: Derived }) {
  const { t } = useTranslation("defects");
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={[
          { label: t("kpi.open"), value: <span data-testid="kpi-open">{d.open.length}</span>, unit: `/ ${data.defects.length}`, tone: d.open.length ? "warn" : "good" },
          { label: t("kpi.closed"), value: <span data-testid="kpi-closed">{d.closedCount}</span>, tone: "good" },
          { label: t("kpi.waiting"), value: <span data-testid="kpi-waiting">{d.waiting.length}</span>, tone: d.waiting.length ? "warn" : "good" },
          { label: t("kpi.saved"), value: data.savedHoursWeek, unit: "h", tone: "ai" },
        ]}
      />
    </div>
  );
}

/** Per-foreman split: one button per owner with the number of open defects. */
function Filter({ data, home, d, who, setWho }: { data: DefectsData; home: Home; d: Derived; who: Who; setWho: (w: Who) => void }) {
  const { t } = useTranslation("defects");
  const name = useOwnerName(home);
  const split = splitByOwner(data.defects, d.closed);
  return (
    <div className="df-filter" role="group" aria-label={t("filter.label")} data-testid="filter">
      <button type="button" aria-pressed={who === "all"} onClick={() => setWho("all")}>
        {t("filter.all")} <b>{d.open.length}</b>
      </button>
      {split.map((s) => (
        <button key={s.owner} type="button" aria-pressed={who === s.owner} onClick={() => setWho(s.owner)} data-testid={`who-${s.owner}`}>
          {name(s.owner)} <b>{s.open}</b>
        </button>
      ))}
    </div>
  );
}

function StatusTag({ d, defect }: { d: Derived; defect: Defect }) {
  const { t } = useTranslation("defects");
  const { tx } = useTx();
  const p = d.photo(defect);
  return d.closed(defect)
    ? <span className="tag ok">{t("status.closed")}{p && <> · {t("status.photo", { caption: tx(p) })}</>}</span>
    : <span className="tag warn">{t("status.open")}</span>;
}

function List({ data, home, d, who, setWho }: { data: DefectsData; home: Home; d: Derived; who: Who; setWho: (w: Who) => void }) {
  const { t } = useTranslation("defects");
  const { tx } = useTx();
  const name = useOwnerName(home);
  const site = (id: string) => { const s = home.sites.find((x) => x.id === id); return `${id} ${s ? tx(s.city) : ""}`.trim(); };
  const rows = data.defects.filter((x) => who === "all" || x.owner === who).map((x) => ({
    key: x.id,
    lead: { icon: d.closed(x) ? CircleCheck : TriangleAlert },
    cells: [
      <span key="id"><b>{x.id}</b> <small className="muted df-site">{site(x.site)}</small></span>,
      <span key="o">{name(x.owner)}</span>,
      <span key="de" lang="de" className="df-de-text">{x.de}</span>,
      <span key="sr" className="df-tr">
        <span lang="sr">{x.sr}</span>
        <span className="df-conf"><ConfidenceChip value={x.conf} /> <small className="muted">{x.conf}% · {tx(x.reason)}</small></span>
        {x.conf < CHECK_BELOW && <small className="tag warn">{t("list.check")}</small>}
      </span>,
      <StatusTag key="st" d={d} defect={x} />,
    ],
  }));
  return (
    <div className="card" data-testid="list">
      <h3>{t("list.title")}</h3>
      <p className="muted small">{t("list.lead")}</p>
      <Filter data={data} home={home} d={d} who={who} setWho={setWho} />
      <StackTable
        className="df-list"
        columns={[
          { label: t("list.no"), role: "party" },
          { label: t("list.who"), role: "amount" },
          { label: t("list.de"), role: "date", className: "df-de" },
          { label: t("list.sr"), role: "status", className: "df-sr" },
          { label: t("list.status"), role: "act", className: "df-st" },
        ]}
        rows={rows}
      />
    </div>
  );
}

type Gate = ReturnType<typeof useGate>;

function DefectCard({ x, home, d, decisions, decide, gate }: { x: Defect; home: Home; d: Derived; decisions: Decisions; decide: Decide; gate: Gate }) {
  const { t } = useTranslation("defects");
  const { tx, lang } = useTx();
  const name = useOwnerName(home);
  const p = d.photo(x);
  const closed = d.closed(x);
  const closedHere = decisions[closeId(x.id)]?.action === "confirmed";
  const picked = !x.photo && decisions[photoId(x.id)]?.action === "confirmed";
  const meta = (kind: Meta["kind"]): Meta => ({ kind, ref: x.id });
  return (
    <article className={`df-card ${closed ? "done" : ""}`} data-testid={`defect-${x.id}`}>
      <div className="df-card-text">
        <div className="ai-kind">{x.id} · {name(x.owner)}</div>
        <p className="df-main">{x[lang]}</p>
        <p className="muted small" lang={lang === "de" ? "sr" : "de"}>{lang === "de" ? x.sr : x.de}</p>
        <StatusTag d={d} defect={x} />
      </div>
      <div className="df-card-side">
        {p ? (
          <PhotoThumb className="df-thumb" caption={tx(p)} label={t("status.enlarge", { caption: tx(p) })} closeLabel={t("status.closePhoto")} testid={`thumb-${x.id}`} />
        ) : (
          <div className="df-photo empty">{t("close.noPhoto")}</div>
        )}
        <StickyAction>
        <div className="df-btns">
          {closed ? (
            closedHere && <Button variant="link" disabled={!gate.ok} onClick={() => decide(closeId(x.id), "undone", meta("close"))}>{t("close.reopen")}</Button>
          ) : (
            <>
              {!p && <Button data-testid={`photo-${x.id}`} onClick={() => decide(photoId(x.id), "confirmed", meta("photo"))}>{t("close.pick")}</Button>}
              {picked && <Button variant="link" onClick={() => decide(photoId(x.id), "undone", meta("photo"))}>{t("close.removePhoto")}</Button>}
              <Button variant="ok" data-testid={`close-${x.id}`} disabled={!gate.ok || !canClose(p ? 1 : 0)} onClick={() => decide(closeId(x.id), "confirmed", meta("close"))}>{t("close.close")}</Button>
            </>
          )}
        </div>
        </StickyAction>
        {!closed && !p && <small className="muted">{t("close.needPhoto")}</small>}
      </div>
    </article>
  );
}

function Close({ data, home, d, decisions, decide, who, setWho }: { data: DefectsData; home: Home; d: Derived; decisions: Decisions; decide: Decide; who: Who; setWho: (w: Who) => void }) {
  const { t } = useTranslation("defects");
  const items = data.defects.filter((x) => who === "all" || x.owner === who);
  const gate = useGate("close-defect");
  return (
    <div className="card" data-testid="close">
      <h3>{t("close.title")}</h3>
      <p className="muted small">{t("close.lead")}</p>
      <RoleNote action="close-defect" />
      <Filter data={data} home={home} d={d} who={who} setWho={setWho} />
      <div className="df-cards">
        {items.map((x) => <DefectCard key={x.id} x={x} home={home} d={d} decisions={decisions} decide={decide} gate={gate} />)}
      </div>
    </div>
  );
}

const GLYPH: Record<PinStatus, string> = { open: "!", progress: "…", closed: "✓" };
const STATUSES: PinStatus[] = ["open", "progress", "closed"];

/** Invented floor plan of a site with one pin per defect; a tap on a pin opens the defect's detail below. */
function Plan({ data, home, d, decisions, decide }: { data: DefectsData; home: Home; d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("defects");
  const { tx } = useTx();
  const gate = useGate("close-defect");
  const sites = Object.keys(data.plans) as SiteId[];
  const [site, setSite] = useState<SiteId>(sites[0]);
  const [sel, setSel] = useState<string | null>(null);
  const plan = data.plans[site]!;
  const pins = data.defects.filter((x) => x.site === site);
  const picked = pins.find((x) => x.id === sel) ?? null;
  const st = (x: Defect) => pinStatus(d.closed(x), !!d.photo(x));
  const city = (id: SiteId) => { const s = home.sites.find((x) => x.id === id); return `${id} ${s ? tx(s.city) : ""}`.trim(); };
  const after = picked ? d.photo(picked) : null;
  return (
    <div className="card" data-testid="plan">
      <h3>{t("plan.title")}</h3>
      <p className="muted small">{t("plan.lead")}</p>
      <RoleNote action="close-defect" />
      <div className="df-filter" role="group" aria-label={t("plan.site")}>
        {sites.map((s) => (
          <button key={s} type="button" aria-pressed={site === s} data-testid={`plan-site-${s}`} onClick={() => { setSite(s); setSel(null); }}>{city(s)}</button>
        ))}
      </div>
      <p className="small"><b>{tx(plan.title)}</b></p>
      <div className="df-plan" data-testid="plan-canvas">
        <svg viewBox="0 0 300 200" role="img" aria-label={tx(plan.title)} preserveAspectRatio="xMidYMid meet">
          <rect x="2" y="2" width="296" height="196" className="df-wall" />
          {plan.rooms.map((r, i) => (
            <g key={i}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} className="df-room" />
              <text x={r.x + r.w / 2} y={r.y + r.h - 6} textAnchor="middle" className="df-room-label">{tx(r.label)}</text>
            </g>
          ))}
        </svg>
        {pins.map((x) => (
          <button
            key={x.id}
            type="button"
            className={`df-pin ${st(x)}${sel === x.id ? " sel" : ""}`}
            style={{ left: `${x.pin.x}%`, top: `${x.pin.y}%` }}
            aria-pressed={sel === x.id}
            aria-label={`${x.id}: ${t(`pin.${st(x)}`)}`}
            data-testid={`pin-${x.id}`}
            onClick={() => setSel(sel === x.id ? null : x.id)}
          >
            <span className="df-pin-dot" aria-hidden="true">{GLYPH[st(x)]}</span>
          </button>
        ))}
      </div>
      <ul className="df-legend" data-testid="plan-legend" aria-label={t("plan.legend")}>
        {STATUSES.map((k) => (
          <li key={k}><span className={`df-pin-dot ${k}`} aria-hidden="true">{GLYPH[k]}</span> {t(`pin.${k}`)} <b>{pins.filter((x) => st(x) === k).length}</b></li>
        ))}
      </ul>
      {picked ? (
        <div className="df-detail" data-testid="plan-detail">
          <DefectCard x={picked} home={home} d={d} decisions={decisions} decide={decide} gate={gate} />
          {d.closed(picked) && (
            <div className="df-ba" data-testid="before-after">
              <figure>
                <PhotoThumb className="df-thumb" caption={tx(picked.before)} label={t("status.enlarge", { caption: tx(picked.before) })} closeLabel={t("status.closePhoto")} testid="thumb-before" />
                <figcaption><b>{t("plan.before")}</b></figcaption>
              </figure>
              <figure>
                {after ? <PhotoThumb className="df-thumb" caption={tx(after)} label={t("status.enlarge", { caption: tx(after) })} closeLabel={t("status.closePhoto")} testid="thumb-after" /> : <div className="df-photo empty" />}
                <figcaption><b>{t("plan.after")}</b></figcaption>
              </figure>
            </div>
          )}
        </div>
      ) : <p className="muted small">{t("plan.hint")}</p>}
    </div>
  );
}

function ListOrPlan({ data, home, d, decisions, decide, who, setWho }: { data: DefectsData; home: Home; d: Derived; decisions: Decisions; decide: Decide; who: Who; setWho: (w: Who) => void }) {
  const { t } = useTranslation("defects");
  const [view, setView] = useState<"list" | "plan">("list");
  return (
    <>
      <div className="df-filter" role="group" aria-label={t("view.label")}>
        {(["list", "plan"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} data-testid={`view-${v}`} onClick={() => setView(v)}>{t(`view.${v}`)}</button>
        ))}
      </div>
      {view === "list" ? <List data={data} home={home} d={d} who={who} setWho={setWho} /> : <Plan data={data} home={home} d={d} decisions={decisions} decide={decide} />}
    </>
  );
}

function DraftBody({ c, text, edited, open, decide }: { c: ClosureDraft; text: string; edited?: string; open: boolean; decide: Decide }) {
  const { t } = useTranslation("defects");
  const { tx } = useTx();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(edited ?? text);
  return (
    <>
      <p>{t("ai.why", { reason: tx(c.reason) })}</p>
      {editing ? (
        <div className="df-edit">
          <label htmlFor={`ed-${c.id}`} className="small">{t("ai.editLabel")}</label>
          <textarea id={`ed-${c.id}`} lang="de" value={val} rows={8} onChange={(e) => setVal(e.target.value)} />
          <StickyAction>
            <div className="ai-btns">
              <Button variant="ok" onClick={() => { setEditing(false); decide(c.id, "confirmed", { kind: "draft", ref: c.id, edited: val }); }}>{t("ai.saveEdit")}</Button>
              <Button onClick={() => { setEditing(false); setVal(edited ?? text); }}>{t("common:template.cancel")}</Button>
            </div>
          </StickyAction>
        </div>
      ) : (
        <>
          <pre className="df-doc" lang="de" data-testid={`draft-${c.id}`}>{edited ?? text}</pre>
          {edited && <p className="tag info">{t("ai.edited")}</p>}
          {open && <Button data-testid={`edit-${c.id}`} onClick={() => { setVal(edited ?? text); setEditing(true); }}>{t("ai.edit")}</Button>}
        </>
      )}
    </>
  );
}

function Drafts({ d, decisions, decide }: { d: Derived; decisions: Decisions; decide: Decide }) {
  const { t } = useTranslation("defects");
  const items: Suggestion[] = d.drafts.map(({ c, text, edited, sent }) => {
    const dec = decisions[c.id]?.action;
    const meta: Meta = { kind: "sent", ref: c.id };
    return {
      id: c.id,
      kicker: t("ai.kind"),
      title: t("ai.titleOf", { list: c.list }),
      confidence: c.conf,
      body: <DraftBody key={`${c.id}-${edited ?? ""}-${text}`} c={c} text={text} edited={edited} open={!dec} decide={decide} />,
      impact: dec === "confirmed" ? (
        sent ? (
          <span className="df-sent"><span className="tag ok" data-testid={`sent-${c.id}`}>{t("ai.sent")}</span> <Button variant="link" onClick={() => decide(sentId(c.id), "undone", meta)}>{t("common:template.undo")}</Button></span>
        ) : (
          <span className="df-sent">{t("ai.approved")} <Button variant="primary" data-testid={`mark-${c.id}`} onClick={() => decide(sentId(c.id), "confirmed", meta)}>{t("ai.markSent")}</Button></span>
        )
      ) : t(dec === "rejected" ? "ai.rejected" : "ai.pending"),
    };
  });
  return (
    <div className="card" data-testid="drafts">
      <h3>{t("ai.title")}</h3>
      <p className="muted small">{t("ai.lead")}</p>
      <SuggestionQueue
        items={items}
        decisions={Object.fromEntries(d.drafts.filter((x) => decisions[x.c.id]).map((x) => [x.c.id, decisions[x.c.id]]))}
        rejectReasons={[t("ai.rejectWhy.0"), t("ai.rejectWhy.1"), t("ai.rejectWhy.2")]}
        lowBelow={CHECK_BELOW}
        lowFlag={t("ai.low")}
        empty={t("ai.empty")}
        onConfirm={(id) => decide(id, "confirmed", { kind: "draft", ref: id })}
        onReject={(id, reason) => decide(id, "rejected", { kind: "draft", ref: id }, reason)}
        onUndo={(id) => { if (decisions[sentId(id)]) decide(sentId(id), "undone", { kind: "sent", ref: id }); decide(id, "undone", { kind: "draft", ref: id }); }}
      />
    </div>
  );
}

function DefectsPage({ dto, home }: { dto: DefectsDto; home: Home }) {
  const { t } = useTranslation("defects");
  const { tx, locale, lang } = useTx();
  const data = dto.data;
  const { decisions, log, decide: put } = useDecisions<Meta>({ saved: dto.state, save: api.defects.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const decide: Decide = (id, action, meta, reason) => put(id, action, meta, reason);
  const d = derive(data, home, decisions, log);
  const [who, setWho] = useState<Who>("all");
  const name = useOwnerName(home);
  const { who: byRole } = useRole();

  const rows: AuditRow[] = log.map((e, i) => {
    const defect = data.defects.find((x) => x.id === e.meta?.ref);
    const kind = e.meta?.kind;
    const label =
      e.action === "undone" ? t("log.undone")
      : kind === "photo" ? t("log.photo")
      : kind === "close" ? t("log.close")
      : kind === "sent" ? t("log.sent")
      : e.meta?.edited ? t("log.edited")
      : t(`log.draft.${e.action}`);
    const list = data.closures.find((c) => c.id === e.meta?.ref)?.list;
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: label,
      title: defect ? defect.id : list ? t("ai.titleOf", { list }) : e.meta?.ref ?? e.id,
      subject: defect ? (kind === "photo" ? tx(defect.pick) : lang === "en" ? defect.en : defect.sr) : undefined,
      by: byRole(e.by) ?? (defect ? name(defect.owner) : t("office")),
      reason: e.action === "rejected" && e.reason !== undefined ? t(`ai.rejectWhy.${e.reason}`) : undefined,
    };
  });
  const audit = <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;
  const kpis = <Kpis data={data} d={d} />;

  const steps = [
    { label: t("steps.list"), render: () => (<>{kpis}<ListOrPlan data={data} home={home} d={d} decisions={decisions} decide={decide} who={who} setWho={setWho} />{audit}<StepActions /></>) },
    { label: t("steps.close"), render: () => (<>{kpis}<Close data={data} home={home} d={d} decisions={decisions} decide={decide} who={who} setWho={setWho} />{audit}<StepActions /></>) },
    { label: t("steps.send"), render: () => (<>{kpis}<ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Drafts d={d} decisions={decisions} decide={decide} />{audit}<StepActions /></>) },
  ];
  return <ModulePage slug="defects" lead={t("lead")} steps={steps} />;
}

export default function Defects() {
  return moduleRoutes(
    "defects",
    <ApiScreen load={api.defects.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <DefectsPage dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
