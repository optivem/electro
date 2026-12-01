import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "@/module-template/attention.css";
import { api, DECISION_SAVED_EVENT, DEMO_RESET_EVENT } from "@/lib/api";
import { langOf } from "@/i18n";
import type { HomeDto } from "@/lib/contracts";
import { useFormat } from "@/lib/format";
import { useRole } from "@/lib/useRole";
import type { SiteId } from "./data";
import {
  FIELD_PERSON, REPORT_TAG, briefingOpen, handoversToSign, isFieldRole, myDefects, nachtraegeToApprove, openInQueue, unsignedRegie,
  type FieldRole,
} from "./logic";

type Home = HomeDto["data"];
/** One line of a role block: what it is, where it leads, and its count or value with a tone. */
type Row = { key: string; to: string; count?: number; value?: string; tone?: "ok" | "warn" | "info" | "" };

/** Loads the counts of a role block from the screens' APIs and reloads after a decision or a demo reset. */
function useCounts<T>(load: (() => Promise<T>) | null): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    if (!load) return;
    let live = true;
    const reload = () => { load().then((x) => { if (live) setV(x); }).catch(() => { /* keep the last counts */ }); };
    reload();
    window.addEventListener(DEMO_RESET_EVENT, reload);
    window.addEventListener(DECISION_SAVED_EVENT, reload);
    return () => { live = false; window.removeEventListener(DEMO_RESET_EVENT, reload); window.removeEventListener(DECISION_SAVED_EVENT, reload); };
  }, [load]);
  return load ? v : null;
}

