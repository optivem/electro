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
const AUTHORISED: Permission = { level: "limited", note: { sr: "само овлашћени", de: "nur befugte Elektrofachkraft" } };
const DRAFT_ONLY: Permission = { level: "no", note: { sr: "само нацрт", de: "nur Entwurf" } };

export const DATA: RolesData = {
  roles: [
    { key: "electrician", label: { sr: "Електричар", de: "Elektriker" }, does: { sr: "Ради, мери, слика недостатке.", de: "Arbeitet, misst, fotografiert Mängel." } },
    { key: "foreman", label: { sr: "Пословођа", de: "Vorarbeiter" }, does: { sr: "Води екипу, потврђује дневни извештај.", de: "Führt die Kolonne, bestätigt das Bautagebuch." } },
    { key: "office", label: { sr: "Канцеларија", de: "Büro" }, does: { sr: "Сати, наплата, папири радника, путовања.", de: "Stunden, Abrechnung, Arbeiterunterlagen, Reisen." } },
    { key: "projectLead", label: { sr: "Шеф пројекта", de: "Projektleiter" }, does: { sr: "Одговара за градилиште према купцу.", de: "Verantwortet die Baustelle gegenüber dem Kunden." } },
    { key: "ai", label: { sr: "AI асистент", de: "KI-Assistent" }, does: { sr: "Прави нацрте, означава и предлаже.", de: "Erstellt Entwürfe, markiert und schlägt vor." } },
  ],
  actions: [
    { id: "send-report", kind: "send", action: { sr: "Пошаљи дневни извештај надзору", de: "Bautagebuch an die Bauleitung senden" }, who: { electrician: NO, foreman: YES, office: NO, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "send-regie", kind: "send", action: { sr: "Пошаљи regie на потпис", de: "Regiebericht zur Unterschrift senden" }, who: { electrician: NO, foreman: YES, office: YES, projectLead: YES, ai: DRAFT_ONLY } },
    { id: "sign-test", kind: "sign", action: { sr: "Потпиши записник о испитивању", de: "Prüfprotokoll unterschreiben" }, who: { electrician: AUTHORISED, foreman: AUTHORISED, office: NO, projectLead: NO, ai: { level: "no", note: { sr: "никад", de: "nie" } } } },
    { id: "approve-hours", kind: "approve", action: { sr: "Одобри сате за обрачун", de: "Stunden zur Abrechnung freigeben" }, who: { electrician: NO, foreman: YES, office: YES, projectLead: YES, ai: { level: "no", note: { sr: "само провера", de: "nur Prüfung" } } } },
    { id: "close-defect", kind: "close", action: { sr: "Затвори недостатак", de: "Mangel schließen" }, who: { electrician: { level: "yes", note: { sr: "са сликом", de: "mit Foto" } }, foreman: YES, office: NO, projectLead: YES, ai: NO } },
    { id: "who-travels", kind: "decide", action: { sr: "Одлучи ко путује", de: "Entscheiden, wer reist" }, who: { electrician: NO, foreman: NO, office: YES, projectLead: YES, ai: { level: "no", note: { sr: "само упозорење", de: "nur Warnung" } } } },
  ],
  aiDoes: [
    { sr: "Прави нацрт дневног извештаја и regie на немачком.", de: "Entwirft Bautagebuch und Regiebericht auf Deutsch." },
    { sr: "Означава мерења испод граница и папире који истичу.", de: "Markiert Messwerte unter dem Grenzwert und ablaufende Unterlagen." },
    { sr: "Предлаже задатке, увек са разлогом и сигурношћу.", de: "Schlägt Aufgaben vor, immer mit Grund und Sicherheit." },
  ],
};
