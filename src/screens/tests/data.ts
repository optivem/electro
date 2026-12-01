// Reference data of this screen, served by the mock API as GET /api/tests. Invented.
// Measurements per circuit, checked against simplified limits, and the German test report draft.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "readings" | "limits" | "suspicion" | "report";

export interface Reading {
  circuit: string;
  what: Text;
  /** Protective device as written on the board, e.g. B16 3P. */
  protection: string;
  /** Rated current In of the protective device, in A. */
  ratedA: number;
  /** Insulation resistance in MΩ; `overRange` = the meter showed ">999". */
  insulationMOhm: number;
  overRange: boolean;
  /** Loop impedance Zs in Ω. */
  loopOhm: number;
  /** RCD trip time in ms. */
  rcdMs: number;
}

/** A value the AI finds impossible or copied (the rules alone would not catch it). */
export interface Suspicion {
  circuit: string;
  field: "insulationMOhm" | "loopOhm" | "rcdMs";
  conf: number;
  reason: Text;
}

export interface TestsData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  site: SiteId;
  /** Building type of the tested site (invented); a hospital gets the stricter-checks note. */
  building: "office" | "hospital" | "industrial";
  where: Text;
  measuredBy: PersonId;
  meter: Text;
  readings: Reading[];
  suspicions: Suspicion[];
  /** First lines of the German test report draft (title, installation, tester). The rest is built from the readings and the decisions
   *  (logic.ts); it is not released until every finding is resolved, and an authorised electrician signs it, never the AI. */
  reportHeadDe: string[];
  /** Items waiting for a person's decision (counted in "needs attention"): the circuits with a finding. */
  queue: { id: string }[];
}

const r = (circuit: string, en: string, de: string, sr: string, protection: string, ratedA: number, ins: number | "over", loopOhm: number, rcdMs: number): Reading => ({
  circuit, what: { en, de, sr }, protection, ratedA, insulationMOhm: ins === "over" ? 999 : ins, overRange: ins === "over", loopOhm, rcdMs,
});

export const DATA: TestsData = {
  plan: ["readings", "limits", "suspicion", "report"],
  site: "P4",
  building: "office",
  where: { en: "Flat 12, sub-distribution board UV-12", de: "Wohnung 12, Unterverteiler UV-12", sr: "Стан 12, разводна табла UV-12" },
  measuredBy: "petar",
  meter: { en: "Meter no. 3 (calibrated 03/2026)", de: "Messgerät Nr. 3 (kalibriert 03/2026)", sr: "Мерни уређај бр. 3 (калибрисан 03/2026)" },
  readings: [
    r("1", "Lights, room", "Licht, Zimmer", "Светло, соба", "B10", 10, "over", 0.62, 18),
    r("2", "Sockets, room", "Steckdosen, Zimmer", "Утичнице, соба", "B16", 16, "over", 0.71, 18),
    r("3", "Sockets, kitchen", "Steckdosen, Küche", "Утичнице, кухиња", "B16", 16, "over", 0.74, 21),
    r("4", "Cooker", "Herd", "Шпорет", "B16 3P", 16, 450, 0.69, 19),
    r("5", "Bathroom", "Bad", "Купатило", "B16", 16, 0.8, 0.77, 24),
    r("6", "Washing machine", "Waschmaschine", "Веш машина", "B16", 16, "over", 3.4, 20),
    r("7", "Water heater", "Warmwasserspeicher", "Бојлер", "B16", 16, "over", 0.88, 0),
    r("8", "Outdoor socket", "Außensteckdose", "Спољна утичница", "B16", 16, "over", 0.97, 22),
  ],
  suspicions: [
    {
      circuit: "7",
      field: "rcdMs",
      conf: 91,
      reason: { en: "0 ms is not possible; probably not measured or entered wrongly.", de: "0 ms ist nicht möglich; vermutlich nicht gemessen oder falsch eingetragen.", sr: "0 ms није могуће; вероватно није измерено или је погрешно уписано." },
    },
  ],
  reportHeadDe: [
    "Prüfprotokoll nach DIN VDE 0100-600 (Entwurf)",
    "Anlage: Wohnanlage Dresden, Wohnung 12, Verteiler UV-12",
    "Prüfer: Petar V. · Messgerät Nr. 3, kalibriert 03/2026",
  ],
  queue: [{ id: "C5" }, { id: "C6" }, { id: "C7" }],
};
