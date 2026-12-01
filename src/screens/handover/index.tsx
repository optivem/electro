import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { Button } from "@/components/ui/button";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ModulePage, StepActions, useStepNav } from "@/module-template/ModulePage";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { KpiTiles } from "@/module-template/KpiTiles";
import { ConfidenceChip, ConfidenceMeter } from "@/module-template/confidence";
import { DecisionButtons } from "@/module-template/DecisionButtons";
import { StickyAction } from "@/module-template/StickyAction";
import { ValidationIssue } from "@/module-template/ValidationIssue";
import { AuditLog, type AuditRow } from "@/module-template/AuditLog";
import { useDecisions, type Decision, type Decisions, type DecisionsState, type LogEntry, type Persist } from "@/module-template/useDecisions";
import { api } from "@/lib/api";
import { langOf, localeOf } from "@/i18n";
import type { HandoverDto, HomeDto, Text } from "@/lib/contracts";
import type { HandoverData } from "./data";
import {
  PAD, ROLES, draftDe, draftId, draftOk, isReady, nameOk, openDefects, protocolDe, signId, signatureOk, strokePath,
  type Role, type Signed, type Stroke,
} from "./logic";
import "./style.css";

/** `draft`: the project lead on the AI's draft (accepted as is, edited, rejected); `sign`: a person signed on the pad. */
interface Meta { kind: "draft" | "sign"; section: string; how?: "accepted" | "edited" | "rejected"; text?: string; role?: Role; name?: string; strokes?: Stroke[] }
type Decide = (id: string, action: "confirmed" | "rejected" | "undone", meta: Meta) => void;
type Home = HomeDto["data"];
type Sig = Signed & { strokes: Stroke[] };

function useFmt() {
  const { t, i18n } = useTranslation("handover");
  const lang = langOf(i18n.language);
  const locale = localeOf(i18n.language);
  return { t, tx: (x: Text) => x[lang], locale };
}

/** Everything the steps need per section, after the decisions and signatures made on this screen. */
function derive(data: HandoverData, home: Home, decisions: Decisions, log: LogEntry<Meta>[], company: string) {
  const cur = (id: string) => (decisions[id] ? log.find((e) => e.id === id && e.action !== "undone") : undefined);
  return data.sections.map((s) => {
    const site = home.sites.find((x) => x.id === s.site);
    const docName = site?.docName ?? s.site;
    const d = cur(draftId(s.id));
    const draft = d ? { action: d.action, how: d.meta?.how ?? "accepted", text: d.meta?.text } : null;
    const approved = draft?.action === "confirmed";
    const signed: Partial<Record<Role, Sig>> = {};
    for (const r of ROLES) {
      const e = cur(signId(s.id, r));
      if (e) signed[r] = { name: e.meta?.name ?? "", at: e.at, strokes: e.meta?.strokes ?? [] };
    }
    const nSigned = ROLES.filter((r) => signed[r]).length;
    const body = draft?.text ?? draftDe(s, { docName, company, date: data.date });
    return { s, site, docName, ready: isReady(s), draft, approved, signed, nSigned, handed: approved && nSigned === ROLES.length, body };
  });
}
type Row = ReturnType<typeof derive>[number];

function Banner() {
  const { t } = useFmt();
  return <p className="ho-banner" role="note" data-testid="handover-banner">{t("banner")}</p>;
}

function Kpis({ rows }: { rows: Row[] }) {
  const { t } = useFmt();
  const ready = rows.filter((r) => r.ready);
  const n = ready.length;
  const sigs = ready.reduce((a, r) => a + (r.approved ? r.nSigned : 0), 0);
  return (
    <div data-testid="kpis">
      <KpiTiles
        items={[
          { label: t("kpi.ready"), value: <span data-testid="kpi-ready">{`${n}/${rows.length}`}</span>, tone: n < rows.length ? "warn" : "good" },
          { label: t("kpi.drafts"), value: <span data-testid="kpi-drafts">{`${ready.filter((r) => r.approved).length}/${n}`}</span>, tone: "ai" },
          { label: t("kpi.signatures"), value: <span data-testid="kpi-signatures">{`${sigs}/${n * ROLES.length}`}</span> },
          { label: t("kpi.handed"), value: <span data-testid="kpi-handed">{`${ready.filter((r) => r.handed).length}/${n}`}</span>, tone: "good" },
        ]}
      />
    </div>
  );
}