function Rows({ rows, group }: { rows: Row[]; group: string }) {
  const { t } = useTranslation("home");
  const { int } = useFormat();
  return (
    <ul className="attn">
      {rows.map((r) => {
        const tone = r.tone ?? (r.count ? "warn" : "ok");
        return (
          <li key={r.key} data-role-row={r.key}>
            <Link to={r.to}>
              <span>{t(`${group}.items.${r.key}`)}</span>
              <b className={`tag ${tone}`}>{r.value ?? int(r.count ?? 0)}</b>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function loadField(role: FieldRole) {
  const [hours, defects, safety] = await Promise.all([api.hours.get(), api.defects.get(), api.safety.get()]);
  const site = hours.data.today.site;
  const me = FIELD_PERSON[role];
  return {
    site,
    defects: myDefects(defects.data.defects, defects.state?.decisions, site, me),
    briefing: briefingOpen(safety.data.crews, safety.state?.decisions, site, role, me),
  };
}
const FIELD_LOADERS: Record<FieldRole, () => ReturnType<typeof loadField>> = {
  helper: () => loadField("helper"), fitter: () => loadField("fitter"), foreman: () => loadField("foreman"),
};

/** "My day" for the helper, the electrician and the foreman: their site and crew, and what is still theirs to do today. */
function MyDay({ role, home }: { role: FieldRole; home: Home }) {
  const { t, i18n } = useTranslation("home");
  const lang = langOf(i18n.language);
  const { int } = useFormat();
  const n = useCounts(FIELD_LOADERS[role]);
  if (!n) return null;
  const site = home.sites.find((s) => s.id === n.site);
  const crew = home.people.filter((p) => p.site === n.site).map((p) => p.name[lang]).join(", ");
  const report = home.reportStatus[n.site as SiteId];
  const waiting = role === "foreman" && report === "draft";
  const open = n.defects + n.briefing + (waiting ? 1 : 0);
  return (
    <section className="card hm-role" data-my-day>
      <div className="hm-role-head">
        <h2 className="as-h3">{t("myDay.title")}</h2>
        <span className={`tag ${open ? "warn" : "ok"}`} data-my-open={open}>{t("myDay.open", { n: int(open) })}</span>
      </div>
      <Link to="/crew" className="hm-site" data-role-row="site">
        <span className="hm-site-name">{site ? `${site.id} ${site.city[lang]}` : n.site}</span>
        <span className="muted small">{site ? site.work[lang] : ""}</span>
        <span className="small">{t("myDay.crew", { names: crew, n: int(site?.crew ?? 0) })}</span>
      </Link>
      <Rows group="myDay" rows={[
        { key: "defects", to: "/defects#step-2", count: n.defects },
        { key: "briefing", to: "/safety#step-3", count: n.briefing },
        {
          key: waiting ? "reportDraft" : "report",
          to: waiting ? "/report#step-3" : "/report",
          value: t(`status.${report}`),
          tone: REPORT_TAG[report] as Row["tone"],
        },
      ]} />
    </section>
  );
}

async function loadLead() {
  const [changes, handover, tests, hours, papers] = await Promise.all([
    api.changes.get(), api.handover.get(), api.tests.get(), api.hours.get(), api.papers.get(),
  ]);
  const regie = unsignedRegie(hours.data.regie, hours.state?.decisions);
  return {
    nachtraege: nachtraegeToApprove(changes.data.changes, changes.state?.decisions),
    handovers: handoversToSign(handover.data.sections, handover.state?.decisions),
    tests: openInQueue(tests.data.queue, tests.state?.decisions) > 0 ? 1 : 0,
    regie: regie.count,
    regieHours: regie.hours,
    regieMoney: regie.hours * hours.data.rate,
    papers: openInQueue(papers.data.queue, papers.state?.decisions),
  };
}

/** The project lead's overview: every site, the decisions waiting for him, money and papers that are waiting. */
function LeadOverview({ home }: { home: Home }) {
  const { t, i18n } = useTranslation("home");
  const lang = langOf(i18n.language);
  const { money, unit } = useFormat();
  const n = useCounts(loadLead);
  if (!n) return null;
  const late = Object.values(home.reportStatus).filter((s) => s === "missing").length;
  return (
    <section className="card hm-role" data-lead-overview>
      <h2 className="as-h3">{t("overview.title")}</h2>
      <ul className="hm-glance" aria-label={t("overview.sites")}>
        {home.sites.map((s) => {
          const st = home.reportStatus[s.id];
          return (
            <li key={s.id}>
              <Link to="/progress" data-glance={s.id}>
                <span className="hm-site-name">{s.id} {s.city[lang]}</span>
                <span className={`tag ${REPORT_TAG[st]}`}>{t(`status.${st}`)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <h3 className="hm-sub">{t("overview.decisions")}</h3>
      <Rows group="overview" rows={[
        { key: "nachtraege", to: "/changes#step-2", count: n.nachtraege },
        { key: "handovers", to: "/handover#step-3", count: n.handovers },
        { key: "tests", to: "/tests#step-2", count: n.tests },
      ]} />
      <h3 className="hm-sub">{t("overview.money")}</h3>
      <Rows group="overview" rows={[
        { key: "regie", to: "/hours#step-2", count: n.regie },
        { key: "unbilled", to: "/hours#step-2", value: `${unit(n.regieHours, "h")} · ${money(n.regieMoney)}`, tone: n.regieHours ? "warn" : "ok" },
      ]} />
      <h3 className="hm-sub">{t("overview.watch")}</h3>
      <Rows group="overview" rows={[
        { key: "papers", to: "/papers#step-3", count: n.papers },
        { key: "late", to: "/report", count: late },
        { key: "saved", to: "/automation-map", value: unit(home.savedHoursMonth, "h"), tone: "ok" },
      ]} />
    </section>
  );
}

/** The role's own block at the top of home: "My day" for field roles, the overview for the project lead, nothing for the office roles. */
export function RoleHome({ home }: { home: Home }) {
  const { role } = useRole();
  if (isFieldRole(role)) return <MyDay key={role} role={role} home={home} />;
  if (role === "projectLead") return <LeadOverview home={home} />;
  return null;
}
