// Reference data of this screen, served by the mock API as GET /api/roles. Invented.
// Who may do what: electrician, foreman, office, project lead and the AI assistant.
import type { Text } from "@/lib/contracts";

export type RoleKey = "electrician" | "foreman" | "office" | "projectLead" | "ai";

/** What kind of right an action needs; the AI assistant never gets `send`, `sign` or `approve`. */
export type ActionKind = "send" | "sign" | "approve" | "close" | "decide";

/** `yes` = allowed; `limited` = only under a condition (e.g. authorised electricians); `no` = not allowed. `note` qualifies it. */
export interface Permission { level: "yes" | "limited" | "no"; note?: Text }

export interface RoleAction {
  id: string;
  kind: ActionKind;
  action: Text;
  who: Record<RoleKey, Permission>;
}

export interface RolesData {
  roles: { key: RoleKey; label: Text; /** What the role does in the app, one line. */ does: Text }[];
  actions: RoleAction[];
  /** What the AI assistant does instead: drafts, flags, suggests. */
  aiDoes: Text[];
}

const YES: Permission = { level: "yes" };
const NO: Permission = { level: "no" };
const AUTHORISED: Permission = { level: "limited", note: { en: "authorised only", de: "nur befugte Elektrofachkraft", sr: "само овлашћени" } };
const DRAFT_ONLY: Permission = { level: "no", note: { en: "draft only", de: "nur Entwurf", sr: "само нацрт" } };

export const DATA: RolesData = {
  roles: [
    { key: "electrician", label: { en: "Electrician", de: "Elektriker", sr: "Електричар" }, does: { en: "Works, measures, photographs defects.", de: "Arbeitet, misst, fotografiert Mängel.", sr: "Ради, мери, слика недостатке." } },
    { key: "foreman", label: { en: "Foreman", de: "Vorarbeiter", sr: "Пословођа" }, does: { en: "Leads the crew, confirms the daily report.", de: "Führt die Kolonne, bestätigt das Bautagebuch.", sr: "Води екипу, потврђује дневни извештај." } },
    { key: "office", label: { en: "Office", de: "Büro", sr: "Канцеларија" }, does: { en: "Hours, billing, worker papers, travel.", de: "Stunden, Abrechnung, Arbeiterunterlagen, Reisen.", sr: "Сати, наплата, папири радника, путовања." } },
    { key: "projectLead", label: { en: "Project manager", de: "Projektleiter", sr: "Шеф пројекта" }, does: { en: "Answers to the customer for the site.", de: "Verantwortet die Baustelle gegenüber dem Kunden.", sr: "Одговара за градилиште према купцу." } },
    { key: "ai", label: { en: "AI assistant", de: "KI-Assistent", sr: "AI асистент" }, does: { en: "Drafts, flags and suggests.", de: "Erstellt Entwürfe, markiert und schlägt vor.", sr: "Прави нацрте, означава и предлаже." } },
  ],
  actions: [
    { id: "send-report", kind: "send", action: { en: "Send the daily report to the site supervisor", de: "Bautagebuch an die Bauleitung senden", sr: "Пошаљи дневни извештај надзору" }, who: { electrician: NO, foreman: YES, office: NO, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "send-regie", kind: "send", action: { en: "Send the extra-work report for signature", de: "Regiebericht zur Unterschrift senden", sr: "Пошаљи regie на потпис" }, who: { electrician: NO, foreman: YES, office: YES, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "sign-test", kind: "sign", action: { en: "Sign the test report", de: "Prüfprotokoll unterschreiben", sr: "Потпиши записник о испитивању" }, who: { electrician: AUTHORISED, foreman: AUTHORISED, office: NO, projectLead: NO, ai: { level: "no", note: { en: "never", de: "nie", sr: "никад" } } } },
    { id: "approve-hours", kind: "approve", action: { en: "Approve hours for billing", de: "Stunden zur Abrechnung freigeben", sr: "Одобри сате за обрачун" }, who: { electrician: NO, foreman: YES, office: YES, projectLead: YES, ai: { level: "no", note: { en: "check only", de: "nur Prüfung", sr: "само провера" } } } },
    { id: "close-defect", kind: "close", action: { en: "Close a defect", de: "Mangel schließen", sr: "Затвори недостатак" }, who: { electrician: { level: "yes", note: { en: "with a photo", de: "mit Foto", sr: "са сликом" } }, foreman: YES, office: NO, projectLead: YES, ai: NO } },
    { id: "who-travels", kind: "decide", action: { en: "Decide who travels", de: "Entscheiden, wer reist", sr: "Одлучи ко путује" }, who: { electrician: NO, foreman: NO, office: YES, projectLead: YES, ai: { level: "no", note: { en: "warning only", de: "nur Warnung", sr: "само упозорење" } } } },
  ],
  aiDoes: [
    { en: "Drafts the daily report and the extra-work report in German.", de: "Entwirft Bautagebuch und Regiebericht auf Deutsch.", sr: "Прави нацрт дневног извештаја и regie на немачком." },
    { en: "Flags readings below the limit and papers that expire.", de: "Markiert Messwerte unter dem Grenzwert und ablaufende Unterlagen.", sr: "Означава мерења испод граница и папире који истичу." },
    { en: "Suggests tasks, always with a reason and a confidence.", de: "Schlägt Aufgaben vor, immer mit Grund und Sicherheit.", sr: "Предлаже задатке, увек са разлогом и сигурношћу." },
  ],
};
