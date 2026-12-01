// Reference data of this screen, served by the mock API as GET /api/handover. Invented.
// Handover (Abnahme) per section: readiness from the defect list and the test report, the AI's German Abnahmeprotokoll draft,
// and the signatures of the customer and the project lead. The readiness is read from the seeds of /defects and /tests.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import { DATA as DEFECTS } from "@/screens/defects/data";
import { DATA as TESTS } from "@/screens/tests/data";
import { findings } from "@/screens/tests/logic";

export type PlanKey = "readiness" | "draft" | "signatures";

/** A defect of the section's site, as the customer's defect list has it. */
export interface DefectCheck { id: string; list: string; de: string; en: string; sr: string; status: "open" | "closed" }

/** The section's test report: from the /tests screen, or one released earlier. */
export interface ReportCheck {
  source: "tests" | "archive";
  ref: string;
  released: boolean;
  /** Findings still waiting for a person (0 when released). */
  open: number;
  releasedOn: string | null;
  by: PersonId;
}

export interface Section {
  id: string;
  site: SiteId;
  name: Text;
  /** The work handed over, as it goes into the German protocol. */
  scopeDe: string;
  /** The customer's side, as it goes into the German protocol, and the person who signs for it. */
  customerDe: string;
  customerRep: string;
  defects: DefectCheck[];
  report: ReportCheck;
  /** The AI's confidence in its draft of the Abnahmeprotokoll, and why. */
  conf: number;
  reason: Text;
}

export interface HandoverData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Date of the handover (ISO). */
  date: string;
  /** The project lead: edits the draft and signs for the contractor. */
  lead: Text;
  sections: Section[];
  /** Items waiting for a person's decision (counted in "needs attention"): drafts of ready sections. */
  queue: { id: string }[];
}

const defectsOf = (site: SiteId): DefectCheck[] =>
  DEFECTS.defects.filter((d) => d.site === site).map(({ id, list, de, en, sr, status }) => ({ id, list, de, en, sr, status }));

/** The test report of the /tests screen: released only when its seed has no open finding. */
const testsReport = (): ReportCheck => {
  const open = findings(TESTS.readings, TESTS.suspicions).length;
  return { source: "tests", ref: "Prüfprotokoll UV-12", released: open === 0, open, releasedOn: null, by: TESTS.measuredBy };
};

const archive = (ref: string, releasedOn: string, by: PersonId): ReportCheck => ({ source: "archive", ref, released: true, open: 0, releasedOn, by });

const SECTIONS: Section[] = [
  {
    id: "A1", site: "P3",
    name: { en: "Main distribution board 6300 A", de: "Hauptverteilung 6300 A", sr: "Главни разводни орман 6300 A" },
    scopeDe: "Elektroinstallation Hauptverteilung 6300 A, einschließlich Inbetriebnahme",
    customerDe: "Logistikzentrum Nürnberg, Bauleitung des Auftraggebers",
    customerRep: "K. Albers",
    defects: defectsOf("P3"),
    report: archive("Prüfprotokoll HV-01", "2026-11-25", "dejan"),
    conf: 92,
    reason: {
      en: "Every check is met: no defects reported, test report HV-01 released. Text from the contract scope; check the date and the names.",
      de: "Alle Prüfungen erfüllt: keine Mängel gemeldet, Prüfprotokoll HV-01 freigegeben. Text aus dem Leistungsumfang; Datum und Namen prüfen.",
      sr: "Сви услови испуњени: нема пријављених недостатака, записник HV-01 је ослобођен. Текст из обима уговора; проверити датум и имена.",
    },
  },
  {
    id: "A2", site: "P1",
    name: { en: "Floor boards, 4th floor", de: "Etagenverteiler 4. OG", sr: "Спратни разводни ормани, 4. спрат" },
    scopeDe: "Etagenverteiler und Kabeltrassen 4. OG",
    customerDe: "Bürohaus Leipzig, Bauleitung des Auftraggebers",
    customerRep: "S. Hartwig",
    defects: defectsOf("P1"),
    report: archive("Prüfprotokoll EV-4", "2026-11-20", "marko"),
    conf: 88,
    reason: {
      en: "Test report released, but the customer's defect list still has open items.",
      de: "Prüfprotokoll freigegeben, aber die Mängelliste des Auftraggebers hat noch offene Punkte.",
      sr: "Записник је ослобођен, али листа недостатака купца још има отворене ставке.",
    },
  },
  {
    id: "A3", site: "P4",
    name: TESTS.where,
    scopeDe: "Elektroinstallation Wohnung 12, Unterverteiler UV-12",
    customerDe: "Wohnanlage Dresden, Bauleitung des Auftraggebers",
    customerRep: "M. Brandt",
    defects: defectsOf("P4"),
    report: testsReport(),
    conf: 85,
    reason: {
      en: "No defects reported, but the test report still has open findings.",
      de: "Keine Mängel gemeldet, aber das Prüfprotokoll hat noch offene Befunde.",
      sr: "Нема пријављених недостатака, али записник још има отворене налазе.",
    },
  },
];

export const DATA: HandoverData = {
  plan: ["readiness", "draft", "signatures"],
  date: "2026-11-27",
  lead: { en: "Jelena M.", de: "Jelena M.", sr: "Јелена М." },
  sections: SECTIONS,
  queue: [{ id: "draft-A1" }],
};
