// Reference data of this screen, served by the mock API as GET /api/hours. Invented.
// Weekly hours under German working-time rules, regie work and money waiting for a signature.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "week" | "regie" | "draft" | "kpis";

export interface WorkerWeek {
  worker: PersonId;
  site: SiteId;
  /** Hours per day, in the order of `week.days`; 0 = not on site. */
  hours: number[];
  /** Start of work per day, as hours after midnight (6.5 = 06:30). */
  start: number[];
}

export interface RegieWork {
  id: string;
  site: SiteId;
  what: Text;
  hours: number;
  signed: boolean;
  /** Days since the work was done without the site supervisor's signature. */
  daysWaiting: number;
  /** The AI's German regie report draft, when there is one. */
  draftDe: string | null;
}

/** An AI note or a rule hit waiting for a person's decision. */
export interface HoursNote {
  id: string;
  kind: "draft" | "ai" | "rule";
  /** What the note is about: a regie report id or a worker. */
  ref: string;
  /** For a rule note: the day it is about (index into `week.days`). */
  day?: number;
  conf: number | null;
  title: Text;
  reason: Text;
}

/** The four clock taps of a working day, in order; the break is optional. */
export const CLOCK_STEPS = ["in", "breakStart", "breakEnd", "out"] as const;
export type ClockStep = (typeof CLOCK_STEPS)[number];
/** The times a tap records in the demo (hours after midnight): the demo has no real clock and no location tracking. */
export type ClockTimes = Record<ClockStep, number>;

export interface TodayOnSite {
  /** Index into `week.days` of the day being clocked. */
  day: number;
  /** The site the plan sends the crew to today, and why. */
  site: SiteId;
  reason: Text;
  times: Partial<Record<PersonId, ClockTimes>>;
}

export interface HoursData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  week: { number: number; days: string[] };
  /** Simplified German working-time rules: breaks are 30 min over 6 h and 45 min over 9 h of work. */
  rules: { maxHoursDay: number; minRestHours: number; sundayWork: boolean; breaks: { over: number; hours: number }[] };
  /** € per hour of regie work (invented). */
  rate: number;
  workers: WorkerWeek[];
  regie: RegieWork[];
  /** A regie report turns red after this many days without a signature. */
  redAfterDays: number;
  notes: HoursNote[];
  today: TodayOnSite;
  /** Hours of office work saved this week (the team's estimate). */
  savedHoursWeek: number;
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const NOTES: HoursNote[] = [
  {
    id: "R-31",
    kind: "draft",
    ref: "R-31",
    conf: 89,
    title: { en: "AI draft of extra-work report R-31", de: "KI-Entwurf Regiebericht R-31", sr: "AI нацрт режијског извештаја R-31" },
    reason: { en: "From the daily reports of 24 and 25 Nov. Unsigned for 4 days: the longer it waits, the harder it is to bill.", de: "Aus den Bautagebüchern vom 24. und 25.11. Seit 4 Tagen ohne Unterschrift: je länger er wartet, desto schwerer ist er abzurechnen.", sr: "Из дневних извештаја од 24. и 25.11. Без потписа 4 дана: што дуже чека, то га је теже наплатити." },
  },
  {
    id: "R-33",
    kind: "ai",
    ref: "R-33",
    conf: 74,
    title: { en: "AI note · R-33", de: "KI-Hinweis · R-33", sr: "AI запажање · R-33" },
    reason: { en: "Waiting time for the scaffolding (8 h) can usually only be billed if the obstruction was reported in writing. For P2 the notice was suggested today; for P3 the daily reports contain no written notice.", de: "Wartezeit auf das Gerüst (8 h) ist meist nur abrechenbar, wenn die Behinderung schriftlich angezeigt wurde. Für P2 wurde die Anzeige heute vorgeschlagen; für P3 enthalten die Bautagebücher keine schriftliche Anzeige.", sr: "Чекање на скелу (8 h) наплативо је углавном ако је ометање пријављено писмено. За P2 пријава је предложена данас; за P3 у дневницима нема писане пријаве." },
  },
  {
    id: "H-marko-wed",
    kind: "rule",
    ref: "marko",
    day: 2,
    conf: null,
    title: { en: "Rule · Marko P. · Wednesday 11.5 h", de: "Regel · Marko P. · Mittwoch 11,5 h", sr: "Правило · Марко П. · среда 11,5 h" },
    reason: { en: "Over 10 h. Wednesday's P1 daily report notes “commissioning, waiting for the inspector”. Suggestion: accept with a note and check the 11 h rest before Thursday.", de: "Über 10 h. Das Bautagebuch P1 vom Mittwoch vermerkt „Inbetriebnahme, Warten auf den Prüfer“. Vorschlag: mit Vermerk annehmen, die Ruhezeit von 11 h bis Donnerstag prüfen.", sr: "Преко 10 h. Дневни извештај P1 за среду бележи „пуштање у рад, чекали испитивача“. Предлог: прихватити уз напомену, проверити одмор од 11 h до четвртка." },
  },
  {
    id: "H-dejan-tue",
    kind: "rule",
    ref: "dejan",
    day: 1,
    conf: null,
    title: { en: "Rule · Dejan S. · Tuesday 12 h", de: "Regel · Dejan S. · Dienstag 12 h", sr: "Правило · Дејан С. · уторак 12 h" },
    reason: { en: "Over 10 h, and only 10 h 45 min rest before the start on Wednesday (05:30). The P3 daily report notes “connecting the main distribution board before the inspection”. Suggestion: accept with a note and start later on Wednesday.", de: "Über 10 h, und bis zum Beginn am Mittwoch (05:30) nur 10 h 45 min Ruhezeit. Das Bautagebuch P3 vermerkt „Anschluss der Hauptverteilung vor der Prüfung“. Vorschlag: mit Vermerk annehmen und am Mittwoch später beginnen.", sr: "Преко 10 h, а до почетка у среду (05:30) само 10 h 45 min одмора. Дневни извештај P3 бележи „повезивање ГРО пре испитивања“. Предлог: прихватити уз напомену и у среду почети касније." },
  },
];

