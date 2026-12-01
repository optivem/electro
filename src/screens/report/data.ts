// Reference data of this screen, served by the mock API as GET /api/report. Invented.
// Daily site report: the foreman's Serbian voice note and photos become the German site diary.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "voice" | "extract" | "diary" | "tasks";

export type FieldKey = "crew" | "hours" | "done" | "used" | "missing" | "blocker" | "weather";

export interface Photo {
  caption: Text;
  /** Image address; null shows the grey tile with the caption. */
  url: string | null;
}

export interface ExtractedField {
  key: FieldKey;
  value: Text;
  /** The AI's confidence, 0–100. */
  conf: number;
}

/** What a suggested task is: order material, a written obstruction notice to the customer, or a follow-up with the customer. */
export type TaskKind = "order" | "obstruction" | "followUp";

export interface SuggestedTask {
  id: string;
  kind: TaskKind;
  /** Who gets the task. */
  to: "purchasing" | "projectLead";
  text: Text;
  /** Why the AI suggests it. */
  reason: Text;
}

export interface DailyReport {
  id: string;
  site: SiteId;
  date: string;
  foreman: PersonId;
  /** The voice note: its length and the transcript, in Serbian as spoken. */
  voice: { seconds: number; transcript: string };
  photos: Photo[];
  fields: ExtractedField[];
  /** True when the foreman reported something that stops the work (then a written obstruction notice is suggested). */
  blocker: boolean;
  /** The German site diary (Bautagebuch) draft for the customer's site supervisor. */
  diaryDe: string;
  /** Confidence of the task suggestions as a whole. */
  tasksConf: number;
  tasks: SuggestedTask[];
}

export interface ReportData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  reports: DailyReport[];
  /** Items waiting for a person's decision (counted in "needs attention"): each report and each suggested task. */
  queue: { id: string }[];
}

