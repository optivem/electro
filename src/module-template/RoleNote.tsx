import { useRole } from "@/lib/useRole";

/**
 * Role gate for one permission-matrix action (`send-report`, `close-defect`, ...): `ok` is false when the current role
 * may not, and `why` is the one-line reason. No action = never gated.
 */
export function useGate(action?: string): { ok: boolean; why: string | null } {
  const { can, why } = useRole();
  if (!action) return { ok: true, why: null };
  return { ok: can(action), why: why(action) };
}

/** The one-line reason a button is disabled for the current role; renders nothing when the role may. */
export function RoleNote({ action }: { action?: string }) {
  const { why } = useGate(action);
  return why ? <p className="role-why" data-role-blocked={action}>{why}</p> : null;
}