function SectionCard({ row, home }: { row: Row; home: Home }) {
  const { t, tx } = useFmt();
  const { s, site, ready } = row;
  const open = openDefects(s);
  const by = home.people.find((p) => p.id === s.report.by);
  const r = s.report;
  return (
    <article className="card ho-section" data-testid={`section-${s.id}`} data-ready={ready}>
      <div className="ho-head">
        <h3>{tx(s.name)}</h3>
        <span className={`tag ${ready ? "ok" : "bad"}`} data-testid={`status-${s.id}`}>{ready ? t("section.ready") : t("section.blocked")}</span>
      </div>
      <p className="muted small ho-where">{t("section.where", { site: `${s.site} ${site ? tx(site.city) : ""}`.trim(), doc: row.docName })}</p>
      <ul className="ho-checks">
        <li className={open.length ? "bad" : "ok"}>
          <span className="ho-mark" aria-hidden="true">{open.length ? "✗" : "✓"}</span>
          <div className="ho-check-body">
            <b>{t("check.defects")}</b>{" "}
            <span>{s.defects.length === 0 ? t("check.defectsNone") : open.length ? t("check.defectsOpen", { n: open.length, total: s.defects.length }) : t("check.defectsClosed", { n: s.defects.length })}</span>
            {s.defects.length > 0 && (
              <ul className="ho-defects">
                {s.defects.map((d) => (
                  <li key={d.id}>
                    <b>{d.id}</b> <span>{tx({ en: d.en, de: d.de, sr: d.sr })}</span>{" "}
                    <span className={`tag ${d.status === "open" ? "warn" : "ok"}`}>{t(`check.${d.status}`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
        <li className={r.released ? "ok" : "bad"}>
          <span className="ho-mark" aria-hidden="true">{r.released ? "✓" : "✗"}</span>
          <div className="ho-check-body">
            <b>{t("check.report")}</b>{" "}
            <span lang="de">{r.ref}</span>{" · "}
            <span>{r.released
              ? (r.releasedOn ? t("check.reportReleasedOn", { date: r.releasedOn.split("-").reverse().join(".") }) : t("check.reportReleased"))
              : t("check.reportOpen", { n: r.open })}</span>
            {by && <small className="muted"> · {tx(by.name)}</small>}
          </div>
        </li>
      </ul>
      {open.length > 0 && (
        <ValidationIssue
          field={t("block.defects.field")}
          seen={t("block.defects.seen", { n: open.length, ids: open.map((d) => d.id).join(", ") })}
          expected={t("block.defects.expected")}
          reason={t("block.defects.reason")}
          source="list"
          fix={{ text: <>{t("block.defects.fix")} <Link to="/defects">{t("block.defects.link")}</Link></> }}
          issue="defects_open"
        />
      )}
      {!r.released && (
        <ValidationIssue
          field={t("block.report.field")}
          seen={t("block.report.seen", { n: r.open })}
          expected={t("block.report.expected")}
          reason={t("block.report.reason")}
          source="meter"
          fix={{ text: <>{t("block.report.fix")} <Link to="/tests#step-2">{t("block.report.link")}</Link></> }}
          issue="report_released"
        />
      )}
    </article>
  );
}

function Readiness({ rows, home }: { rows: Row[]; home: Home }) {
  const { t } = useFmt();
  return (
    <>
      <p className="muted small ho-meta">{t("readiness.lead")}</p>
      {rows.map((r) => <SectionCard key={r.s.id} row={r} home={home} />)}
    </>
  );
}

function NotReady({ row }: { row: Row }) {
  const { t, tx } = useFmt();
  const { go } = useStepNav();
  return (
    <p className="ho-notready" data-testid={`notready-${row.s.id}`}>
      <span className="tag bad">{t("section.blocked")}</span> <b>{tx(row.s.name)}</b> · {t("draft.notReady")}{" "}
      <Button variant="link" onClick={() => go(0)}>{t("draft.goReadiness")}</Button>
    </p>
  );
}

function DraftCard({ row, decide }: { row: Row; decide: Decide }) {
  const { t, tx } = useFmt();
  const uid = useId();
  const { s, draft, nSigned } = row;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(row.body);
  const [tried, setTried] = useState(false);
  const meta = (how: Meta["how"], edited?: string): Meta => ({ kind: "draft", section: s.id, how, ...(edited ? { text: edited } : {}) });
  const decision = draft ? (draft.action === "confirmed" ? "accepted" : "rejected") : null;
  const locked = nSigned > 0;

  const save = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!draftOk(text)) return;
    decide(draftId(s.id), "confirmed", meta("edited", text.trim()));
    setEditing(false);
  };

  return (
    <article className={`ai ho-draft ${decision ?? ""}`} data-testid={`draft-${s.id}`}>
      <div className="ai-kind">{t("draft.kind")}</div>
      <p className="ai-line"><strong>{tx(s.name)}</strong></p>
      <div className="ho-why">
        <p className="ho-why-text">{t("draft.why", { reason: tx(s.reason) })}</p>
        <div className="ho-conf"><ConfidenceChip value={s.conf} /><ConfidenceMeter value={s.conf} /></div>
      </div>
      {editing ? (
        <form className="ho-form" onSubmit={save} noValidate data-testid={`edit-${s.id}`}>
          <label htmlFor={`${uid}-text`}>{t("draft.label")}</label>
          <textarea id={`${uid}-text`} lang="de" rows={14} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={tried && !draftOk(text)} data-testid="draft-text" />
          {tried && !draftOk(text) && (
            <ValidationIssue field={t("draft.err.field")} seen={text.trim()} mono={false} expected={t("draft.err.expected")} reason={t("draft.err.reason")} source="user" fix={{ text: t("draft.err.fix") }} issue="draft_empty" alert />
          )}
          <StickyAction>
            <div className="ho-btns">
              <Button variant="ok" type="submit" data-testid="draft-save">{t("draft.save")}</Button>
              <Button variant="link" onClick={() => { setEditing(false); setTried(false); setText(row.body); }}>{t("draft.cancel")}</Button>
            </div>
          </StickyAction>
        </form>
      ) : (
        <pre className="ho-doc" lang="de" data-testid={`draft-doc-${s.id}`}>{row.body}</pre>
      )}
      {!editing && (
        <>
          {draft?.how === "edited" && <p className="small"><span className="tag info">{t("draft.edited")}</span></p>}
          <StickyAction>
          <DecisionButtons
            decision={decision}
            labels={{ accept: t("draft.accept"), reject: t("draft.reject"), undo: t("draft.undo"), accepted: t("draft.accepted"), rejected: t("draft.rejected") }}
            onAccept={() => decide(draftId(s.id), "confirmed", meta("accepted"))}
            onReject={() => decide(draftId(s.id), "rejected", meta("rejected"))}
            onUndo={() => { if (!locked) decide(draftId(s.id), "undone", meta(draft?.how, draft?.text)); }}
            blocked={{ undo: locked }}
            other={decision ? undefined : <Button onClick={() => { setText(row.body); setEditing(true); }} data-testid={`draft-edit-${s.id}`}>{t("draft.edit")}</Button>}
            acceptAttrs={{ "data-testid": `draft-accept-${s.id}` }}
            undoAttrs={{ "data-testid": `draft-undo-${s.id}` }}
          />
          </StickyAction>
          {locked && <p className="muted small">{t("draft.locked")}</p>}
        </>
      )}
    </article>
  );
}

function Drafts({ rows, decide }: { rows: Row[]; decide: Decide }) {
  const { t } = useFmt();
  return (
    <div className="card">
      <h3>{t("draft.title")}</h3>
      <p className="muted small">{t("draft.lead")}</p>
      <div className="ai-list">
        {rows.map((r) => (r.ready ? <DraftCard key={r.s.id} row={r} decide={decide} /> : <NotReady key={r.s.id} row={r} />))}
      </div>
    </div>
  );
}

/** A simple signature pad: a canvas for finger, pen or mouse. People sign here, never the AI. */
function SignaturePad({ value, onChange, label, testid, invalid }: { value: Stroke[]; onChange: (s: Stroke[]) => void; label: string; testid: string; invalid: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cur = useRef<Stroke | null>(null);

  const pen = (g: CanvasRenderingContext2D, c: HTMLCanvasElement) => {
    g.strokeStyle = getComputedStyle(c).color;
    g.lineWidth = 3;
    g.lineCap = "round";
    g.lineJoin = "round";
  };
  const redraw = useCallback((strokes: Stroke[]) => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    g.clearRect(0, 0, PAD.w, PAD.h);
    pen(g, c);
    for (const s of strokes) {
      g.beginPath();
      g.moveTo(s[0], s[1]);
      if (s.length === 2) g.lineTo(s[0] + 0.1, s[1]);
      for (let i = 2; i < s.length; i += 2) g.lineTo(s[i], s[i + 1]);
      g.stroke();
    }
  }, []);
  useEffect(() => redraw(value), [value, redraw]);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) * PAD.w) / r.width), Math.round(((e.clientY - r.top) * PAD.h) / r.height)];
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    cur.current = point(e);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const s = cur.current;
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!s || !c || !g) return;
    const [x, y] = point(e);
    const lx = s[s.length - 2], ly = s[s.length - 1];
    if (Math.hypot(x - lx, y - ly) < 2) return;
    s.push(x, y);
    pen(g, c);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(x, y);
    g.stroke();
  };
  const up = () => {
    if (!cur.current) return;
    const s = cur.current;
    cur.current = null;
    onChange([...value, s]);
  };

  return (
    <canvas
      ref={ref}
      className="ho-pad"
      width={PAD.w}
      height={PAD.h}
      aria-label={label}
      aria-invalid={invalid}
      data-testid={testid}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  );
}

