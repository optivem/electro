import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { ApiScreen } from "@/components/ApiScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { langOf } from "@/i18n";
import { api } from "@/lib/api";
import type { FlowDto, Text } from "@/lib/contracts";
import { useFormat } from "@/lib/format";
import { roleDef } from "@/lib/roles";
import { AREA_ICONS, MODULES } from "@/registry/modules";
import type { FlowLane, FlowStep } from "./data";
import { maxSteps, numbered } from "./logic";
import "./style.css";

function useText() {
  const { i18n } = useTranslation("flow");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

function Step({ step, n }: { step: FlowStep; n: number }) {
  const { t } = useTranslation("flow");
  const common = useTranslation().t;
  const tx = useText();
  const Icon = MODULES.find((m) => m.slug === step.slug)?.icon;
  return (
    <li className="fl-step" data-step={step.slug}>
      <div className="fl-step-head">
        <span className="fl-n" aria-label={t("step", { n })}>{n}</span>
        <h3>{Icon && <Icon className="fl-ico" aria-hidden="true" />}<span>{common(`modules.${step.slug}`)}</span></h3>
      </div>
      <dl>
        <dt>{t("input")}</dt><dd>{tx(step.input)}</dd>
        <dt>{t("ai")}</dt><dd>{tx(step.ai)}</dd>
        <dt>{t("confirms")}</dt>
        <dd className="fl-roles">{step.confirms.map((r) => <span key={r} className="tag info" data-role={r}>{tx(roleDef(r).label)}</span>)}</dd>
      </dl>
      {step.demoNote && <p className="fl-note">{tx(step.demoNote)}</p>}
      <Link to={`/${step.slug}`} className="fl-open">
        {t("open")}: {common(`modules.${step.slug}`)}<ChevronRight aria-hidden="true" />
      </Link>
    </li>
  );
}

function Lane({ lane, first }: { lane: FlowLane; first: number }) {
  const { t } = useTranslation("flow");
  const common = useTranslation().t;
  const Icon = AREA_ICONS[lane.area];
  return (
    <section className="fl-lane" data-lane={lane.area} aria-labelledby={`fl-${lane.area}`} style={{ "--fl-span": lane.steps.length } as CSSProperties}>
      <header className="fl-lane-head">
        <h2 id={`fl-${lane.area}`}><Icon aria-hidden="true" />{common(`areas.${lane.area}`)}</h2>
        <p className="muted small">{t(`laneLead.${lane.area}`)}</p>
      </header>
      <ol className="fl-steps">
        {lane.steps.map((s, i) => <Step key={s.slug} step={s} n={first + i} />)}
      </ol>
    </section>
  );
}

function FlowScreen({ dto }: { dto: FlowDto }) {
  const { t } = useTranslation("flow");
  const tx = useText();
  const { locale } = useFormat();
  const data = dto.data;
  const date = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${data.date}T12:00:00`));
  return (
    <>
      <main data-screen="flow" style={{ "--fl-cols": maxSteps(data.lanes) } as CSSProperties}>
        <PageHead slug="flow" lead={t("lead")} />
        <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
        <p className="fl-day" data-testid="flow-day">{t("day", { site: data.site, place: tx(data.place), date, foreman: tx(data.foreman) })}</p>
        <div className="fl-lanes">
          {numbered(data.lanes).map(({ lane, first }) => <Lane key={lane.area} lane={lane} first={first} />)}
        </div>
      </main>
      <footer className="page-foot">{t("common:footer")}</footer>
    </>
  );
}

export default function Flow() {
  return moduleRoutes("flow", <ApiScreen load={api.flow.get}>{(dto) => <FlowScreen dto={dto} />}</ApiScreen>);
}
