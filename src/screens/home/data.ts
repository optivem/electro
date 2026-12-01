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
  { id: "P1", city: { en: "Leipzig", de: "Leipzig", sr: "Лајпциг" }, work: { en: "Office building: main distribution board and floor boards", de: "Bürogebäude: Hauptverteilung und Etagenverteiler", sr: "Пословна зграда: ГРО и развод по спратовима" }, docName: "Bürohaus Leipzig", crew: 4, foreman: "marko" },
  { id: "P2", city: { en: "Kassel", de: "Kassel", sr: "Касел" }, work: { en: "New hospital building, wing B: distribution boards and cables", de: "Krankenhausneubau, Bauteil B: Verteiler und Kabel", sr: "Болница, крило Б: разводни ормани и каблови" }, docName: "Krankenhausneubau Kassel, Bauteil B", crew: 4, foreman: "nenad" },
  { id: "P3", city: { en: "Nuremberg", de: "Nürnberg", sr: "Нирнберг" }, work: { en: "Logistics centre: main distribution board 6300 A, commissioning", de: "Logistikzentrum: Hauptverteilung 6300 A, Inbetriebnahme", sr: "Логистички центар: ГРО 6300 A, пуштање у рад" }, docName: "Logistikzentrum Nürnberg", crew: 3, foreman: "dejan" },
  { id: "P4", city: { en: "Dresden", de: "Dresden", sr: "Дрезден" }, work: { en: "Housing block: 48 flats, measurements and test reports", de: "Wohnanlage: 48 Wohnungen, Messungen und Prüfprotokolle", sr: "Стамбени блок: 48 станова, мерења и записници" }, docName: "Wohnanlage Dresden", crew: 2, foreman: "petar" },
];

export const PEOPLE: Person[] = [
  { id: "marko", name: { en: "Marko P.", de: "Marko P.", sr: "Марко П." }, site: "P1", role: "foreman" },
  { id: "stefan", name: { en: "Stefan I.", de: "Stefan I.", sr: "Стефан И." }, site: "P1", role: "electrician" },
  { id: "nenad", name: { en: "Nenad Đ.", de: "Nenad Đ.", sr: "Ненад Ђ." }, site: "P2", role: "foreman" },
  { id: "ivan", name: { en: "Ivan R.", de: "Ivan R.", sr: "Иван Р." }, site: "P2", role: "electrician" },
  { id: "dejan", name: { en: "Dejan S.", de: "Dejan S.", sr: "Дејан С." }, site: "P3", role: "foreman" },
  { id: "milos", name: { en: "Miloš K.", de: "Miloš K.", sr: "Милош К." }, site: "P3", role: "electrician" },
  { id: "petar", name: { en: "Petar V.", de: "Petar V.", sr: "Петар В." }, site: "P4", role: "foreman" },
];

export const DATA: HomeData = {
  today: { date: "2026-11-27", sites: SITES.length, crews: SITES.length, workers: SITES.reduce((a, s) => a + s.crew, 0) },
  sites: SITES,
  people: PEOPLE,
  reportStatus: { P1: "sent", P2: "draft", P3: "draft", P4: "missing" },
  savedHoursMonth: 38,
};