function SignatureImage({ strokes, label }: { strokes: Stroke[]; label: string }) {
  return (
    <svg className="ho-sigimg" viewBox={`0 0 ${PAD.w} ${PAD.h}`} role="img" aria-label={label}>
      <path d={strokePath(strokes)} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SignBlock({ row, role, defaultName, decide }: { row: Row; role: Role; defaultName: string; decide: Decide }) {
  const { t, locale } = useFmt();
  const uid = useId();
  const { s } = row;
  const sig = row.signed[role];
  const [name, setName] = useState(defaultName);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [tried, setTried] = useState(false);
  const who = t(`role.${role}`);
  const tid = `${s.id}-${role}`;

  if (sig) {
    const meta: Meta = { kind: "sign", section: s.id, role, name: sig.name, strokes: sig.strokes };
    return (
      <div className="ho-signer signed" data-testid={`signed-${tid}`}>
        <p className="ho-role">{who}</p>
        <SignatureImage strokes={sig.strokes} label={t("sign.imageOf", { name: sig.name })} />
        <p className="small">
          <span className="tag approved">{t("sign.signed")}</span>{" "}
          {t("sign.signedBy", { name: sig.name, time: sig.at.toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) })}
        </p>
        <Button variant="link" onClick={() => decide(signId(s.id, role), "undone", meta)} data-testid={`unsign-${tid}`}>{t("sign.undo")}</Button>
      </div>
    );
  }

  const padBad = !signatureOk(strokes);
  const nameBad = !nameOk(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (padBad || nameBad) return;
    decide(signId(s.id, role), "confirmed", { kind: "sign", section: s.id, role, name: name.trim(), strokes });
  };

  return (
    <form className="ho-signer" onSubmit={submit} noValidate data-testid={`signer-${tid}`} data-sticky-scope>
      <p className="ho-role">{who}</p>
      <div className="ho-input">
        <label htmlFor={`${uid}-name`}>{t("sign.name")}</label>
        <input id={`${uid}-name`} type="text" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && nameBad} data-testid={`name-${tid}`} />
        {tried && nameBad && (
          <ValidationIssue field={t("sign.err.nameField")} seen={name.trim()} mono={false} expected={t("sign.err.nameExpected")} reason={t("sign.err.nameReason")} source="user" fix={{ text: t("sign.err.nameFix") }} issue="name_missing" alert />
        )}
      </div>
      <div className="ho-input">
        <span className="ho-padlabel">{t("sign.pad")}</span>
        <SignaturePad value={strokes} onChange={setStrokes} label={t("sign.padLabel", { who })} testid={`pad-${tid}`} invalid={tried && padBad} />
        {tried && padBad && (
          <ValidationIssue field={t("sign.err.padField", { who })} seen="" expected={t("sign.err.padExpected")} reason={t("sign.err.padReason")} source="user" fix={{ text: t("sign.err.padFix") }} issue="signature_missing" alert />
        )}
      </div>
      <StickyAction>
        <div className="ho-btns">
          <Button variant="ok" type="submit" data-testid={`sign-${tid}-save`}>{t("sign.save")}</Button>
          <Button onClick={() => setStrokes([])} data-testid={`clear-${tid}`}>{t("sign.clear")}</Button>
        </div>
      </StickyAction>
    </form>
  );
}

