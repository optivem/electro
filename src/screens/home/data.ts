// Reference data of the home screen, served by the mock API as GET /api/home. Invented.
// The sites and people of the invented company are defined here and referenced by id from the other screens' data.
import type { Text } from "@/lib/contracts";

export type SiteId = "P1" | "P2" | "P3" | "P4";
export type PersonId = "marko" | "stefan" | "nenad" | "ivan" | "dejan" | "milos" | "petar";

export interface Site {
  id: SiteId;
  city: Text;
  /** What the crew builds there. */
  work: Text;
  /** The site's name as it appears in German documents. */
  docName: string;
  crew: number;
  foreman: PersonId;
}

export interface Person {
  id: PersonId;
  /** Cyrillic for the Serbian screens, Latin for German screens and documents. */
  name: Text;
  site: SiteId;
  role: "foreman" | "electrician";
}

/** Today's daily report per site: sent to the site supervisor, an AI draft waiting for the foreman, or nothing yet. */
export type ReportStatus = "sent" | "draft" | "missing";

export interface HomeData {
  /** Today at a glance: sites in work, crews on site, workers in Germany. */
  today: { date: string; sites: number; crews: number; workers: number };
  sites: Site[];
  people: Person[];
  reportStatus: Record<SiteId, ReportStatus>;
  /** Hours of office work saved in November (the team's estimate). */
  savedHoursMonth: number;
}

export const SITES: Site[] = [
  { id: "P1", city: { sr: "Лајпциг", de: "Leipzig" }, work: { sr: "Пословна зграда: ГРО и развод по спратовима", de: "Bürogebäude: Hauptverteilung und Etagenverteiler" }, docName: "Bürohaus Leipzig", crew: 4, foreman: "marko" },
  { id: "P2", city: { sr: "Касел", de: "Kassel" }, work: { sr: "Болница, крило Б: разводни ормани и каблови", de: "Krankenhausneubau, Bauteil B: Verteiler und Kabel" }, docName: "Krankenhausneubau Kassel, Bauteil B", crew: 4, foreman: "nenad" },
  { id: "P3", city: { sr: "Нирнберг", de: "Nürnberg" }, work: { sr: "Логистички центар: ГРО 6300 A, пуштање у рад", de: "Logistikzentrum: Hauptverteilung 6300 A, Inbetriebnahme" }, docName: "Logistikzentrum Nürnberg", crew: 3, foreman: "dejan" },
  { id: "P4", city: { sr: "Дрезден", de: "Dresden" }, work: { sr: "Стамбени блок: 48 станова, мерења и записници", de: "Wohnanlage: 48 Wohnungen, Messungen und Prüfprotokolle" }, docName: "Wohnanlage Dresden", crew: 2, foreman: "petar" },
];

export const PEOPLE: Person[] = [
  { id: "marko", name: { sr: "Марко П.", de: "Marko P." }, site: "P1", role: "foreman" },
  { id: "stefan", name: { sr: "Стефан И.", de: "Stefan I." }, site: "P1", role: "electrician" },
  { id: "nenad", name: { sr: "Ненад Ђ.", de: "Nenad Đ." }, site: "P2", role: "foreman" },
  { id: "ivan", name: { sr: "Иван Р.", de: "Ivan R." }, site: "P2", role: "electrician" },
  { id: "dejan", name: { sr: "Дејан С.", de: "Dejan S." }, site: "P3", role: "foreman" },
  { id: "milos", name: { sr: "Милош К.", de: "Miloš K." }, site: "P3", role: "electrician" },
  { id: "petar", name: { sr: "Петар В.", de: "Petar V." }, site: "P4", role: "foreman" },
];

export const DATA: HomeData = {
  today: { date: "2026-11-27", sites: SITES.length, crews: SITES.length, workers: SITES.reduce((a, s) => a + s.crew, 0) },
  sites: SITES,
  people: PEOPLE,
  reportStatus: { P1: "sent", P2: "draft", P3: "draft", P4: "missing" },
  savedHoursMonth: 38,
};
