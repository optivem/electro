import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { KpiTiles } from "@/module-template/KpiTiles";
import { NeedsAttention } from "@/module-template/NeedsAttention";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import type { HomeDto } from "@/lib/contracts";
import { useFormat } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import { screenSlugs } from "@/router-data";
import { modulesByArea } from "./logic";
import "./style.css";

function HomeScreen({ dto }: { dto: HomeDto }) {
  const { t } = useTranslation("home");
  const common = useTranslation().t;
  const { int } = useFormat();
  const title = common("modules.home");
  usePageTitle(title);
  const { sites, crews, workers } = dto.data.today;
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
            { label: t("kpi.crews"), value: int(crews) },
            { label: t("kpi.workers"), value: int(workers) },
          ]} />
        </div>
        <NeedsAttention />
        {modulesByArea(screenSlugs).map(({ area, modules }) => (
          <section key={area} className="tile-group">
            <h2>{common(`areas.${area}`)}</h2>
            <div className="tiles">
              {modules.map((m) => <Link key={m.slug} to={`/${m.slug}`} className="tile">{common(`modules.${m.slug}`)}</Link>)}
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