function Signatures({ rows, lead, decide }: { rows: Row[]; lead: string; decide: Decide }) {
  const { t, tx } = useFmt();
  const { go } = useStepNav();
  return (
    <>
      {rows.map((row) => {
        const { s } = row;
        if (!row.ready) return <NotReady key={s.id} row={row} />;
        const names: Record<Role, string> = { customer: s.customerRep, lead };
        return (
          <article className="card ho-sign" key={s.id} data-testid={`sign-${s.id}`}>
            <h3>{tx(s.name)}</h3>
            {!row.approved ? (
              <p className="ho-notready">
                <span className="tag warn">{t("sign.needDraft")}</span>{" "}
                <Button variant="link" onClick={() => go(1)}>{t("sign.goDraft")}</Button>
              </p>
            ) : (
              <>
                <p className="muted small">{t("sign.lead")}</p>
                <div className="ho-signers">
                  {ROLES.map((r) => <SignBlock key={r} row={row} role={r} defaultName={names[r]} decide={decide} />)}
                </div>
                <p className={`tag ${row.handed ? "approved" : "warn"}`} data-testid={`handed-${s.id}`} data-handed={row.handed}>
                  {row.handed ? t("sign.handed") : t("sign.waiting", { n: ROLES.length - row.nSigned })}
                </p>
                <h4 className="ho-doc-title">{t("sign.doc")}</h4>
                <pre className="ho-doc" lang="de" data-testid={`protocol-${s.id}`}>{protocolDe(row.body, row.signed, names)}</pre>
              </>
            )}
          </article>
        );
      })}
    </>
  );
}

