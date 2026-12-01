import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { ROLES, isRole } from "@/lib/roles";
import { useRole } from "@/lib/useRole";

const initials = (name: string) => name.split(/\s+/).map((w) => w[0] ?? "").join("").replace(/[^\p{L}]/gu, "");

/**
 * Who is using the app: one of the invented people in `ROLES`. A native select, so phones get their own picker.
 * `compact` (phone top bar): a 44px badge with the person's initials, the select laid over it.
 * `full` (desktop bar, from 900px): the badge next to a visible select that names the person and the role.
 */
export function RolePicker({ variant }: { variant: "compact" | "full" }) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const { role, setRole, person, label } = useRole();
  const current = t("role.current", { person, role: label });
  const select = (
    <select
      value={role}
      onChange={(e) => { if (isRole(e.target.value)) setRole(e.target.value); }}
      aria-label={variant === "compact" ? current : undefined}
      data-testid={`role-select-${variant === "compact" ? "top" : "side"}`}
    >
      {ROLES.map((r) => <option key={r.id} value={r.id}>{t("role.option", { person: r.person[lang], role: r.label[lang] })}</option>)}
    </select>
  );
  if (variant === "compact") {
    return (
      <label className="role-pick compact" title={current} data-current-role={role}>
        <span className="role-badge" aria-hidden="true">{initials(person)}</span>
        {select}
      </label>
    );
  }
  return (
    <label className="role-pick full" title={t("role.pick")} data-current-role={role}>
      <span className="role-badge" aria-hidden="true">{initials(person)}</span>
      <span className="sr-only">{t("role.pick")}</span>
      {select}
    </label>
  );
}
