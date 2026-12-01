// Reference data of this screen, served by the mock API as GET /api/crew. Invented.
// Crew plan for this week and next: who is posted on which site, travel days, housing, van and the state of their papers.
// The papers come from the /papers seed by worker id, so both screens show the same dates.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import { DATA as PAPERS, type WorkerId, type WorkerPapers } from "@/screens/papers/data";

export type WeekKey = "this" | "next";

export interface Week { key: WeekKey; from: string; to: string; number: number }

/** One worker posted to one site: work days, travel days (there and back), housing and van. */
export interface Posting {
  id: string;
  worker: WorkerId;
  site: SiteId;
  role: "foreman" | "fitter" | "helper";
  from: string;
  to: string;
  travelOut: string;
  travelBack: string;
  housing: Text;
  van: string;
}

export type ConflictKind = "double" | "papers" | "foreman" | "pair" | "applyBy";

/** A conflict the AI found in the plan, with its reason, a suggested swap and the confidence of that suggestion. */
export interface CrewConflict {
  id: string;
  kind: ConflictKind;
  week: WeekKey;
  /** The site(s) and the worker the conflict is about. */
  sites: SiteId[];
  worker: WorkerId | null;
  title: Text;
  reason: Text;
  suggestion: Text;
  conf: number;
  /** For a helper without a fitter: the fitter the AI suggests as the pair. */
  fitter?: PersonId;
}

/** Work a person may do alone or only next to a fitter (invented list). */
export type TaskKey = "trays" | "cables" | "sockets" | "boards" | "measure";
/** The helper -> fitter checklist (invented, about six steps). */
export type StepKey = "induction" | "trays" | "sockets" | "board" | "measure" | "terms";

/** What one worker may do alone today, and for a helper the checklist steps already done. */
export interface WorkerSkills { worker: WorkerId; alone: TaskKey[]; done?: StepKey[] }

/** The AI's next step for a helper: let one task be done alone. The reason and confidence are shown; a person decides. */
export interface SkillSuggestion { id: string; worker: WorkerId; task: TaskKey; reason: Text; conf: number }

