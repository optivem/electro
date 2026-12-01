import { useTranslation } from "react-i18next";
import { ApiScreen } from "@/components/ApiScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { api } from "@/lib/api";
import { useRole } from "@/lib/useRole";
import { langOf } from "@/i18n";
import type { RolesDto, Text } from "@/lib/contracts";
import type { Permission, RolesData } from "./data";
import { AI_FORBIDDEN, aiViolations } from "./logic";
import "./style.css";

function useText() {
  const { i18n } = useTranslation("roles");
  const lang = langOf(i18n.language);
  return (x: Text) => x[lang];
}

const TAG: Record<Permission["level"], string> = { yes: "ok", limited: "info", no: "" };

function PermissionTag({ p }: { p: Permission }) {
  const { t } = useTranslation("roles");
  const tx = useText();
  const text = p.level === "limited" && p.note ? tx(p.note) : p.note ? `${t(`level.${p.level}`)}, ${tx(p.note)}` : t(`level.${p.level}`);
  return <span className={`tag ${TAG[p.level]}`} data-level={p.level}>{text}</span>;
}

/** Who is who: the six invented people and the AI assistant, one card each; the role picked in the shell is marked. */
function People({ data }: { data: RolesData }) {
  const { t } = useTranslation("roles");
  const tx = useText();
  const broken = aiViolations(data.actions);
  const never = AI_FORBIDDEN.map((k) => t(`kind.${k}`)).join(", ");
  const { role } = useRole();
  return (
    <section className="card">
      <h2 className="as-h3">{t("people.title")}</h2>
      <p className="muted small">{t("people.lead")}</p>
      <ul className="ro-people" data-testid="roles-people">
        {data.roles.map((r) => (
          <li key={r.key} className={r.key === "ai" ? "ro-ai" : r.key === role ? "ro-me" : undefined} data-role={r.key} data-current={r.key === role || undefined}>
            <strong>{tx(r.label)}</strong>
            {r.person && <span className="small">{tx(r.person)}{r.key === role && <> <span className="tag warn">{t("you")}</span></>}</span>}
            <p className="muted small">{tx(r.does)}</p>
            {r.key === "ai" && (
              <>
                <p className="ro-never small" data-testid="ai-never"><strong>{t("ai.never", { list: never })}</strong></p>
                <p className={`tag ${broken.length ? "bad" : "ok"} ro-never`}>{t(broken.length ? "ai.broken" : "ai.checked")}</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The permission matrix: one row per action, one column per role. Below 1100px each action becomes a card with a line per role. */
function Matrix({ data }: { data: RolesData }) {
  const { t } = useTranslation("roles");
  const tx = useText();
  const { role } = useRole();
  const col = (key: string) => (key === "ai" ? "ro-ai" : key === role ? "ro-me" : undefined);
  return (
    <section className="card">
      <h2 className="as-h3">{t("matrix.title")}</h2>
      <p className="muted small">{t("matrix.lead")}</p>
      <table className="ro-matrix" data-testid="roles-matrix">
        <thead>
          <tr>
            <th scope="col">{t("matrix.action")}</th>
            {data.roles.map((r) => (
              <th key={r.key} scope="col" className={col(r.key)} data-col={r.key}>
                {tx(r.label)}
                {r.person && <span className="ro-person">{tx(r.person)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.actions.map((a) => (
            <tr key={a.id} data-action={a.id}>
              <th scope="row">{tx(a.action)}</th>
              {data.roles.map((r) => (
                <td key={r.key} className={col(r.key)} data-cell-role={r.key} data-label={tx(r.label)}><PermissionTag p={a.who[r.key]} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function AiLists({ data }: { data: RolesData }) {
  const { t } = useTranslation("roles");
  const tx = useText();
  return (
    <section className="card">
      <h2 className="as-h3">{t("lists.title")}</h2>
      <div className="ro-lists">
        <div>
          <h3>{t("lists.does")}</h3>
          <ul>{data.aiDoes.map((x, i) => <li key={i}>{tx(x)}</li>)}</ul>
        </div>
        <div>
          <h3>{t("lists.never")}</h3>
          <ul>
            <li>{t("lists.neverItems.send")}</li>
            <li>{t("lists.neverItems.sign")}</li>
            <li>{t("lists.neverItems.approve")}</li>
            <li>{t("lists.neverItems.travel")}</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function RolesScreen({ dto }: { dto: RolesDto }) {
  const { t } = useTranslation("roles");
  return (
    <>
      <main data-screen="roles">
        <PageHead slug="roles" lead={t("lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <People data={dto.data} />
        <Matrix data={dto.data} />
        <AiLists data={dto.data} />
      </main>
      <footer className="page-foot">{t("common:footer")}</footer>
    </>
  );
}

export default function Roles() {
  return moduleRoutes("roles", <ApiScreen load={api.roles.get}>{(dto) => <RolesScreen dto={dto} />}</ApiScreen>);
}
