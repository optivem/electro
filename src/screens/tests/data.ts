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
  where: Text;
  measuredBy: PersonId;
  meter: Text;
  /** Simplified limits for the demo, not for real tests: insulation ≥ min, Zs ≤ voltage / (factor × In), RCD ≤ max. */
  limits: { insulationMinMOhm: number; voltage: number; factor: number; rcdMaxMs: number };
  readings: Reading[];
  suspicions: Suspicion[];
  /** The German test report draft; not released until every finding is resolved, signed by an authorised electrician. */
  reportDe: string;
  /** Items waiting for a person's decision (counted in "needs attention"): the circuits with a finding. */
  queue: { id: string }[];
}

const r = (circuit: string, sr: string, de: string, protection: string, ratedA: number, ins: number | "over", loopOhm: number, rcdMs: number): Reading => ({
  circuit, what: { sr, de }, protection, ratedA, insulationMOhm: ins === "over" ? 999 : ins, overRange: ins === "over", loopOhm, rcdMs,
});

export const DATA: TestsData = {
  plan: ["readings", "limits", "suspicion", "report"],
  site: "P4",
  where: { sr: "Стан 12, разводна табла UV-12", de: "Wohnung 12, Unterverteiler UV-12" },
  measuredBy: "petar",
  meter: { sr: "Мерни уређај бр. 3 (калибрисан 03/2026)", de: "Messgerät Nr. 3 (kalibriert 03/2026)" },
  limits: { insulationMinMOhm: 1, voltage: 230, factor: 5, rcdMaxMs: 300 },
  readings: [
    r("1", "Светло, соба", "Licht, Zimmer", "B10", 10, "over", 0.62, 18),
    r("2", "Утичнице, соба", "Steckdosen, Zimmer", "B16", 16, "over", 0.71, 18),
    r("3", "Утичнице, кухиња", "Steckdosen, Küche", "B16", 16, "over", 0.74, 21),
    r("4", "Шпорет", "Herd", "B16 3P", 16, 450, 0.69, 19),
    r("5", "Купатило", "Bad", "B16", 16, 0.8, 0.77, 24),
    r("6", "Веш машина", "Waschmaschine", "B16", 16, "over", 3.4, 20),
    r("7", "Бојлер", "Warmwasserspeicher", "B16", 16, "over", 0.88, 0),
    r("8", "Спољна утичница", "Außensteckdose", "B16", 16, "over", 0.97, 22),
  ],
  suspicions: [
    {
      circuit: "7",
      field: "rcdMs",
      conf: 91,
      reason: { sr: "0 ms није могуће; вероватно није измерено или је погрешно уписано.", de: "0 ms ist nicht möglich; vermutlich nicht gemessen oder falsch eingetragen." },
    },
  ],
  reportDe: "Prüfprotokoll nach DIN VDE 0100-600 (Entwurf)\nAnlage: Wohnanlage Dresden, Wohnung 12, Verteiler UV-12\nPrüfer: Petar V. · Messgerät Nr. 3, kalibriert 03/2026\nStromkreise 1–4, 8: Isolationswiderstand, Schleifenimpedanz und RCD-Auslösezeit in Ordnung.\nStromkreise 5, 6, 7: offen, Nachmessung erforderlich.\nStatus: nicht freigegeben",
  queue: [{ id: "C5" }, { id: "C6" }, { id: "C7" }],
};