export interface CrewData {
  /** Today's date for the paper rules (same as /papers). */
  today: string;
  /** Warn this many days before a paper expires (same as /papers). */
  warnDays: number;
  weeks: Week[];
  sites: SiteId[];
  postings: Posting[];
  /** Apply-by rule for a missing visa / registration (same as /papers): travel date − lead weeks − buffer weeks. */
  leadWeeks: number;
  bufferWeeks: number;
  /** Papers of the posted workers, read from the papers seed by worker id. Workers without a record are not in the list. */
  papers: WorkerPapers[];
  paperLabels: typeof PAPERS.papers;
  conflicts: CrewConflict[];
  tasks: { key: TaskKey; label: Text }[];
  steps: { key: StepKey; label: Text }[];
  skills: WorkerSkills[];
  suggestions: SkillSuggestion[];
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
  { id: "stefan-P1", worker: "stefan", site: "P1", role: "fitter", from: "2026-11-09", to: "2026-12-19", travelOut: "2026-11-08", travelBack: "2026-12-19", housing: housing.leipzig, van: "BG 482-KA" },
  { id: "milos-P1", worker: "milos", site: "P1", role: "helper", from: "2026-11-30", to: "2026-12-11", travelOut: "2026-11-29", travelBack: "2026-12-12", housing: housing.leipzig, van: "BG 482-KA" },
  { id: "nenad-P2", worker: "nenad", site: "P2", role: "foreman", from: "2026-11-16", to: "2026-12-18", travelOut: "2026-11-15", travelBack: "2026-12-19", housing: housing.kassel, van: "NS 107-VT" },
  { id: "ivan-P2", worker: "ivan", site: "P2", role: "fitter", from: "2026-11-16", to: "2026-12-18", travelOut: "2026-11-15", travelBack: "2026-12-19", housing: housing.kassel, van: "NS 107-VT" },
  { id: "dejan-P3", worker: "dejan", site: "P3", role: "foreman", from: "2026-11-09", to: "2026-12-11", travelOut: "2026-11-08", travelBack: "2026-12-12", housing: housing.nuremberg, van: "BG 915-EL" },
  { id: "milos-P3", worker: "milos", site: "P3", role: "helper", from: "2026-11-25", to: "2026-12-04", travelOut: "2026-11-24", travelBack: "2026-12-05", housing: housing.nuremberg, van: "BG 915-EL" },
  { id: "luka-P2", worker: "luka", site: "P2", role: "helper", from: "2026-12-07", to: "2026-12-18", travelOut: "2026-12-05", travelBack: "2026-12-19", housing: housing.kassel, van: "NS 107-VT" },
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
    reason: { en: "Marko P. travels home on 28 Nov and no other foreman is planned on P1. Stefan I. is an electrician and Miloš K. a helper.", de: "Marko P. fährt am 28.11. nach Hause, und auf P1 ist kein anderer Vorarbeiter geplant. Stefan I. ist Elektromonteur, Miloš K. Helfer.", sr: "Марко П. путује кући 28.11, а на P1 није планиран други пословођа. Стефан И. је електромонтер, а Милош К. помоћник." },
    suggestion: { en: "Petar V. (P4 Dresden, measurements done on 27 Nov) leads P1 from 30 Nov. His safety training expired on 20 Nov: renew it before he starts.", de: "Petar V. (P4 Dresden, Messungen am 27.11. fertig) leitet P1 ab 30.11. Seine Sicherheitsunterweisung ist am 20.11. abgelaufen: vor dem Start erneuern.", sr: "Петар В. (P4 Дрезден, мерења завршена 27.11) води P1 од 30.11. Обука о безбедности му је истекла 20.11: обновити је пре почетка." },
    conf: 64,
  },
  {
    id: "C-milos-pair",
    kind: "pair",
    week: "this",
    sites: ["P3"],
    worker: "milos",
    title: { en: "Miloš K. (helper) has no electrician on P3 from 25 Nov to 4 Dec", de: "Miloš K. (Helfer) hat vom 25.11. bis 4.12. keinen Elektromonteur auf P3", sr: "Милош К. (помоћник) нема електромонтера на P3 од 25.11. до 4.12." },
    reason: { en: "On P3 only Dejan S. is planned, and he leads the site as foreman. A helper works next to an electrician; the foreman is not counted as the pair. Ivan R. is the only electrician whose site keeps a foreman and has no helper until 7 Dec.", de: "Auf P3 ist nur Dejan S. geplant, und er leitet die Baustelle als Vorarbeiter. Ein Helfer arbeitet neben einem Elektromonteur; der Vorarbeiter zählt nicht als Partner. Ivan R. ist der einzige Elektromonteur, dessen Baustelle einen Vorarbeiter behält und bis 7.12. keinen Helfer hat.", sr: "На P3 је планиран само Дејан С., а он води градилиште као пословођа. Помоћник ради уз електромонтера; пословођа се не рачуна као пар. Иван Р. је једини електромонтер чије градилиште задржава пословођу и нема помоћника до 7.12." },
    suggestion: { en: "Pair Miloš with Ivan R.: Ivan moves from P2 to P3 from 30 Nov to 4 Dec and is back on P2 on 7 Dec, when Luka M. starts. Until 30 Nov Dejan S. gives Miloš only work he may do alone.", de: "Miloš mit Ivan R. als Paar einteilen: Ivan wechselt vom 30.11. bis 4.12. von P2 auf P3 und ist am 7.12., wenn Luka M. anfängt, wieder auf P2. Bis 30.11. gibt Dejan S. Miloš nur Arbeiten, die er allein machen darf.", sr: "Милош у пару са Иваном Р.: Иван прелази са P2 на P3 од 30.11. до 4.12. и враћа се на P2 7.12, кад Лука М. почиње. До 30.11. Дејан С. даје Милошу само послове које сме сам да ради." },
    conf: 72,
    fitter: "ivan",
  },
  {
    id: "C-luka-visa",
    kind: "applyBy",
    week: "next",
    sites: ["P2"],
    worker: "luka",
    title: { en: "Luka M. · no visa or registration yet, travels on 5 Dec", de: "Luka M. · noch kein Visum und keine Anmeldung, Anreise am 5.12.", sr: "Лука М. · још нема визу ни пријаву, путује 5.12." },
    reason: { en: "The apply-by rule from Worker papers: the papers were not applied for in time, so they cannot arrive before the trip. Luka is a new helper planned next to Ivan R. on P2.", de: "Die Antragsfrist-Regel aus „Arbeiterunterlagen“: Die Unterlagen wurden nicht rechtzeitig beantragt und können vor der Anreise nicht da sein. Luka ist ein neuer Helfer, geplant neben Ivan R. auf P2.", sr: "Правило рока из „Папира радника“: папири нису предати на време, па не могу стићи пре путовања. Лука је нов помоћник, планиран уз Ивана Р. на P2." },
    suggestion: { en: "Keep Luka in Serbia: the office applies for the visa and registration today and plans his trip for January, once the visa is issued. P2 works without a helper until then.", de: "Luka bleibt in Serbien: Das Büro beantragt heute Visum und Anmeldung und plant seine Anreise für Januar, sobald das Visum erteilt ist. P2 arbeitet bis dahin ohne Helfer.", sr: "Лука остаје у Србији: канцеларија данас предаје захтев за визу и пријаву и планира његово путовање за јануар, кад виза стигне. P2 до тада ради без помоћника." },
    conf: 88,
  },
];

