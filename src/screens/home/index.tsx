import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { KpiTiles } from "@/module-template/KpiTiles";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { TechAdminQueue } from "./TechAdminQueue";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { api } from "@/lib/api";
import { langOf } from "@/i18n";
import type { HomeDto, Text } from "@/lib/contracts";
import { useFormat } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import { screenSlugs } from "@/router-data";
import { AREA_ICONS, type Area } from "@/registry/modules";
import { REPORT_TAG, modulesByArea, reportsOpen } from "./logic";
import "./style.css";

function TodaySites({ data }: { data: HomeDto["data"] }) {
  const { t, i18n } = useTranslation("home");
  const lang = langOf(i18n.language);
  const tx = (x: Text) => x[lang];
  const { int } = useFormat();
  return (
    <section className="card hm-sites">
      <h2 className="as-h3">{t("sites.title")}</h2>
      <p className="muted small">{t("sites.lead")}</p>
      <StackTable
        columns={[
          { label: t("sites.site"), role: "party" },
          { label: t("sites.work") },
          { label: t("sites.foreman"), role: "date" },
          { label: t("sites.crew"), role: "amount", className: "num" },
          { label: t("sites.report"), role: "status" },
        ]}
        rows={data.sites.map((s) => {
          const foreman = data.people.find((p) => p.id === s.foreman);
          const st = data.reportStatus[s.id];
          return {
            key: s.id,
            cells: [
              `${s.id} ${tx(s.city)}`,
              <span className="hm-work">{tx(s.work)}</span>,
              foreman ? tx(foreman.name) : "",
              int(s.crew),
              st === "sent"
                ? <span className={`tag ${REPORT_TAG[st]}`} data-report={st}>{t(`status.${st}`)}</span>
                : <Link to="/report" className={`tag ${REPORT_TAG[st]} hm-status`} data-report={st}>{t(`status.${st}`)}</Link>,
            ],
          };
        })}
      />
    </section>
  );
}

/** Area header on home: its line icon (decorative) and name. */
function AreaTitle({ area, label }: { area: Area; label: string }) {
  const Icon = AREA_ICONS[area];
  return <h2><Icon aria-hidden="true" />{label}</h2>;
}

function HomeScreen({ dto }: { dto: HomeDto }) {
  const { t } = useTranslation("home");
  const common = useTranslation().t;
  const { int } = useFormat();
  const title = common("modules.home");
  usePageTitle(title);
  const { sites, workers } = dto.data.today;
  const open = reportsOpen(dto.data.reportStatus);
  return (
    <>
      <main>
        <header className="page-head">
          <div className="page-head-text">
            <div className="eyebrow">{common("tagline")}</div>
            <h1>{title}</h1>
            <p className="lead">{t("lead")}</p>
          </div>
        </header>
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <div className="home-kpis">
          <KpiTiles items={[
            { label: t("kpi.sites"), value: int(sites) },
            { label: t("kpi.workers"), value: int(workers) },
            { label: t("kpi.reportsOpen"), value: int(open), tone: open > 0 ? "warn" : "good" },
            { label: t("kpi.saved"), value: int(dto.data.savedHoursMonth), unit: "h", tone: "good" },
          ]} />
        </div>
        <TodaySites data={dto.data} />
        <TechAdminQueue />
        <NeedsAttention />
        {modulesByArea(screenSlugs).map(({ area, modules }) => (
          <section key={area} className="tile-group">
            <AreaTitle area={area} label={common(`areas.${area}`)} />
            <div className="tiles hm-cards">
              {modules.map((m) => (
                <Link key={m.slug} to={`/${m.slug}`} className="tile hm-card" data-module={m.slug}>
                  <span className="hm-card-title"><span className="hm-ico" aria-hidden="true"><m.icon /></span>{common(`modules.${m.slug}`)}</span>
                  <span className="hm-desc">{t(`cards.${m.slug}`)}</span>
                  <span className="hm-open" aria-hidden="true">{t("open")} →</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </main>
      <footer className="page-foot">{common("footer")}</footer>
    </>
  );
}

export default function Home() {
  return <ApiScreen load={api.home.get}>{(dto) => <HomeScreen dto={dto} />}</ApiScreen>;
}
