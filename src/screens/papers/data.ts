// Reference data of this screen, served by the mock API as GET /api/papers. Invented.
// Worker papers (visa, insurance certificate, registration, training, medical) with expiry warnings.
// The list of papers is an example to check with the company, not legal advice.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "matrix" | "expiry" | "scan" | "actions";

export type PaperKey = "passport" | "visa" | "insurance" | "registration" | "safety" | "medical";

/**
 * One cell of the matrix. `valid` with the expiry as written on the document (year, year-month or full date, ISO);
 * `done` for a registration without expiry; `pending` while it is in progress; `missing`; `expired` with the date.
 */
export type PaperValue =
  | { kind: "valid"; until: string; conf?: number }
  | { kind: "done" }
  | { kind: "pending" }
  | { kind: "missing" }
  | { kind: "expired"; on: string };

/** New helpers who have not travelled to Germany yet (the helper intake); they are not in the home people list. */
export type NewcomerId = "luka" | "aleksa";
export type WorkerId = PersonId | NewcomerId;

export interface WorkerPapers {
  worker: WorkerId;
  site: SiteId;
  papers: Record<PaperKey, PaperValue>;
  /** Name of a worker who is not in the home people list (a newcomer). */
  name?: Text;
  /** Planned travel date to the site (ISO), for a worker not yet in Germany: drives the apply-by rule. */
  travel?: string;
}

export type PaperAction = "renew" | "replace" | "obtain" | "pull" | "schedule" | "later";

/** A rule hit with the AI's proposal; the office decides. */
export interface PaperWarning {
  id: string;
  worker: WorkerId;
  paper: PaperKey;
  title: Text;
  reason: Text;
  /** Confidence of a date the AI read from a scan, when the warning rests on one. */
  conf: number | null;
  /** The choices offered, first one suggested. */
  actions: PaperAction[];
}