const TASKS: CrewData["tasks"] = [
  { key: "trays", label: { en: "Cable trays and fixings", de: "Kabeltrassen und Befestigungen", sr: "Регали и причвршћивање" } },
  { key: "cables", label: { en: "Pull cables", de: "Kabel ziehen", sr: "Провлачење каблова" } },
  { key: "sockets", label: { en: "Connect sockets and switches", de: "Steckdosen und Schalter anschließen", sr: "Повезивање утичница и прекидача" } },
  { key: "boards", label: { en: "Wire a distribution board", de: "Verteiler verdrahten", sr: "Повезивање разводног ормана" } },
  { key: "measure", label: { en: "Measurements for the test report", de: "Messungen für das Prüfprotokoll", sr: "Мерења за записник о испитивању" } },
];

const STEPS: CrewData["steps"] = [
  { key: "induction", label: { en: "Safety induction and first-aid course", de: "Sicherheitsunterweisung und Erste-Hilfe-Kurs", sr: "Обука о безбедности и курс прве помоћи" } },
  { key: "trays", label: { en: "Two weeks of trays and cable pulling alone, no findings", de: "Zwei Wochen Trassen und Kabelziehen allein, ohne Befund", sr: "Две недеље регала и провлачења каблова сам, без примедби" } },
  { key: "sockets", label: { en: "20 sockets and switches connected, checked by an electrician or foreman", de: "20 Steckdosen und Schalter angeschlossen, von Elektromonteur oder Vorarbeiter geprüft", sr: "20 утичница и прекидача повезано, проверио електромонтер или пословођа" } },
  { key: "board", label: { en: "One sub-distribution board wired together with an electrician", de: "Einen Unterverteiler zusammen mit einem Elektromonteur verdrahtet", sr: "Један разводни орман повезан заједно са електромонтером" } },
  { key: "measure", label: { en: "Measurement basics (insulation, loop impedance) with an electrician", de: "Messgrundlagen (Isolation, Schleifenimpedanz) mit einem Elektromonteur", sr: "Основе мерења (изолација, импеданса петље) са електромонтером" } },
  { key: "terms", label: { en: "German site terms and the daily report: short check with the foreman", de: "Deutsche Baustellenbegriffe und Bautagebuch: kurze Prüfung mit dem Vorarbeiter", sr: "Немачки појмови са градилишта и дневни извештај: кратка провера са пословођом" } },
];

const ALL: TaskKey[] = ["trays", "cables", "sockets", "boards", "measure"];

const SKILLS: WorkerSkills[] = [
  { worker: "milos", alone: ["trays", "cables"], done: ["induction", "trays", "sockets"] },
  { worker: "luka", alone: [], done: [] },
  { worker: "stefan", alone: ALL },
  { worker: "ivan", alone: ALL },
  { worker: "marko", alone: ALL },
  { worker: "nenad", alone: ALL },
  { worker: "dejan", alone: ALL },
];

const SUGGESTIONS: SkillSuggestion[] = [
  {
    id: "S-milos-sockets",
    worker: "milos",
    task: "sockets",
    reason: { en: "Checklist step 3 is done: Dejan S. checked 20 of his sockets and switches on P3 without a finding, and he has pulled cables alone for three weeks.", de: "Checklistenschritt 3 ist erledigt: Dejan S. hat 20 seiner Steckdosen und Schalter auf P3 ohne Befund geprüft, und er zieht seit drei Wochen allein Kabel.", sr: "Корак 3 са листе је завршен: Дејан С. је на P3 проверио 20 његових утичница и прекидача без примедбе, а он већ три недеље сам провлачи каблове." },
    conf: 81,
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
  leadWeeks: PAPERS.leadWeeks,
  bufferWeeks: PAPERS.bufferWeeks,
  papers: PAPERS.workers.filter((w) => posted.includes(w.worker)),
  paperLabels: PAPERS.papers,
  conflicts: CONFLICTS,
  tasks: TASKS,
  steps: STEPS,
  skills: SKILLS,
  suggestions: SUGGESTIONS,
  queue: [...CONFLICTS, ...SUGGESTIONS].map((c) => ({ id: c.id })),
};
