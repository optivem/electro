import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AREAS, AREA_ICONS, HOME_ICON, MODULES, type Area } from "@/registry/modules";
import { screenSlugs } from "@/router-data";

const cls = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? " active" : ""}`;

/** The module list by area, from the registry: Терен, Канцеларија, Планирање. Icons are decorative; the text is the name. */
export function Nav({ onNavigate, focusArea }: { onNavigate?: () => void; focusArea?: Area }) {
  const { t } = useTranslation();
  return (
    <nav className="nav" aria-label={t("shell.modules")}>
      <NavLink to="/" end className={cls} onClick={onNavigate}><HOME_ICON className="nav-ico" aria-hidden="true" />{t("shell.home")}</NavLink>
      {AREAS.map((a) => {
        const AreaIcon = AREA_ICONS[a];
        return (
          <div key={a} className="nav-group" ref={a === focusArea ? (el) => el?.scrollIntoView({ block: "start" }) : undefined}>
            <div className="nav-group-title"><AreaIcon className="nav-ico" aria-hidden="true" />{t(`areas.${a}`)}</div>
            {MODULES.filter((m) => m.area === a && screenSlugs.includes(m.slug)).map((m) => (
              <NavLink key={m.slug} to={`/${m.slug}`} className={cls} onClick={onNavigate}><m.icon className="nav-ico" aria-hidden="true" />{t(`modules.${m.slug}`)}</NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