export const DATA: HoursData = {
  plan: ["week", "regie", "draft", "kpis"],
  week: { number: 48, days: ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"] },
  rules: { maxHoursDay: 10, minRestHours: 11, sundayWork: false, breaks: [{ over: 6, hours: 0.5 }, { over: 9, hours: 0.75 }] },
  rate: 58,
  workers: [
    { worker: "marko", site: "P1", hours: [10, 10, 11.5, 10, 9], start: [7, 7, 6.5, 7, 7] },
    { worker: "stefan", site: "P1", hours: [10, 10, 10, 10, 8], start: [7, 7, 7, 7, 7] },
    { worker: "nenad", site: "P2", hours: [9, 9, 9, 9, 9], start: [7, 7, 7, 7, 7] },
    { worker: "ivan", site: "P2", hours: [9, 9, 9, 9, 9], start: [7, 7, 7, 7, 7] },
    { worker: "dejan", site: "P3", hours: [10, 12, 10, 10, 10], start: [7, 6, 5.5, 7, 7] },
    { worker: "milos", site: "P3", hours: [0, 0, 8, 8, 8], start: [7, 7, 7, 7, 7] },
    { worker: "petar", site: "P4", hours: [8, 8, 8, 8, 6], start: [7, 7, 7, 7, 7] },
  ],
  regie: [
    {
      id: "R-31",
      site: "P2",
      what: { en: "Extra outgoing circuit for the X-ray room, ordered by the site supervisor", de: "Zusätzlicher Abgang für den Röntgenraum, auf Anordnung der Bauleitung", sr: "Додатни извод за салу за снимање, по налогу надзора" },
      hours: 14,
      signed: false,
      daysWaiting: 4,
      draftDe: "Regiebericht Nr. 31 – Krankenhausneubau Kassel, Bauteil B\nDatum: 24.–25.11.2026\nAuftrag: zusätzlicher Abgang für Raum B.214, Anordnung der Bauleitung vom 24.11.\nPersonal: 2 Elektriker, je 7 h = 14 h\nMaterial: 25 m NYM-J 5×4 mm², 1 LS-Schalter C32 3P\n\nUnterschrift Bauleitung: ____________",
    },
    { id: "R-32", site: "P1", what: { en: "Moving the distribution board at the client's request", de: "Versetzen des Verteilers auf Wunsch des Auftraggebers", sr: "Померање ормана по захтеву купца" }, hours: 6, signed: true, daysWaiting: 0, draftDe: null },
    { id: "R-33", site: "P3", what: { en: "Waiting for the scaffolding, 2 workers × 4 h", de: "Wartezeit auf das Gerüst, 2 Arbeiter je 4 h", sr: "Чекање на скелу, 2 радника по 4 h" }, hours: 8, signed: false, daysWaiting: 2, draftDe: null },
  ],
  redAfterDays: 3,
  notes: NOTES,
  today: {
    day: 4,
    site: "P1",
    reason: { en: "The plan sends Marko P.'s crew to P1 Leipzig today: floor boards, 2 people on site.", de: "Der Einsatzplan schickt die Kolonne von Marko P. heute nach P1 Leipzig: Etagenverteiler, 2 Personen vor Ort.", sr: "Распоред шаље екипу Марка П. данас на P1 Лајпциг: развод по спратовима, 2 особе на градилишту." },
    times: {
      marko: { in: 6.5, breakStart: 11.5, breakEnd: 12, out: 18 },
      stefan: { in: 7, breakStart: 12, breakEnd: 12.5, out: 15.5 },
      nenad: { in: 7, breakStart: 12, breakEnd: 12.5, out: 16.5 },
      ivan: { in: 7, breakStart: 12, breakEnd: 12.5, out: 16 },
      dejan: { in: 7, breakStart: 12, breakEnd: 12.5, out: 17.5 },
      milos: { in: 7, breakStart: 12, breakEnd: 12.5, out: 15.5 },
      petar: { in: 7, breakStart: 11.5, breakEnd: 12, out: 14.5 },
    },
  },
  savedHoursWeek: 5,
  queue: NOTES.map((n) => ({ id: n.id })),
};
