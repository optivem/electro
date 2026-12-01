// The role the demo is being used in (picked in the shell) and what it may do, read from the /roles permission matrix.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import type { RoleAction } from "@/screens/roles/data";
import { api } from "./api";
import { DEFAULT_ROLE, ROLES, initialRole, isRole, roleDef, saveRole, type RoleId } from "./roles";

interface RoleState { role: RoleId; setRole: (id: RoleId) => void; actions: readonly RoleAction[] | null }

const RoleContext = createContext<RoleState | null>(null);

/** Holds the picked role (localStorage, `?role=`) and loads the permission matrix once. Wraps the shell. */
export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setState] = useState<RoleId>(initialRole);
  const [actions, setActions] = useState<readonly RoleAction[] | null>(null);
  useEffect(() => {
    let on = true;
    api.roles.get().then((d) => { if (on) setActions(d.data.actions); }).catch(() => { /* no matrix: nothing is gated */ });
    return () => { on = false; };
  }, []);
  const setRole = useCallback((id: RoleId) => { saveRole(id); setState(id); }, []);
  const value = useMemo(() => ({ role, setRole, actions }), [role, setRole, actions]);
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

/** The current role id; undefined outside the shell (e.g. in a unit test). */
export const useRoleId = (): RoleId | undefined => useContext(RoleContext)?.role;

/**
 * The current role and its rights.
 * - `can(actionId)`: may the role do this matrix action (`send-report`, `close-defect`, ...)? `limited` counts as allowed;
 *   an id that is not in the matrix is never gated.
 * - `why(actionId)`: the one-line reason when it may not, else null.
 * - `who(roleId)`: "Person (Role)" for the audit log's "who decided".
 */
export function useRole() {
  const ctx = useContext(RoleContext);
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const role = ctx?.role ?? DEFAULT_ROLE;
  const def = roleDef(role);
  const find = (id: string) => ctx?.actions?.find((a) => a.id === id);
  const may = (a: RoleAction, r: RoleId) => (a.who[r]?.level ?? "no") !== "no";
  const can = (id: string) => { const a = find(id); return !a || may(a, role); };
  const why = (id: string): string | null => {
    const a = find(id);
    if (!a || may(a, role)) return null;
    const allowed = ROLES.filter((r) => may(a, r.id)).map((r) => r.label[lang]).join(", ") || "—";
    return t("role.blocked", { role: def.label[lang], action: a.action[lang], allowed });
  };
  const who = (id?: string): string | undefined => (isRole(id) ? t("role.who", { person: roleDef(id).person[lang], role: roleDef(id).label[lang] }) : undefined);
  return { role, setRole: ctx?.setRole ?? (() => {}), person: def.person[lang], label: def.label[lang], can, why, who };
}