function Handover({ dto, home }: { dto: HandoverDto; home: Home }) {
  const { t, tx, locale } = useFmt();
  const data = dto.data;
  const { decisions, log, decide } = useDecisions<Meta>({ saved: dto.state, save: api.handover.save } as unknown as Persist<DecisionsState<Decision, LogEntry<Meta>>>);
  const rows = derive(data, home, decisions, log, t("common:company"));
  const lead = tx(data.lead);

  const auditRows: AuditRow[] = log.map((e, i) => {
    const sec = data.sections.find((x) => x.id === e.meta?.section);
    const sign = e.meta?.kind === "sign";
    return {
      key: `${e.at.getTime()}-${i}`,
      time: e.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
      action: e.action,
      actionLabel: e.action === "undone" ? t("log.undone") : sign ? t("log.signed") : t(`log.${e.meta?.how ?? "accepted"}`),
      title: sec ? tx(sec.name) : e.id,
      subject: sign && e.meta?.role ? t(`role.${e.meta.role}`) : t("log.draft"),
      by: sign ? e.meta?.name : lead,
    };
  });
  const audit = <AuditLog rows={auditRows} title={t("log.title")} lead={t("log.lead")} empty={t("log.empty")} />;

  const steps = [
    {
      label: t("steps.readiness"),
      render: () => (<><ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote><Banner /><Kpis rows={rows} /><Readiness rows={rows} home={home} /><StepActions /></>),
    },
    {
      label: t("steps.draft"),
      render: () => (<><Banner /><Kpis rows={rows} /><Drafts rows={rows} decide={decide} />{audit}<StepActions /></>),
    },
    {
      label: t("steps.signatures"),
      render: () => (<><Banner /><Kpis rows={rows} /><Signatures rows={rows} lead={lead} decide={decide} />{audit}<StepActions /></>),
    },
  ];
  return <ModulePage slug="handover" lead={t("lead")} steps={steps} />;
}

export default function HandoverScreen() {
  return moduleRoutes(
    "handover",
    <ApiScreen load={api.handover.get}>{(dto) => <ApiScreen load={api.home.get}>{(home) => <Handover dto={dto} home={home.data} />}</ApiScreen>}</ApiScreen>,
  );
}