const REPORTS: DailyReport[] = [
  {
    id: "DR-P2-1127",
    site: "P2",
    date: "2026-11-27",
    foreman: "nenad",
    voice: {
      seconds: 34,
      transcript: "Ево, данас нас четворица, од седам до пола пет. Завршили смо ожичење у пољу 3 и 4, повукли каблове за други спрат, негде 180 метара NYM пет пута два и по. Фале нам уводнице М25, нестало. Сутра не можемо на трећи спрат док не скину скелу, рекао сам Немцу, чекамо. Пада киша, радили смо унутра.",
    },
    photos: [
      { caption: { sr: "Поље 3 ожичено", de: "Feld 3 verdrahtet" }, url: null },
      { caption: { sr: "Каблови, 2. спрат", de: "Kabel, 2. OG" }, url: null },
      { caption: { sr: "Скела, 3. спрат", de: "Gerüst, 3. OG" }, url: null },
    ],
    fields: [
      { key: "crew", value: { sr: "4 електричара", de: "4 Elektriker" }, conf: 97 },
      { key: "hours", value: { sr: "07:00–16:30 (9 h уз паузу)", de: "07:00–16:30 (9 h mit Pause)" }, conf: 88 },
      { key: "done", value: { sr: "Ожичење поља 3 и 4; каблови 2. спрат", de: "Verdrahtung Felder 3 und 4; Kabelzug 2. OG" }, conf: 94 },
      { key: "used", value: { sr: "≈180 m NYM-J 5×2,5 mm²", de: "ca. 180 m NYM-J 5×2,5 mm²" }, conf: 86 },
      { key: "missing", value: { sr: "Уводнице M25", de: "Kabelverschraubungen M25" }, conf: 95 },
      { key: "blocker", value: { sr: "3. спрат: скела још није скинута", de: "3. OG: Gerüst noch nicht abgebaut" }, conf: 96 },
      { key: "weather", value: { sr: "киша, рад унутра", de: "Regen, Arbeiten im Innenbereich" }, conf: 99 },
    ],
    blocker: true,
    diaryDe: "Bautagebuch – Krankenhausneubau Kassel, Bauteil B – 27.11.2026\n\nWetter: Regen, Arbeiten im Innenbereich\nPersonal: 4 Elektriker, 07:00–16:30\nAusgeführte Arbeiten:\n– Verdrahtung Felder 3 und 4 abgeschlossen\n– Kabelzug 2. OG, ca. 180 m NYM-J 5×2,5 mm²\nBehinderung: 3. OG nicht zugänglich, Gerüst noch nicht abgebaut (Bauleitung mündlich informiert)\nMaterialbedarf: Kabelverschraubungen M25",
    tasksConf: 92,
    tasks: [
      {
        id: "DR-P2-1127-T1",
        kind: "order",
        to: "purchasing",
        text: { sr: "Уводнице M25 за P2, испорука до 01.12.", de: "Kabelverschraubungen M25 für P2, Lieferung bis 01.12." },
        reason: { sr: "Пословођа каже да су уводнице нестале.", de: "Der Vorarbeiter meldet, dass die Kabelverschraubungen aufgebraucht sind." },
      },
      {
        id: "DR-P2-1127-T2",
        kind: "obstruction",
        to: "projectLead",
        text: { sr: "Писмена пријава ометања (Behinderungsanzeige) немачком купцу: скела на 3. спрату.", de: "Schriftliche Behinderungsanzeige an den Auftraggeber: Gerüst im 3. OG." },
        reason: { sr: "Усмена порука није довољна; писмена штити фирму од пенала за кашњење.", de: "Eine mündliche Mitteilung reicht nicht; die schriftliche Anzeige schützt die Firma vor Vertragsstrafen wegen Verzug." },
      },
    ],
  },
  {
    id: "DR-P3-1127",
    site: "P3",
    date: "2026-11-27",
    foreman: "dejan",
    voice: {
      seconds: 28,
      transcript: "Данас нас тројица, од седам до пола шест. Повезали смо ГРО, поља један до четири, и измерили изолацију на доводима, све у реду. Повукли смо изводе, око шездесет метара NYY пет пута шеснаест. Материјала имамо довољно. У понедељак у девет пуштање у рад са њиховим испитивачем. Суво, радили смо унутра.",
    },
    photos: [
      { caption: { sr: "ГРО, поља 1–4", de: "Hauptverteilung, Felder 1–4" }, url: null },
      { caption: { sr: "Мерење изолације", de: "Isolationsmessung" }, url: null },
      { caption: { sr: "Изводи, траса", de: "Abgänge, Kabeltrasse" }, url: null },
    ],
    fields: [
      { key: "crew", value: { sr: "3 електричара", de: "3 Elektriker" }, conf: 98 },
      { key: "hours", value: { sr: "07:00–17:30 (10 h уз паузу)", de: "07:00–17:30 (10 h mit Pause)" }, conf: 90 },
      { key: "done", value: { sr: "Повезан ГРО, поља 1–4; мерење изолације довода у реду", de: "Hauptverteilung Felder 1–4 angeschlossen; Isolationsmessung der Zuleitungen ohne Befund" }, conf: 93 },
      { key: "used", value: { sr: "≈60 m NYY-J 5×16 mm²", de: "ca. 60 m NYY-J 5×16 mm²" }, conf: 87 },
      { key: "missing", value: { sr: "ништа", de: "nichts" }, conf: 92 },
      { key: "blocker", value: { sr: "нема", de: "keine" }, conf: 95 },
      { key: "weather", value: { sr: "суво, рад унутра", de: "trocken, Arbeiten im Innenbereich" }, conf: 99 },
    ],
    blocker: false,
    diaryDe: "Bautagebuch – Logistikzentrum Nürnberg – 27.11.2026\n\nWetter: trocken, Arbeiten im Innenbereich\nPersonal: 3 Elektriker, 07:00–17:30\nAusgeführte Arbeiten:\n– Hauptverteilung, Felder 1 bis 4 angeschlossen\n– Isolationsmessung der Zuleitungen, ohne Befund\n– Kabelzug Abgänge, ca. 60 m NYY-J 5×16 mm²\nBehinderung: keine\nMaterialbedarf: keiner\nNächster Termin: Inbetriebnahme 30.11.2026, 09:00, mit dem Prüfer des Auftraggebers",
    tasksConf: 84,
    tasks: [
      {
        id: "DR-P3-1127-T1",
        kind: "followUp",
        to: "projectLead",
        text: { sr: "Потврди немачком купцу термин пуштања у рад: 30.11. у 09:00.", de: "Termin der Inbetriebnahme beim Auftraggeber bestätigen: 30.11., 09:00." },
        reason: { sr: "Термин је поменут само усмено; писмена потврда спречава чекање на испитивача.", de: "Der Termin wurde nur mündlich genannt; eine schriftliche Bestätigung vermeidet Wartezeit auf den Prüfer." },
      },
    ],
  },
];

export const DATA: ReportData = {
  plan: ["voice", "extract", "diary", "tasks"],
  reports: REPORTS,
  queue: REPORTS.flatMap((r) => [{ id: r.id }, ...r.tasks.map((t) => ({ id: t.id }))]),
};
