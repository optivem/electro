// Reference data of this screen, served by the mock API as GET /api/automation-map. Invented.
// Where to start automating: processes scored by hours, impact and effort.
import type { Text } from "@/lib/contracts";

export interface Process {
  id: string;
  name: Text;
  /** Office and site hours per month the process takes today (estimate). */
  hoursPerMonth: number;
  /** 1–10, the team's estimate. */
  impact: number;
  /** 1–10, the team's estimate. */
  effort: number;
  /** "module" = shown in this demo (slug of its screen); "idea" = not built. */
  demo: { kind: "module"; slug: string } | { kind: "idea" };
}

export interface AutomationMapData {
  /** Quadrant split: impact at or above `impact` is high, effort at or below `effort` is low. Priority = impact − effort. */
  thresholds: { impact: number; effort: number };
  processes: Process[];
}

export const DATA: AutomationMapData = {
  thresholds: { impact: 7, effort: 3 },
  processes: [
    { id: "report", name: { en: "Daily reports in German", de: "Bautagebücher auf Deutsch", sr: "Дневни извештаји на немачком" }, hoursPerMonth: 45, impact: 9, effort: 2, demo: { kind: "module", slug: "report" } },
    { id: "hours", name: { en: "Hours and extra-work billing", de: "Stunden und Regieabrechnung", sr: "Сати и regie наплата" }, hoursPerMonth: 35, impact: 9, effort: 3, demo: { kind: "module", slug: "hours" } },
    { id: "papers", name: { en: "Worker papers", de: "Arbeiterunterlagen", sr: "Папири радника" }, hoursPerMonth: 25, impact: 8, effort: 2, demo: { kind: "module", slug: "papers" } },
    { id: "tests", name: { en: "Measurements and test reports", de: "Messungen und Prüfprotokolle", sr: "Мерења и записници" }, hoursPerMonth: 30, impact: 7, effort: 3, demo: { kind: "module", slug: "tests" } },
    { id: "defects", name: { en: "Defects and closing them", de: "Mängel und Mängelbeseitigung", sr: "Недостаци и затварање" }, hoursPerMonth: 20, impact: 6, effort: 2, demo: { kind: "module", slug: "defects" } },
    { id: "material", name: { en: "Material orders from the site", de: "Materialbestellung von der Baustelle", sr: "Материјал са терена" }, hoursPerMonth: 20, impact: 5, effort: 3, demo: { kind: "idea" } },
    { id: "hiring", name: { en: "Hiring electricians", de: "Einstellung von Elektrikern", sr: "Запошљавање електричара" }, hoursPerMonth: 15, impact: 5, effort: 4, demo: { kind: "idea" } },
    { id: "calc", name: { en: "Cost calculation for additional works", de: "Nachtragskalkulation", sr: "Калкулација додатних радова" }, hoursPerMonth: 18, impact: 6, effort: 4, demo: { kind: "module", slug: "changes" } },
    { id: "offers", name: { en: "Quotes for distribution boards", de: "Angebote für Verteiler", sr: "Понуде за ормане" }, hoursPerMonth: 30, impact: 7, effort: 7, demo: { kind: "idea" } },
  ],
};
