// Reference data of this screen, served by the mock API as GET /api/roles. Invented.
// Who may do what: helper, fitter, foreman, technical administrator, office, project lead and the AI assistant.
import type { Text } from "@/lib/contracts";
import { ROLES, type RoleId } from "@/lib/roles";

/** The people's roles come from `ROLES` (src/lib/roles.ts); the AI assistant is the extra last row. */
export type RoleKey = RoleId | "ai";

/** What kind of right an action needs; the AI assistant never gets `send`, `sign` or `approve`. */
export type ActionKind = "record" | "prepare" | "send" | "sign" | "approve" | "close" | "decide";

/** `yes` = allowed; `limited` = only under a condition (e.g. authorised fitters only); `no` = not allowed. `note` qualifies it. */
export interface Permission { level: "yes" | "limited" | "no"; note?: Text }

export interface RoleAction {
  id: string;
  kind: ActionKind;
  action: Text;
  who: Record<RoleKey, Permission>;
}

export interface RolesData {
  roles: { key: RoleKey; label: Text; /** The invented person in this role (none for the AI). */ person?: Text; /** What the role does in the app, one line. */ does: Text }[];
  actions: RoleAction[];
  /** What the AI assistant does instead: drafts, flags, suggests. */
  aiDoes: Text[];
}

const YES: Permission = { level: "yes" };
const NO: Permission = { level: "no" };
const AUTHORISED: Permission = { level: "limited", note: { en: "authorised only", de: "nur befugte Fachkraft", sr: "само овлашћени" } };
const DRAFT_ONLY: Permission = { level: "no", note: { en: "draft only", de: "nur Entwurf", sr: "само нацрт" } };
const NEVER: Permission = { level: "no", note: { en: "never", de: "nie", sr: "никад" } };

export const DATA: RolesData = {
  roles: [
    ...ROLES.map((r) => ({ key: r.id, label: r.label, person: r.person, does: r.does })),
    { key: "ai", label: { en: "AI assistant", de: "KI-Assistent", sr: "AI асистент" }, does: { en: "Drafts, flags and suggests.", de: "Erstellt Entwürfe, markiert und schlägt vor.", sr: "Прави нацрте, означава и предлаже." } },
  ],
  // Table B of the roles analysis: one row per action, one column per role. Planning: the office proposes and the project lead
  // decides who travels; oversight (Nachträge, handover, all sites) stays with the project lead.
  actions: [
    { id: "clock-briefing", kind: "record", action: { en: "Clock in / out, confirm the briefing", de: "Kommen / Gehen stempeln, Unterweisung bestätigen", sr: "Пријави долазак / одлазак, потврди брифинг" }, who: { helper: YES, fitter: YES, foreman: YES, techAdmin: NO, office: NO, projectLead: NO, ai: NO } },
    { id: "send-report", kind: "send", action: { en: "Send the daily report to the site supervisor", de: "Bautagebuch an die Bauleitung senden", sr: "Пошаљи дневни извештај надзору" }, who: { helper: NO, fitter: NO, foreman: YES, techAdmin: { level: "limited", note: { en: "after the foreman confirms", de: "nach Bestätigung des Vorarbeiters", sr: "кад пословођа потврди" } }, office: NO, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "send-regie", kind: "send", action: { en: "Send the extra-work report for signature", de: "Regiebericht zur Unterschrift senden", sr: "Пошаљи regie на потпис" }, who: { helper: NO, fitter: NO, foreman: YES, techAdmin: YES, office: YES, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "prepare-nachtrag", kind: "prepare", action: { en: "Prepare a Nachtrag (change order)", de: "Nachtrag vorbereiten", sr: "Припреми Nachtrag (анекс)" }, who: { helper: NO, fitter: NO, foreman: NO, techAdmin: YES, office: NO, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "approve-nachtrag", kind: "approve", action: { en: "Approve a Nachtrag", de: "Nachtrag freigeben", sr: "Одобри Nachtrag" }, who: { helper: NO, fitter: NO, foreman: NO, techAdmin: NO, office: NO, projectLead: YES, ai: NEVER } },
    { id: "sign-test", kind: "sign", action: { en: "Sign the test report", de: "Prüfprotokoll unterschreiben", sr: "Потпиши записник о испитивању" }, who: { helper: NO, fitter: AUTHORISED, foreman: AUTHORISED, techAdmin: NO, office: NO, projectLead: NO, ai: NEVER } },
    { id: "approve-hours", kind: "approve", action: { en: "Approve hours for billing", de: "Stunden zur Abrechnung freigeben", sr: "Одобри сате за обрачун" }, who: { helper: NO, fitter: NO, foreman: YES, techAdmin: NO, office: YES, projectLead: YES, ai: { level: "no", note: { en: "check only", de: "nur Prüfung", sr: "само провера" } } } },
    { id: "close-defect", kind: "close", action: { en: "Close a defect", de: "Mangel schließen", sr: "Затвори недостатак" }, who: { helper: { level: "limited", note: { en: "with a photo, the foreman confirms", de: "mit Foto, Vorarbeiter bestätigt", sr: "са сликом, пословођа потврђује" } }, fitter: { level: "yes", note: { en: "with a photo", de: "mit Foto", sr: "са сликом" } }, foreman: YES, techAdmin: NO, office: NO, projectLead: YES, ai: NO } },
    { id: "who-travels", kind: "decide", action: { en: "Decide who travels", de: "Entscheiden, wer reist", sr: "Одлучи ко путује" }, who: { helper: NO, fitter: NO, foreman: NO, techAdmin: NO, office: YES, projectLead: YES, ai: { level: "no", note: { en: "warning only", de: "nur Warnung", sr: "само упозорење" } } } },
    { id: "sign-handover", kind: "sign", action: { en: "Sign the handover", de: "Abnahmeprotokoll unterschreiben", sr: "Потпиши записник о примопредаји" }, who: { helper: NO, fitter: NO, foreman: NO, techAdmin: NO, office: NO, projectLead: YES, ai: NEVER } },
  ],
  aiDoes: [
    { en: "Drafts the daily report, the extra-work report and Nachträge in German.", de: "Entwirft Bautagebuch, Regiebericht und Nachträge auf Deutsch.", sr: "Прави нацрт дневног извештаја, regie и Nachträge на немачком." },
    { en: "Flags readings below the limit and papers that expire.", de: "Markiert Messwerte unter dem Grenzwert und ablaufende Unterlagen.", sr: "Означава мерења испод граница и папире који истичу." },
    { en: "Suggests tasks, always with a reason and a confidence.", de: "Schlägt Aufgaben vor, immer mit Grund und Sicherheit.", sr: "Предлаже задатке, увек са разлогом и сигурношћу." },
  ],
};