export interface PapersData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Today's date for the expiry rules. */
  today: string;
  papers: { key: PaperKey; label: Text }[];
  /** Warn this many days before a paper expires. */
  warnDays: number;
  /** Apply-by rule: a new visa / registration takes this many weeks (invented demo value), plus a buffer in weeks. */
  leadWeeks: number;
  bufferWeeks: number;
  workers: WorkerPapers[];
  warnings: PaperWarning[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const valid = (until: string, conf?: number): PaperValue => (conf === undefined ? { kind: "valid", until } : { kind: "valid", until, conf });

const WARNINGS: PaperWarning[] = [
  {
    id: "W-nenad-visa",
    worker: "nenad",
    paper: "visa",
    title: { en: "Nenad Đ. · visa expires on 12 Dec 2026", de: "Nenad Đ. · Visum läuft am 12.12.2026 ab", sr: "Ненад Ђ. · виза истиче 12.12.2026." },
    reason: { en: "Project P2 runs until January. The AI read the date from the scan of the visa. Suggestion: start the renewal now or plan a replacement on P2.", de: "Das Projekt P2 läuft bis Januar. Die KI hat das Datum aus dem Scan des Visums gelesen. Vorschlag: Verlängerung sofort einleiten oder Ersatz auf P2 planen.", sr: "Пројекат P2 траје до јануара. AI је датум прочитао са скена визе. Предлог: одмах покренути продужење или планирати замену на P2." },
    conf: 93,
    actions: ["renew", "replace"],
  },
  {
    id: "W-milos-insurance",
    worker: "milos",
    paper: "insurance",
    title: { en: "Miloš K. · no insurance certificate", de: "Miloš K. · keine Versicherungsbescheinigung", sr: "Милош К. · нема потврде о осигурању" },
    reason: { en: "Working on P3 since Wednesday. Suggestion: get the certificate urgently; until then the office decides whether he stays on the site.", de: "Arbeitet seit Mittwoch auf P3. Vorschlag: Bescheinigung dringend beschaffen; bis dahin entscheidet das Büro, ob er auf der Baustelle bleibt.", sr: "Ради на P3 од среде. Предлог: хитно прибавити потврду; до тада канцеларија одлучује да ли остаје на градилишту." },
    conf: null,
    actions: ["obtain", "pull"],
  },
  {
    id: "W-petar-safety",
    worker: "petar",
    paper: "safety",
    title: { en: "Petar V. · safety training expired on 20 Nov", de: "Petar V. · Sicherheitsunterweisung am 20.11. abgelaufen", sr: "Петар В. · обука о безбедности истекла 20.11." },
    reason: { en: "Suggestion: an online refresher before the next shift; the AI can prepare a short briefing in Serbian from the German site rules.", de: "Vorschlag: Online-Auffrischung vor der nächsten Schicht; die KI kann aus der deutschen Baustellenordnung eine kurze Unterweisung auf Serbisch vorbereiten.", sr: "Предлог: онлајн обнова пре следеће смене; AI може да припреми кратку обуку на српском из немачког упутства градилишта." },
    conf: null,
    actions: ["schedule", "later"],
  },
];

export const DATA: PapersData = {
  plan: ["matrix", "expiry", "scan", "actions"],
  today: "2026-11-27",
  papers: [
    { key: "passport", label: { en: "Passport", de: "Reisepass", sr: "Пасош" } },
    { key: "visa", label: { en: "Visa / work permit", de: "Visum / Arbeitserlaubnis", sr: "Виза / радна дозвола" } },
    { key: "insurance", label: { en: "Insurance certificate (RS–DE)", de: "Versicherungsbescheinigung (RS–DE)", sr: "Потврда о осигурању (RS–DE)" } },
    { key: "registration", label: { en: "Registration in Germany", de: "Anmeldung in Deutschland", sr: "Пријава у Немачкој" } },
    { key: "safety", label: { en: "Safety training", de: "Sicherheitsunterweisung", sr: "Обука о безбедности" } },
    { key: "medical", label: { en: "Occupational medical check", de: "Arbeitsmedizinische Untersuchung", sr: "Лекарски" } },
  ],
  warnDays: 30,
  leadWeeks: 4,
  bufferWeeks: 1,
  workers: [
    { worker: "marko", site: "P1", papers: { passport: valid("2031"), visa: valid("2027-08", 96), insurance: valid("2027-03"), registration: { kind: "done" }, safety: valid("2027-02", 68), medical: valid("2027-06") } },
    { worker: "nenad", site: "P2", papers: { passport: valid("2029"), visa: valid("2026-12-12", 93), insurance: valid("2027-01", 88), registration: { kind: "done" }, safety: valid("2027-05"), medical: valid("2027-04") } },
    { worker: "milos", site: "P3", papers: { passport: valid("2033"), visa: valid("2027-05", 95), insurance: { kind: "missing" }, registration: { kind: "pending" }, safety: valid("2027-11"), medical: valid("2027-10") } },
    { worker: "petar", site: "P4", papers: { passport: valid("2028"), visa: valid("2027-03", 94), insurance: valid("2027-06"), registration: { kind: "done" }, safety: { kind: "expired", on: "2026-11-20" }, medical: valid("2027-09") } },
    { worker: "dejan", site: "P3", papers: { passport: valid("2030"), visa: valid("2027-07", 97), insurance: valid("2027-02"), registration: { kind: "done" }, safety: valid("2027-01"), medical: valid("2026-12", 74) } },
    { worker: "luka", site: "P2", name: { en: "Luka M.", de: "Luka M.", sr: "Лука М." }, travel: "2026-12-05", papers: { passport: valid("2032"), visa: { kind: "missing" }, insurance: valid("2027-12"), registration: { kind: "missing" }, safety: { kind: "pending" }, medical: valid("2027-10") } },
    { worker: "aleksa", site: "P1", name: { en: "Aleksa J.", de: "Aleksa J.", sr: "Алекса Ј." }, travel: "2027-01-09", papers: { passport: valid("2034"), visa: { kind: "missing" }, insurance: valid("2028-01"), registration: { kind: "missing" }, safety: { kind: "pending" }, medical: valid("2027-11") } },
  ],
  warnings: WARNINGS,
  queue: WARNINGS.map((w) => ({ id: w.id })),
};
