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
    id: "electrician",
    person: { en: "Stefan I.", de: "Stefan I.", sr: "Стефан И." },
    label: { en: "Electrician", de: "Elektriker", sr: "Електричар" },
    does: { en: "Works, measures, photographs defects.", de: "Arbeitet, misst, fotografiert Mängel.", sr: "Ради, мери, слика недостатке." },
  },
  {
    id: "foreman",
    person: { en: "Marko P.", de: "Marko P.", sr: "Марко П." },
    label: { en: "Foreman", de: "Vorarbeiter", sr: "Пословођа" },
    does: { en: "Leads the crew, confirms the daily report.", de: "Führt die Kolonne, bestätigt das Bautagebuch.", sr: "Води екипу, потврђује дневни извештај." },
  },
  {
    id: "office",
    person: { en: "Jelena M.", de: "Jelena M.", sr: "Јелена М." },
    label: { en: "Office", de: "Büro", sr: "Канцеларија" },
    does: { en: "Hours, billing, worker papers, travel.", de: "Stunden, Abrechnung, Arbeiterunterlagen, Reisen.", sr: "Сати, наплата, папири радника, путовања." },
  },
  {
    id: "projectLead",
    person: { en: "Dragan T.", de: "Dragan T.", sr: "Драган Т." },
    label: { en: "Project manager", de: "Projektleiter", sr: "Шеф пројекта" },
    does: { en: "Answers to the customer for the site.", de: "Verantwortet die Baustelle gegenüber dem Kunden.", sr: "Одговара за градилиште према купцу." },
  },
] as const satisfies readonly RoleDef[];

export type RoleId = (typeof ROLES)[number]["id"];

export const DEFAULT_ROLE: RoleId = "foreman";
const ROLE_KEY = "electro.role";

export const isRole = (v: unknown): v is RoleId => ROLES.some((r) => r.id === v);
export const roleDef = (id: RoleId): RoleDef => ROLES.find((r) => r.id === id) ?? ROLES[0];

/** `?role=` wins over localStorage and is saved, so tests and links can set it; the foreman by default. */
export function initialRole(): RoleId {
  try {
    const q = new URLSearchParams(window.location.search).get("role");
    if (isRole(q)) localStorage.setItem(ROLE_KEY, q);
    const stored = localStorage.getItem(ROLE_KEY);
    return isRole(stored) ? stored : DEFAULT_ROLE;
  } catch {
    return DEFAULT_ROLE;
  }
}

export function saveRole(id: RoleId): void {
  try { localStorage.setItem(ROLE_KEY, id); } catch { /* storage unavailable: the choice lasts for this page only */ }
}
