// Reference data of this screen, served by the mock API as GET /api/progress. Invented.
// Progress per site and section: the plan says how far a section should be today, the last confirmed figure says how far it is,
// and the AI reads the latest daily report and estimates a new done %. The foreman or the technical administrator confirms.
import type { Text } from "@/lib/contracts";

/** The sites of the company (same ids and cities as on home). */
export type ProgressSiteId = "P1" | "P2" | "P3" | "P4";

export interface ProgressSite {
  id: ProgressSiteId;
  city: Text;
  foreman: Text;
}

export interface Section {
  id: string;
  site: ProgressSiteId;
  name: Text;
  /** Planned done % as of today (from the schedule). */
  planned: number;
  /** Last confirmed done %. */
  done: number;
  /** The latest daily report about this section: date and the crew's voice note (Serbian, stays Serbian). */
  report: { date: string; text: string };
  /** The AI's reading of the report: a new done %, how sure it is and why. */
  ai: { estimate: number; conf: number; reason: Text };
}

export interface ProgressData {
  /** Today (ISO date). */
  date: string;
  /** A section more than this many points under the plan is flagged as behind. */
  behindBy: number;
  sites: ProgressSite[];
  sections: Section[];
  /** Estimates waiting for a person, counted in "needs attention". */
  queue: { id: string }[];
}

/** A saved decision on an estimate. `value` is the done % the person set when it differs from the AI's. */
export interface ProgressDecision {
  action: "confirmed" | "rejected";
  at: Date;
  value?: number;
}

export interface ProgressLog {
  at: Date;
  id: string;
  action: "confirmed" | "rejected" | "undone";
  /** Role id of the person who decided (the role picked in the shell). */
  by?: string;
  meta: { site: ProgressSiteId; before: number; after: number; edited?: boolean };
}

export interface ProgressState {
  decisions: Record<string, ProgressDecision>;
  log: ProgressLog[];
}

const SITES: ProgressSite[] = [
  { id: "P1", city: { en: "Leipzig", de: "Leipzig", sr: "Лајпциг" }, foreman: { en: "Marko P.", de: "Marko P.", sr: "Марко П." } },
  { id: "P2", city: { en: "Kassel", de: "Kassel", sr: "Касел" }, foreman: { en: "Nenad Đ.", de: "Nenad Đ.", sr: "Ненад Ђ." } },
  { id: "P3", city: { en: "Nuremberg", de: "Nürnberg", sr: "Нирнберг" }, foreman: { en: "Dejan S.", de: "Dejan S.", sr: "Дејан С." } },
  { id: "P4", city: { en: "Dresden", de: "Dresden", sr: "Дрезден" }, foreman: { en: "Petar V.", de: "Petar V.", sr: "Петар В." } },
];

