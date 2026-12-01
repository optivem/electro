import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MODULES } from "@/registry/modules";
import { usePageTitle } from "@/lib/usePageTitle";

/**
 * The page header of a screen: its area as an eyebrow, the module title as the page's one <h1>, a lead and optional actions.
 * The title comes from `common:modules.<slug>`, the same words as the sidebar; it also sets the browser tab title.
 */
export function PageHead({ slug, lead, actions }: { slug: string; lead?: ReactNode; actions?: ReactNode }) {
  const { t } = useTranslation();
  const title = t(`modules.${slug}`);
  const area = MODULES.find((m) => m.slug === slug)?.area;
  usePageTitle(title);
  return (
    <header className="page-head">
      <div className="page-head-text">
        {area && <div className="eyebrow">{t(`areas.${area}`)}</div>}
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}
