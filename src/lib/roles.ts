// Who is using the demo: one entry per role, each played by an invented person.
// Adding a role = one entry here plus its column in the permission matrix (src/screens/roles/data.ts, `who` of every action).
import type { Text } from "./contracts";

export interface RoleDef {
  id: string;
  /** The invented person who plays this role in the demo. */
  person: Text;
  label: Text;
  /** What the role does in the app, one line (shown on /roles). */
  does: Text;
}

export const ROLES = [
  {
    id: "helper",
    person: { en: "Nikola B.", de: "Nikola B.", sr: "Никола Б." },
    label: { en: "Electrician's helper", de: "Elektrohelfer", sr: "Помоћни електричар" },
    does: { en: "Works next to an electrician, clocks in, photographs defects.", de: "Arbeitet neben einem Elektromonteur, stempelt, fotografiert Mängel.", sr: "Ради уз електромонтера, пријављује долазак, слика недостатке." },
  },
  {
    id: "fitter",
    person: { en: "Stefan I.", de: "Stefan I.", sr: "Стефан И." },
    label: { en: "Electrician", de: "Elektromonteur", sr: "Електромонтер" },
    does: { en: "Installs, measures, closes defects with a photo.", de: "Montiert, misst, schließt Mängel mit Foto.", sr: "Монтира, мери, затвара недостатке са сликом." },
  },
  {
    id: "foreman",
    person: { en: "Marko P.", de: "Marko P.", sr: "Марко П." },
    label: { en: "Foreman", de: "Vorarbeiter", sr: "Пословођа" },
    does: { en: "Leads the crew, confirms the daily report.", de: "Führt die Kolonne, bestätigt das Bautagebuch.", sr: "Води екипу, потврђује дневни извештај." },
  },
  {
    id: "techAdmin",
    person: { en: "Tamara Lj.", de: "Tamara Lj.", sr: "Тамара Љ." },
    label: { en: "Technical administrator", de: "Technischer Administrator", sr: "Технички администратор" },
    does: { en: "Electrical technician working remotely in German: reports, Nachträge, letters.", de: "Elektrotechniker, arbeitet remote auf Deutsch: Berichte, Nachträge, Schreiben.", sr: "Електротехничар, ради на даљину на немачком: извештаји, Nachträge, преписка." },
  },
  {
    id: "office",
    person: { en: "Jelena M.", de: "Jelena M.", sr: "Јелена М." },
    label: { en: "Office administrator", de: "Büroverwaltung", sr: "Административни радник" },
    does: { en: "Hours, billing, worker papers; proposes who travels.", de: "Stunden, Abrechnung, Arbeiterunterlagen; schlägt vor, wer reist.", sr: "Сати, наплата, папири радника; предлаже ко путује." },
  },
  {
    id: "projectLead",
    person: { en: "Dragan T.", de: "Dragan T.", sr: "Драган Т." },
    label: { en: "Project manager", de: "Projektleiter", sr: "Шеф пројекта" },
    does: { en: "Answers to the customer, sees all sites, approves Nachträge, signs the handover.", de: "Verantwortet die Baustellen gegenüber dem Kunden, gibt Nachträge frei, unterschreibt die Abnahme.", sr: "Одговара купцу, види сва градилишта, одобрава Nachträge, потписује примопредају." },
  },
] as const satisfies readonly RoleDef[];

export type RoleId = (typeof ROLES)[number]["id"];

export const DEFAULT_ROLE: RoleId = "foreman";
const ROLE_KEY = "electro.role";

export const isRole = (v: unknown): v is RoleId => ROLES.some((r) => r.id === v);

/** Role ids from older versions of the demo, still found in saved settings and links: the electrician became helper + fitter. */
const RENAMED: Record<string, RoleId> = { electrician: "fitter" };
/** A role id, or an old one mapped to its successor; undefined when it is neither. */
export const toRole = (v: unknown): RoleId | undefined => (isRole(v) ? v : typeof v === "string" ? RENAMED[v] : undefined);
export const roleDef = (id: RoleId): RoleDef => ROLES.find((r) => r.id === id) ?? ROLES[0];

/** `?role=` wins over localStorage and is saved, so tests and links can set it; the foreman by default. An old `electrician` becomes the fitter. */
export function initialRole(): RoleId {
  try {
    const q = toRole(new URLSearchParams(window.location.search).get("role"));
    if (q) localStorage.setItem(ROLE_KEY, q);
    const stored = toRole(localStorage.getItem(ROLE_KEY));
    if (stored) localStorage.setItem(ROLE_KEY, stored);
    return stored ?? DEFAULT_ROLE;
  } catch {
    return DEFAULT_ROLE;
  }
}

export function saveRole(id: RoleId): void {
  try { localStorage.setItem(ROLE_KEY, id); } catch { /* storage unavailable: the choice lasts for this page only */ }
}
