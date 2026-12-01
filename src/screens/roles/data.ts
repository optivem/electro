// Reference data of this screen, served by the mock API as GET /api/roles. Invented.
// Who may do what: electrician, foreman, office, project lead and the AI assistant.
import type { Text } from "@/lib/contracts";

export type PlanKey = "matrix" | "ai";

export type RoleKey = "electrician" | "foreman" | "office" | "projectLead" | "ai";

/** `yes` = allowed; `limited` = only under a condition (e.g. authorised electricians); `no` = not allowed. `note` qualifies it. */
export interface Permission { level: "yes" | "limited" | "no"; note?: Text }

export interface RoleAction {
  id: string;
  action: Text;
  who: Record<RoleKey, Permission>;
}

export interface RolesData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  roles: { key: RoleKey; label: Text }[];
  actions: RoleAction[];
}

const YES: Permission = { level: "yes" };
const NO: Permission = { level: "no" };
const AUTHORISED: Permission = { level: "limited", note: { sr: "само овлашћени", de: "nur befugte Elektrofachkraft" } };
const DRAFT_ONLY: Permission = { level: "no", note: { sr: "само нацрт", de: "nur Entwurf" } };

export const DATA: RolesData = {
  plan: ["matrix", "ai"],
  roles: [
    { key: "electrician", label: { sr: "Електричар", de: "Elektriker" } },
    { key: "foreman", label: { sr: "Пословођа", de: "Vorarbeiter" } },
    { key: "office", label: { sr: "Канцеларија", de: "Büro" } },
    { key: "projectLead", label: { sr: "Шеф пројекта", de: "Projektleiter" } },
    { key: "ai", label: { sr: "AI асистент", de: "KI-Assistent" } },
  ],
  actions: [
    { id: "send-report", action: { sr: "Пошаљи дневни извештај надзору", de: "Bautagebuch an die Bauleitung senden" }, who: { electrician: NO, foreman: YES, office: NO, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "send-regie", action: { sr: "Пошаљи regie на потпис", de: "Regiebericht zur Unterschrift senden" }, who: { electrician: NO, foreman: YES, office: YES, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "sign-test", action: { sr: "Потпиши записник о испитивању", de: "Prüfprotokoll unterschreiben" }, who: { electrician: AUTHORISED, foreman: AUTHORISED, office: NO, projectLead: NO, ai: { level: "no", note: { sr: "никад", de: "nie" } } } },
    { id: "close-defect", action: { sr: "Затвори недостатак", de: "Mangel schließen" }, who: { electrician: { level: "yes", note: { sr: "са сликом", de: "mit Foto" } }, foreman: YES, office: NO, projectLead: YES, ai: NO } },
    { id: "who-travels", action: { sr: "Одлучи ко путује", de: "Entscheiden, wer reist" }, who: { electrician: NO, foreman: NO, office: YES, projectLead: YES, ai: { level: "no", note: { sr: "само упозорење", de: "nur Warnung" } } } },
  ],
};
