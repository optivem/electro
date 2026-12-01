// Reference data of this screen, served by the mock API as GET /api/crew. Invented.
// Crew plan for this week and next: who is posted on which site, travel days, housing, van and the state of their papers.
// The papers come from the /papers seed by worker id, so both screens show the same dates.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import { DATA as PAPERS, type WorkerPapers } from "@/screens/papers/data";

export type WeekKey = "this" | "next";

export interface Week { key: WeekKey; from: string; to: string; number: number }

/** One worker posted to one site: work days, travel days (there and back), housing and van. */
export interface Posting {
  id: string;
  worker: PersonId;
  site: SiteId;
  role: "foreman" | "electrician";
  from: string;
  to: string;
  travelOut: string;
  travelBack: string;
  housing: Text;
  van: string;
}

export type ConflictKind = "double" | "papers" | "foreman";

/** A conflict the AI found in the plan, with its reason, a suggested swap and the confidence of that suggestion. */
export interface CrewConflict {
  id: string;
  kind: ConflictKind;
  week: WeekKey;
  /** The site(s) and the worker the conflict is about. */
  sites: SiteId[];
  worker: PersonId | null;
  title: Text;
  reason: Text;
  suggestion: Text;
  conf: number;
}

export interface CrewData {
  /** Today's date for the paper rules (same as /papers). */
  today: string;
  /** Warn this many days before a paper expires (same as /papers). */
  warnDays: number;
  weeks: Week[];
  sites: SiteId[];
  postings: Posting[];
  /** Papers of the posted workers, read from the papers seed by worker id. Workers without a record are not in the list. */
  papers: WorkerPapers[];
  paperLabels: typeof PAPERS.papers;
  conflicts: CrewConflict[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const housing = {
  leipzig: { en: "Fitter rooms, Leipzig-Plagwitz (4 beds)", de: "Monteurzimmer Leipzig-Plagwitz (4 Betten)", sr: "Собе за монтере, Лајпциг-Плагвиц (4 кревета)" },
  kassel: { en: "Flat, Kassel-Bettenhausen (3 beds)", de: "Ferienwohnung Kassel-Bettenhausen (3 Betten)", sr: "Стан, Касел-Бетенхаузен (3 кревета)" },
  nuremberg: { en: "Fitter rooms, Nuremberg-Langwasser (3 beds)", de: "Monteurzimmer Nürnberg-Langwasser (3 Betten)", sr: "Собе за монтере, Нирнберг-Лангвасер (3 кревета)" },
} satisfies Record<string, Text>;

const POSTINGS: Posting[] = [
  { id: "marko-P1", worker: "marko", site: "P1", role: "foreman", from: "2026-11-02", to: "2026-11-28", travelOut: "2026-11-01", travelBack: "2026-11-28", housing: housing.leipzig, van: "BG 482-KA" },
  { id: "stefan-P1", worker: "stefan", site: "P1", role: "electrician", from: "2026-11-09", to: "2026-12-19", travelOut: "2026-11-08", travelBack: "2026-12-19", housing: housing.leipzig, van: "BG 482-KA" },
  { id: "milos-P1", worker: "milos", site: "P1", role: "electrician", from: "2026-11-30", to: "2026-12-11", travelOut: "2026-11-29", travelBack: "2026-12-12", housing: housing.leipzig, van: "BG 482-KA" },
  { id: "nenad-P2", worker: "nenad", site: "P2", role: "foreman", from: "2026-11-16", to: "2026-12-18", travelOut: "2026-11-15", travelBack: "2026-12-19", housing: housing.kassel, van: "NS 107-VT" },
  { id: "ivan-P2", worker: "ivan", site: "P2", role: "electrician", from: "2026-11-16", to: "2026-12-18", travelOut: "2026-11-15", travelBack: "2026-12-19", housing: housing.kassel, van: "NS 107-VT" },
  { id: "dejan-P3", worker: "dejan", site: "P3", role: "foreman", from: "2026-11-09", to: "2026-12-11", travelOut: "2026-11-08", travelBack: "2026-12-12", housing: housing.nuremberg, van: "BG 915-EL" },
  { id: "milos-P3", worker: "milos", site: "P3", role: "electrician", from: "2026-11-25", to: "2026-12-04", travelOut: "2026-11-24", travelBack: "2026-12-05", housing: housing.nuremberg, van: "BG 915-EL" },
];

const CONFLICTS: CrewConflict[] = [
  {
    id: "C-milos-double",
    kind: "double",
    week: "next",
    sites: ["P3", "P1"],
    worker: "milos",
    title: { en: "Miloš K. is planned on two sites from 30 Nov to 4 Dec", de: "Miloš K. ist vom 30.11. bis 4.12. auf zwei Baustellen geplant", sr: "Милош К. је од 30.11. до 4.12. планиран на два градилишта" },
    reason: { en: "The P1 posting starts on 30 Nov, but the P3 posting runs until 4 Dec. Both plans use him for the same five days.", de: "Der Einsatz auf P1 beginnt am 30.11., der auf P3 läuft aber bis 4.12. Beide Pläne rechnen fünf Tage lang mit ihm.", sr: "Распоред на P1 почиње 30.11, а на P3 траје до 4.12. Оба плана рачунају на њега истих пет дана." },
    suggestion: { en: "Keep Miloš on P3 until 4 Dec and move his P1 start to 7 Dec; he travels with the P3 van on Saturday 5 Dec.", de: "Miloš bis 4.12. auf P3 lassen und seinen Start auf P1 auf den 7.12. verschieben; er fährt am Samstag, 5.12., mit dem Transporter von P3.", sr: "Милош остаје на P3 до 4.12, а почетак на P1 се помера на 7.12; путује комбијем са P3 у суботу 5.12." },
    conf: 86,
  },
  {
    id: "C-nenad-visa",
    kind: "papers",
    week: "next",
    sites: ["P2"],
    worker: "nenad",
    title: { en: "Nenad Đ. · visa expires on 12 Dec, posting runs until 18 Dec", de: "Nenad Đ. · Visum läuft am 12.12. ab, Einsatz bis 18.12.", sr: "Ненад Ђ. · виза истиче 12.12, распоред траје до 18.12." },
    reason: { en: "The date comes from the Worker papers table (AI read it from the scan). Without a renewed visa he cannot work on P2 for the last week.", de: "Das Datum stammt aus der Tabelle „Arbeiterunterlagen“ (von der KI aus dem Scan gelesen). Ohne verlängertes Visum kann er in der letzten Woche nicht auf P2 arbeiten.", sr: "Датум је из табеле „Папири радника“ (AI га је прочитао са скена). Без продужене визе не може да ради на P2 последње недеље." },
    suggestion: { en: "End Nenad's posting on 11 Dec; Dejan S. (P3 ends on 11 Dec) leads P2 from 14 to 18 Dec.", de: "Nenads Einsatz am 11.12. beenden; Dejan S. (P3 endet am 11.12.) leitet P2 vom 14. bis 18.12.", sr: "Ненадов распоред завршити 11.12; Дејан С. (P3 се завршава 11.12) води P2 од 14. до 18.12." },
    conf: 78,
  },
  {
    id: "C-p1-foreman",
    kind: "foreman",
    week: "next",
    sites: ["P1"],
    worker: null,
    title: { en: "P1 Leipzig has no foreman from 30 Nov", de: "P1 Leipzig hat ab 30.11. keinen Vorarbeiter", sr: "P1 Лајпциг нема пословођу од 30.11." },
    reason: { en: "Marko P. travels home on 28 Nov and no other foreman is planned on P1. Stefan I. and Miloš K. are electricians.", de: "Marko P. fährt am 28.11. nach Hause, und auf P1 ist kein anderer Vorarbeiter geplant. Stefan I. und Miloš K. sind Elektriker.", sr: "Марко П. путује кући 28.11, а на P1 није планиран други пословођа. Стефан И. и Милош К. су електричари." },
    suggestion: { en: "Petar V. (P4 Dresden, measurements done on 27 Nov) leads P1 from 30 Nov. His safety training expired on 20 Nov: renew it before he starts.", de: "Petar V. (P4 Dresden, Messungen am 27.11. fertig) leitet P1 ab 30.11. Seine Sicherheitsunterweisung ist am 20.11. abgelaufen: vor dem Start erneuern.", sr: "Петар В. (P4 Дрезден, мерења завршена 27.11) води P1 од 30.11. Обука о безбедности му је истекла 20.11: обновити је пре почетка." },
    conf: 64,
  },
];

const posted = [...new Set(POSTINGS.map((p) => p.worker))];

export const DATA: CrewData = {
  today: PAPERS.today,
  warnDays: PAPERS.warnDays,
  weeks: [
    { key: "this", from: "2026-11-23", to: "2026-11-29", number: 48 },
    { key: "next", from: "2026-11-30", to: "2026-12-06", number: 49 },
  ],
  sites: ["P1", "P2", "P3"],
  postings: POSTINGS,
  papers: PAPERS.workers.filter((w) => posted.includes(w.worker)),
  paperLabels: PAPERS.papers,
  conflicts: CONFLICTS,
  queue: CONFLICTS.map((c) => ({ id: c.id })),
};