const SECTIONS: Section[] = [
  {
    id: "P1-hv", site: "P1", planned: 80, done: 70,
    name: { en: "Main distribution board", de: "Hauptverteilung", sr: "Главни разводни орман" },
    report: { date: "2026-11-27", text: "Завршили смо повезивање свих извода у ГРО, остаје још обележавање и затварање поклопаца." },
    ai: { estimate: 78, conf: 92, reason: { en: "All outgoing feeders connected; only labelling and covers left (about a fifth of the work).", de: "Alle Abgänge angeschlossen; nur Beschriftung und Abdeckungen fehlen (etwa ein Fünftel der Arbeit).", sr: "Сви изводи повезани; остају само обележавање и поклопци (отприлике петина посла)." } },
  },
  {
    id: "P1-ev", site: "P1", planned: 60, done: 40,
    name: { en: "Floor boards, floors 1–3", de: "Etagenverteiler, 1.–3. OG", sr: "Спратни ормани, 1–3. спрат" },
    report: { date: "2026-11-27", text: "Други спрат монтиран, трећи чека ормар који касни од добављача." },
    ai: { estimate: 45, conf: 74, reason: { en: "Floor 2 of 3 mounted, floor 3 waits for a late board; wiring not mentioned.", de: "2. von 3 Etagen montiert, die 3. wartet auf einen verspäteten Verteiler; Verdrahtung nicht erwähnt.", sr: "Монтиран 2. од 3 спрата, 3. чека орман који касни; повезивање се не помиње." } },
  },
  {
    id: "P1-kt", site: "P1", planned: 70, done: 65,
    name: { en: "Cable trays and cabling", de: "Kabeltrassen und Verkabelung", sr: "Регали и каблирање" },
    report: { date: "2026-11-27", text: "Регали готови у целој згради, извукли смо каблове до другог спрата." },
    ai: { estimate: 72, conf: 88, reason: { en: "Trays finished everywhere; cables pulled to floor 2 of 3.", de: "Trassen überall fertig; Kabel bis zur 2. von 3 Etagen gezogen.", sr: "Регали свуда готови; каблови извучени до 2. од 3 спрата." } },
  },
  {
    id: "P2-uv", site: "P2", planned: 50, done: 30,
    name: { en: "Distribution boards, wing B", de: "Unterverteiler, Bauteil B", sr: "Разводни ормани, крило Б" },
    report: { date: "2026-11-27", text: "Поставили смо још четири ормара, укупно девет од двадесет." },
    ai: { estimate: 34, conf: 81, reason: { en: "9 of 20 boards set (45%), but none wired yet; mounting counts for about three quarters.", de: "9 von 20 Verteilern gesetzt (45 %), aber noch keiner verdrahtet; Montage zählt etwa drei Viertel.", sr: "Постављено 9 од 20 ормана (45 %), али ниједан још није повезан; монтажа носи око три четвртине." } },
  },
  {
    id: "P2-kb", site: "P2", planned: 65, done: 50,
    name: { en: "Cabling, wing B", de: "Verkabelung, Bauteil B", sr: "Каблирање, крило Б" },
    report: { date: "2026-11-26", text: "Вукли каблове у источном делу, пола дана стајали због скеле." },
    ai: { estimate: 58, conf: 66, reason: { en: "Work in the east part only, half a day lost; the report gives no metres, so the figure is a guess from hours worked.", de: "Nur im Ostteil gearbeitet, ein halber Tag Stillstand; der Bericht nennt keine Meter, die Zahl ist aus den Stunden geschätzt.", sr: "Рад само у источном делу, пола дана застоја; извештај не наводи метре, број је процена из сати." } },
  },
  {
    id: "P2-nl", site: "P2", planned: 30, done: 25,
    name: { en: "Emergency lighting", de: "Sicherheitsbeleuchtung", sr: "Противпанична расвета" },
    report: { date: "2026-11-27", text: "Монтирано 18 од 60 противпаничних светиљки на првом спрату." },
    ai: { estimate: 30, conf: 93, reason: { en: "18 of 60 luminaires mounted = 30%.", de: "18 von 60 Leuchten montiert = 30 %.", sr: "Монтирано 18 од 60 светиљки = 30 %." } },
  },
  {
    id: "P3-hv", site: "P3", planned: 90, done: 85,
    name: { en: "Main distribution board 6300 A", de: "Hauptverteilung 6300 A", sr: "ГРО 6300 A" },
    report: { date: "2026-11-27", text: "ГРО комплетно повезан, урађена мерења изолације, чекамо пријем." },
    ai: { estimate: 92, conf: 95, reason: { en: "Fully wired and insulation measured; only the acceptance is open.", de: "Vollständig verdrahtet, Isolation gemessen; nur die Abnahme ist offen.", sr: "Комплетно повезан, изолација измерена; отворен је само пријем." } },
  },
  {
    id: "P3-ss", site: "P3", planned: 85, done: 70,
    name: { en: "Busbar trunking", de: "Stromschienen", sr: "Сабирнички развод" },
    report: { date: "2026-11-27", text: "Монтирали још два сегмента шина у хали два, остаје хала три." },
    ai: { estimate: 74, conf: 77, reason: { en: "Two more segments in hall 2; hall 3 still to do. Segment count of hall 3 not in the report.", de: "Zwei weitere Abschnitte in Halle 2; Halle 3 fehlt noch. Abschnitte in Halle 3 stehen nicht im Bericht.", sr: "Још два сегмента у хали 2; хала 3 остаје. Број сегмената у хали 3 није у извештају." } },
  },
  {
    id: "P3-ib", site: "P3", planned: 40, done: 10,
    name: { en: "Commissioning", de: "Inbetriebnahme", sr: "Пуштање у рад" },
    report: { date: "2026-11-27", text: "Почели смо проверу заштита, наишли на проблем са подешавањем, звали смо произвођача." },
    ai: { estimate: 20, conf: 58, reason: { en: "Protection checks started but blocked by a setting problem; how much is done is unclear.", de: "Schutzprüfung begonnen, aber durch ein Einstellproblem blockiert; wie viel fertig ist, bleibt unklar.", sr: "Провера заштита почела, али је блокирана проблемом са подешавањем; колико је готово није јасно." } },
  },
  {
    id: "P4-ms", site: "P4", planned: 75, done: 60,
    name: { en: "Measurements in the flats", de: "Messungen in den Wohnungen", sr: "Мерења у становима" },
    report: { date: "2026-11-27", text: "Измерили смо још седам станова, укупно тридесет четири од четрдесет осам." },
    ai: { estimate: 71, conf: 90, reason: { en: "34 of 48 flats measured = 71%.", de: "34 von 48 Wohnungen gemessen = 71 %.", sr: "Измерено 34 од 48 станова = 71 %." } },
  },
  {
    id: "P4-pp", site: "P4", planned: 60, done: 35,
    name: { en: "Test reports", de: "Prüfprotokolle", sr: "Записници" },
    report: { date: "2026-11-26", text: "Записнике пишемо увече, данас урађено пет." },
    ai: { estimate: 40, conf: 72, reason: { en: "Five reports written today; the total written so far is not in the report, so the figure adds five to the last one.", de: "Heute fünf Protokolle geschrieben; die Gesamtzahl steht nicht im Bericht, die Zahl rechnet fünf zur letzten dazu.", sr: "Данас написано пет записника; укупан број није у извештају, па је на последњи број додато пет." } },
  },
  {
    id: "P4-tl", site: "P4", planned: 50, done: 50,
    name: { en: "Stairwell lighting", de: "Treppenhausbeleuchtung", sr: "Расвета степеништа" },
    report: { date: "2026-11-27", text: "Степениште А и Б готово, Ц почињемо сутра." },
    ai: { estimate: 67, conf: 94, reason: { en: "Two of three stairwells complete; the third has not started.", de: "Zwei von drei Treppenhäusern fertig; das dritte ist noch nicht begonnen.", sr: "Два од три степеништа готова; треће још није почело." } },
  },
];

export const DATA: ProgressData = {
  date: "2026-11-27",
  behindBy: 10,
  sites: SITES,
  sections: SECTIONS,
  queue: SECTIONS.map((s) => ({ id: s.id })),
};
