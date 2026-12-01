import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions, useStepNav } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ConfidenceChip, ConfidenceMeter, confidenceBand } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { EmptyState } from "@/module-template/EmptyState";
import { useDecisionStore, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { HomeDto, SafetyDto, Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import type { SafetyData, SafetyDecision, SafetyLog, SafetyState, SiteCrew, TopicKey } from "./data";
import { briefingStatus, crewCount, draftConfidence, draftId, draftText, okId, pickedTopics, weekLabel } from "./logic";
import "./style.css";

type Home = HomeDto["data"];
type Extra = { picks: SafetyState["picks"] };

function useText() {
  const { i18n } = useTranslation("safety");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}
const personName = (home: Home, id: string, tx: (x: Text) => string) => {
  const p = home.people.find((x) => x.id === id);
  return p ? tx(p.name) : id;
};
const siteLabel = (home: Home, id: string, tx: (x: Text) => string) => {
  const s = home.sites.find((x) => x.id === id);
  return `${id} ${s ? tx(s.city) : ""}`.trim();
};

/** The site picker: the foreman's phone shows one crew at a time. */
function SitePicker({ crews, home, site, setSite, statusOf }: { crews: SiteCrew[]; home: Home; site: SiteId; setSite: (s: SiteId) => void; statusOf: (c: SiteCrew) => string }) {
  const { t } = useTranslation("safety");
  const tx = useText();
  return (
    <div className="sf-sites" role="group" aria-label={t("site.label")}>
      {crews.map((c) => (
        <Button key={c.site} variant={c.site === site ? "primary" : "default"} aria-pressed={c.site === site} data-testid={`site-${c.site}`} onClick={() => setSite(c.site)}>
          <span className="sf-site-btn"><b>{siteLabel(home, c.site, tx)}</b><small>{statusOf(c)}</small></span>
        </Button>
      ))}
    </div>
  );
}

function NoTopics() {
  const { t } = useTranslation("safety");
  const { go } = useStepNav();
  return <EmptyState pending title={t("draft.empty")} text={t("draft.emptyText")} action={<Button variant="primary" onClick={() => go(0)}>{t("draft.goTopics")}</Button>} />;
}

interface DraftProps { text: string; conf: number; why: string; doubts: string[]; germanRules: { ref: string; de: string }[]; decision?: SafetyDecision; onAccept: (edited?: string) => void; onReject: () => void; onUndo: () => void }

function Draft({ text, conf, why, doubts, germanRules, decision, onAccept, onReject, onUndo }: DraftProps) {
  const { t } = useTranslation("safety");
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(text);
  const shown = decision?.text ?? text;
  const d = decision?.action === "confirmed" ? "accepted" : decision?.action === "rejected" ? "rejected" : null;
  return (
    <article className={`ai ${d ?? ""} ${!d && confidenceBand(conf) !== "high" ? "flag" : ""}`} data-testid="draft">
      <div className="ai-row sf-split">
        <div className="ai-main">
          <div className="ai-kind">{t("draft.kind")}</div>
          <p>{t("draft.why", { reason: why })}</p>
          {doubts.length > 0 && <ul className="sf-doubts">{doubts.map((x) => <li key={x}>{x}</li>)}</ul>}
          <p className="sf-lang">{t("draft.lang")}</p>
          {editing && !d ? (
            <div className="sf-edit">
              <label htmlFor="sf-edit" className="small">{t("draft.editLabel")}</label>
              <textarea id="sf-edit" lang="sr" value={val} rows={14} onChange={(e) => setVal(e.target.value)} data-testid="draft-edit" />
              <div className="ai-btns">
                <Button variant="ok" disabled={!val.trim()} onClick={() => { setEditing(false); onAccept(val.trim() === text.trim() ? undefined : val); }}>{t("draft.saveEdit")}</Button>
                <Button onClick={() => { setEditing(false); setVal(text); }}>{t("common:template.cancel")}</Button>
              </div>
            </div>
          ) : (
            <pre className="sf-doc" lang="sr" data-testid="draft-text">{shown}</pre>
          )}
          {decision?.text && <p className="tag info">{t("draft.edited")}</p>}
          <details className="sf-rules">
            <summary>{t("draft.rulesDe")}</summary>
            <ul lang="de">{germanRules.map((r) => <li key={r.ref}><b>{r.ref}</b> {r.de}</li>)}</ul>
          </details>
        </div>
        <div className="ai-side">
          <ConfidenceChip value={conf} />
          <ConfidenceMeter value={conf} />
          {!editing || d ? (
            <DecisionButtons
              decision={d}
              labels={{ accept: t("draft.accept"), reject: t("draft.reject"), undo: t("common:template.undo"), accepted: decision?.text ? t("draft.acceptedEdited") : t("draft.accepted"), rejected: t("draft.rejected") }}
              onAccept={() => onAccept()}
              onReject={onReject}
              onUndo={onUndo}
              other={!d ? <Button data-testid="draft-edit-btn" onClick={() => { setVal(text); setEditing(true); }}>{t("draft.edit")}</Button> : undefined}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Safety({ dto, home }: { dto: SafetyDto; home: Home }) {
  const { t, i18n } = useTranslation("safety");
  const tx = useText();
  const data: SafetyData = dto.data;
  const locale = localeOf(i18n.language);
  const persist = { saved: dto.state, save: api.safety.save } as unknown as Persist<SafetyState>;
  const { state, decisions, log, update, decide, undo } = useDecisionStore<SafetyDecision, SafetyLog, Extra>(persist, { picks: {} });
  const [site, setSite] = useState<SiteId>(data.crews[0].site);

  const crew = data.crews.find((c) => c.site === site)!;
  const picks = state.picks[site] ?? [];
  const draftDec = decisions[draftId(site)];
  const accepted = draftDec?.action === "confirmed";
  const status = briefingStatus(picks.length, draftDec?.action);
  const topics = pickedTopics(data.topics, draftDec?.topics ?? picks);
  const week = weekLabel(data.week.from, data.week.to);
  const siteSr = (s: SiteId) => { const x = home.sites.find((y) => y.id === s); return `${s} ${x ? x.city.sr : ""}`.trim(); };
  const text = draftText({ site: siteSr(site), week, rules: crew.rules, topics });
  const conf = draftConfidence(topics);
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const isOk = (s: SiteId, w: PersonId) => decisions[okId(s, w)]?.action === "confirmed";
  const count = crewCount(crew.workers, (w) => isOk(site, w));
  const name = (w: string) => personName(home, w, tx);

  const statusOfSite = (c: SiteCrew) => {
    const s = briefingStatus((state.picks[c.site] ?? []).length, decisions[draftId(c.site)]?.action);
    const n = crewCount(c.workers, (w) => isOk(c.site, w)).confirmed;
    return s === "accepted" ? t("site.confirmed", { n, total: c.workers.length }) : t(`status.${s}`);
  };

  // ---- changes: every decision is logged with time and who ----
  const togglePick = (k: TopicKey) => {
    if (draftDec) return;
    update((s) => {
      const cur = s.picks[site] ?? [];
      return { ...s, picks: { ...s.picks, [site]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } };
    });
  };
  const decideDraft = (action: "confirmed" | "rejected", edited?: string) => {
    const at = new Date();
    const keys = topics.map((x) => x.key);
    decide(draftId(site), { action, at, topics: keys, ...(edited ? { text: edited } : {}) }, () => ({ at, id: draftId(site), action, meta: { kind: "draft", site, topics: keys, edited: !!edited } }));
  };
  // Taking the briefing back also cancels the confirmations given for it (each one logged).
  const undoDraft = () => {
    const at = new Date();
    update((s) => {
      const d = { ...s.decisions };
      const entries: SafetyLog[] = [];
      for (const w of crew.workers) {
        const id = okId(site, w);
        if (d[id]) { delete d[id]; entries.push({ at, id, action: "cancelled", meta: { kind: "confirm", site, worker: w } }); }
      }
      delete d[draftId(site)];
      entries.push({ at, id: draftId(site), action: "undone", meta: { kind: "draft", site } });
      return { ...s, decisions: d, log: [...entries, ...s.log] };
    });
  };
  const confirmWorker = (w: PersonId) => {
    if (!accepted) return;
    const at = new Date();
    decide(okId(site, w), { action: "confirmed", at }, () => ({ at, id: okId(site, w), action: "confirmed", meta: { kind: "confirm", site, worker: w } }));
  };
  const undoWorker = (w: PersonId) => undo(okId(site, w), () => ({ at: new Date(), id: okId(site, w), action: "undone", meta: { kind: "confirm", site, worker: w } }));

  // ---- shared parts of every step ----
  const head = (
    <>
      <div className="card sf-head">
        <p className="sf-week">{t("week", { week })}</p>
        <SitePicker crews={data.crews} home={home} site={site} setSite={setSite} statusOf={statusOfSite} />
        <p className="muted small sf-crew">{t("site.crew", { names: crew.workers.map(name).join(", "), foreman: name(crew.foreman) })}</p>
      </div>
      <KpiTiles
        items={[
          { label: t("kpi.confirmed"), value: count.confirmed, unit: `/ ${crew.workers.length}`, tone: accepted && !count.missing.length ? "good" : undefined },
          { label: t("kpi.missing"), value: count.missing.length, tone: count.missing.length ? "warn" : "good" },
          { label: t("kpi.status"), value: <span className="sf-kpi-word" data-testid="kpi-status">{t(`status.${status}`)}</span>, tone: status === "accepted" ? "good" : status === "draft" ? "ai" : status === "rejected" ? "warn" : undefined },
        ]}
      />
    </>
  );

  const why = t("draft.whyText", { n: topics.length, refs: topics.map((x) => x.rule.ref).join(", "), rules: crew.rules });
  const doubts = topics.filter((x) => x.doubt).map((x) => `${tx(x.label)} (${x.conf}%): ${tx(x.doubt!)}`);

  const rows: AuditRow[] = log.map((e, i) => {
    const label =
      e.action === "undone" ? t("log.undone")
      : e.action === "cancelled" ? t("log.cancelled")
      : e.meta.kind === "confirm" ? t("log.confirmed")
      : e.action === "rejected" ? t("log.draftNo")
      : e.meta.edited ? t("log.draftEdited") : t("log.draftOk");
    const c = data.crews.find((x) => x.site === e.meta.site);
    return {
      key: `${e.at.getTime()}-${i}`,
      time: time(e.at),
      action: e.action === "cancelled" ? "undone" : e.action,
      actionLabel: label,
      title: e.meta.worker ? name(e.meta.worker) : t("log.briefing"),
      subject: siteLabel(home, e.meta.site, tx),
      change: e.meta.topics?.length ? pickedTopics(data.topics, e.meta.topics).map((x) => tx(x.label)).join(", ") : undefined,
      by: e.meta.kind === "confirm" && e.action === "confirmed" ? t("log.onPhone", { name: c ? name(c.foreman) : "" }) : t("log.foreman", { name: c ? name(c.foreman) : "" }),
    };
  });

  const steps = [
    {
      label: t("steps.topics"),
      render: () => (
        <>
          <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
          <p className="sf-banner" role="note">{t("banner")}</p>
          {head}
          <div className="card">
            <h3>{t("topics.title")}</h3>
            <p className="muted small">{t("topics.lead", { rules: crew.rules })}</p>
            {draftDec && <p className="sf-locked" role="note">{t("topics.locked")}</p>}
            <ul className="sf-topics" data-testid="topics">
              {data.topics.map((x) => {
                const on = (draftDec?.topics ?? picks).includes(x.key);
                return (
                  <li key={x.key}>
                    <label className={`sf-topic ${on ? "on" : ""}`}>
                      <input type="checkbox" checked={on} disabled={!!draftDec} onChange={() => togglePick(x.key)} data-testid={`topic-${x.key}`} />
                      <span><b>{tx(x.label)}</b><small className="muted">{t("topics.rule", { ref: x.rule.ref })}</small></span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="muted small">{t("topics.count", { n: picks.length })}</p>
          </div>
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.draft"),
      render: () => (
        <>
          {head}
          <div className="card">
            <h3>{t("draft.title")}</h3>
            <p className="muted small">{t("draft.lead")}</p>
            {topics.length === 0 ? <NoTopics /> : (
              <Draft
                key={`${site}-${text}`}
                text={text}
                conf={conf}
                why={why}
                doubts={doubts}
                germanRules={topics.map((x) => ({ ref: x.rule.ref, de: x.rule.de }))}
                decision={draftDec}
                onAccept={(edited) => decideDraft("confirmed", edited)}
                onReject={() => decideDraft("rejected")}
                onUndo={undoDraft}
              />
            )}
          </div>
          <StepActions />
        </>
      ),
    },
    {
      label: t("steps.crew"),
      render: () => (
        <>
          {head}
          <div className="card">
            <h3>{t("crew.title")}</h3>
            <p className="muted small">{t("crew.lead")}</p>
            {!accepted && <p className="sf-locked" role="note">{t("crew.needBriefing")}</p>}
            <ul className="sf-crewlist" data-testid="crew">
              {crew.workers.map((w) => {
                const d = decisions[okId(site, w)];
                const ok = d?.action === "confirmed";
                return (
                  <li key={w} className={`sf-worker ${ok ? "ok" : ""}`} data-testid={`worker-${w}`}>
                    <div className="sf-who">
                      <strong>{name(w)}</strong>
                      {w === crew.foreman && <small className="muted">{t("crew.foreman")}</small>}
                    </div>
                    {ok ? (
                      <span className="tag ok"><i aria-hidden="true">✓ </i>{t("crew.confirmedAt", { time: time(d.at) })}</span>
                    ) : (
                      <span className="tag warn"><i aria-hidden="true">◆ </i>{t("crew.missing")}</span>
                    )}
                    <div className="sf-act">
                      {ok ? (
                        <Button variant="link" onClick={() => undoWorker(w)}>{t("common:template.undo")}</Button>
                      ) : (
                        <Button variant="ok" disabled={!accepted} aria-label={t("crew.confirmFor", { name: name(w) })} data-testid={`confirm-${w}`} onClick={() => confirmWorker(w)}>{t("crew.confirm")}</Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {accepted && (count.missing.length ? (
              <p className="sf-missing" data-testid="missing">{t("crew.missingList", { names: count.missing.map(name).join(", ") })}</p>
            ) : (
              <EmptyState title={t("crew.allDone")} text={t("crew.allDoneText")} />
            ))}
          </div>
          <AuditLog rows={rows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />
          <StepActions />
        </>
      ),
    },
  ];
  return <ModulePage slug="safety" lead={t("lead")} steps={steps} />;
}

export default function SafetyScreen() {
  return moduleRoutes(
    "safety",
    <ApiScreen load={api.safety.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Safety dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
