import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { PageHead } from "@/module-template/PageHead";
import { KpiTiles } from "@/module-template/KpiTiles";
import { StackTable } from "@/module-template/StackTable";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import { langOf } from "@/i18n";
import type { AutomationMapDto, Text } from "@/lib/contracts";
import { useFormat } from "@/lib/format";
import type { AutomationMapData, Process } from "./data";
import { QUADRANTS, priority, quadrantOf, ranked, totalHours, type Quadrant } from "./logic";
import { ConnectsInline } from "@/module-template/ConnectsTo";
import { connectsOf } from "@/registry/modules";
import { EmptyState } from "@/module-template/EmptyState";
import "./style.css";

type Data = AutomationMapData;

function useText() {
  const { i18n } = useTranslation("automation-map");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

const QUAD_TAG: Record<Quadrant, string> = { first: "ok", plan: "info", along: "", later: "" };

function QuadTag({ q }: { q: Quadrant }) {
  const { t } = useTranslation("automation-map");
  return <span className={`tag ${QUAD_TAG[q]}`}>{t(`quad.short.${q}`)}</span>;
}

function DemoCell({ p }: { p: Process }) {
  const { t } = useTranslation("automation-map");
  return p.demo.kind === "module"
    ? <Link to={`/${p.demo.slug}`} className="tag info am-demo">{t("score.inDemo")}</Link>
    : <span className="tag">{t("score.idea")}</span>;
}

function Scores({ data }: { data: Data }) {
  const { t } = useTranslation("automation-map");
  const tx = useText();
  const { int } = useFormat();
  return (
    <section className="card">
      <h2 className="as-h3">{t("score.title")}</h2>
      <p className="muted small">{t("score.lead")}</p>
      <StackTable
        className="am-table"
        columns={[
          { label: t("score.process"), role: "party" },
          { label: t("score.hours"), role: "amount", className: "num" },
          { label: t("score.impact"), className: "num" },
          { label: t("score.effort"), className: "num" },
          { label: t("score.priority"), role: "date", className: "num" },
          { label: t("score.demo"), role: "status" },
          { label: t("common:connects.title"), role: "note", className: "am-connects" },
        ]}
        rows={data.processes.map((p) => ({
          key: p.id,
          cells: [tx(p.name), `${int(p.hoursPerMonth)} h`, int(p.impact), int(p.effort), int(priority(p.impact, p.effort)), <DemoCell p={p} />, <ConnectsInline connects={connectsOf(p.demo.kind === "module" ? p.demo.slug : p.id)} />],
        }))}
      />
    </section>
  );
}

// Plot geometry (SVG user units): scores 0–10 map onto the plot area.
const X0 = 44, X1 = 308, Y0 = 14, Y1 = 214;
const px = (effort: number) => X0 + (effort / 10) * (X1 - X0);
const py = (impact: number) => Y1 - (impact / 10) * (Y1 - Y0);

function Quadrants({ data, order }: { data: Data; order: Process[] }) {
  const { t } = useTranslation("automation-map");
  const tx = useText();
  const th = data.thresholds;
  const xs = px(th.effort + 0.5), ys = py(th.impact - 0.5);
  const rank = (p: Process) => order.indexOf(p) + 1;
  const corner: Record<Quadrant, { x: number; y: number; anchor: "start" | "end" }> = {
    first: { x: X0 + 6, y: Y0 + 14, anchor: "start" },
    plan: { x: X1 - 6, y: Y0 + 14, anchor: "end" },
    along: { x: X0 + 6, y: Y1 - 8, anchor: "start" },
    later: { x: X1 - 6, y: Y1 - 8, anchor: "end" },
  };
  return (
    <section className="card">
      <h2 className="as-h3">{t("quad.title")}</h2>
      <p className="muted small">{t("quad.lead")}</p>
      <svg className="am-chart" viewBox="0 0 320 250" role="img" aria-labelledby="am-chart-title" data-testid="quadrant">
        <title id="am-chart-title">{t("quad.chart")}</title>
        <rect className="am-q-first" x={X0} y={Y0} width={xs - X0} height={ys - Y0} />
        <rect className="am-frame" x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} />
        <line className="am-split" x1={xs} y1={Y0} x2={xs} y2={Y1} />
        <line className="am-split" x1={X0} y1={ys} x2={X1} y2={ys} />
        {QUADRANTS.map((q) => (
          <text key={q} className={`am-qlabel ${q}`} x={corner[q].x} y={corner[q].y} textAnchor={corner[q].anchor}>{t(`quad.short.${q}`)}</text>
        ))}
        <text className="am-axis" x={(X0 + X1) / 2} y={240} textAnchor="middle">{t("quad.x")}</text>
        <text className="am-axis" x={14} y={(Y0 + Y1) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(Y0 + Y1) / 2})`}>{t("quad.y")}</text>
        <text className="am-tick" x={X0} y={Y1 + 14} textAnchor="middle">0</text>
        <text className="am-tick" x={X1} y={Y1 + 14} textAnchor="middle">10</text>
        <text className="am-tick" x={X0 - 6} y={Y0 + 4} textAnchor="end">10</text>
        {data.processes.map((p) => (
          <g key={p.id} className={`am-dot ${p.demo.kind}`}>
            <circle cx={px(p.effort)} cy={py(p.impact)} r={9} />
            <text x={px(p.effort)} y={py(p.impact) + 4} textAnchor="middle">{rank(p)}</text>
            <title>{`${rank(p)}. ${tx(p.name)}`}</title>
          </g>
        ))}
      </svg>
      <p className="muted small am-legend">
        <span className="am-key module" aria-hidden="true" /> {t("quad.legendModule")}
        <span className="am-key idea" aria-hidden="true" /> {t("quad.legendIdea")}
      </p>
      <div className="am-matrix">
        {QUADRANTS.map((q) => {
          const items = order.filter((p) => quadrantOf(p, th) === q);
          return (
            <div key={q} className={`am-quad ${q}`} data-quadrant={q}>
              <h3>{t(`quad.name.${q}`)}</h3>
              {items.length === 0 ? <EmptyState compact pending title={t("quad.none")} /> : (
                <ul>{items.map((p) => <li key={p.id}><b>{rank(p)}.</b> {tx(p.name)}</li>)}</ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Ranked({ data, order }: { data: Data; order: Process[] }) {
  const { t } = useTranslation("automation-map");
  const tx = useText();
  const { int } = useFormat();
  return (
    <section className="card">
      <h2 className="as-h3">{t("ranked.title")}</h2>
      <p className="muted small">{t("ranked.lead")}</p>
      <ol className="am-ranked" data-testid="ranked">
        {order.map((p, i) => (
          <li key={p.id} data-process={p.id}>
            <span className="am-rank" aria-hidden="true">{i + 1}</span>
            <div className="am-rank-main">
              <div className="am-rank-top"><strong>{tx(p.name)}</strong><QuadTag q={quadrantOf(p, data.thresholds)} /></div>
              <p className="muted small">{t("ranked.why", { impact: int(p.impact), effort: int(p.effort), priority: int(priority(p.impact, p.effort)), hours: int(p.hoursPerMonth) })}</p>
              {p.demo.kind === "module" && <Link className="am-open" to={`/${p.demo.slug}`}>{t("ranked.open")}</Link>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function AutomationMapScreen({ dto }: { dto: AutomationMapDto }) {
  const { t } = useTranslation("automation-map");
  const { int } = useFormat();
  const data = dto.data;
  const order = ranked(data.processes);
  return (
    <>
      <main data-screen="automation-map">
        <PageHead slug="automation-map" lead={t("lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("kpi.processes"), value: int(data.processes.length) },
          { label: t("kpi.hours"), value: int(totalHours(data.processes)), unit: "h" },
          { label: t("kpi.first"), value: int(data.processes.filter((p) => quadrantOf(p, data.thresholds) === "first").length), tone: "good" },
          { label: t("kpi.demo"), value: int(data.processes.filter((p) => p.demo.kind === "module").length) },
        ]} />
        <Scores data={data} />
        <Quadrants data={data} order={order} />
        <Ranked data={data} order={order} />
      </main>
      <footer className="page-foot">{t("common:footer")}</footer>
    </>
  );
}

export default function AutomationMap() {
  return moduleRoutes("automation-map", <ApiScreen load={api.automationMap.get}>{(dto) => <AutomationMapScreen dto={dto} />}</ApiScreen>);
}
