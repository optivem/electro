import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AREAS, MODULES } from "@/registry/modules";
import { screenSlugs } from "@/router-data";

const cls = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? " active" : ""}`;

/** The module list by area, from the registry: Терен, Канцеларија, Планирање. */
export function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <nav className="nav" aria-label={t("shell.modules")}>
      <NavLink to="/" end className={cls} onClick={onNavigate}>{t("shell.home")}</NavLink>
      {AREAS.map((a) => (
        <div key={a} className="nav-group">
          <div className="nav-group-title">{t(`areas.${a}`)}</div>
          {MODULES.filter((m) => m.area === a && screenSlugs.includes(m.slug)).map((m) => (
            <NavLink key={m.slug} to={`/${m.slug}`} className={cls} onClick={onNavigate}>{t(`modules.${m.slug}`)}</NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}
