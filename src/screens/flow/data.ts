// Reference data of this screen, served by the mock API as GET /api/flow. Invented.
// One working day on site P2 Kassel (27 Nov 2026), followed from the site to the office and the planning:
// per step what comes in, what the AI drafts and who confirms. Names and numbers are the ones the modules' seeds show.
import type { Text } from "@/lib/contracts";
import type { RoleId } from "@/lib/roles";
import type { Area } from "@/registry/modules";

export interface FlowStep {
  /** The module that does this step (its screen is /<slug>, its title common:modules.<slug>). */
  slug: string;
  input: Text;
  /** What the AI (or, where marked, a fixed rule) drafts. */
  ai: Text;
  /** Roles that confirm, in the order they act (labels from src/lib/roles.ts, as on /roles). */
  confirms: RoleId[];
  /** Set when the module's own seed shows another site than P2. */
  demoNote?: Text;
}

export interface FlowLane { area: Area; steps: FlowStep[] }

export interface FlowData {
  site: "P2";
  date: string;
  place: Text;
  foreman: Text;
  lanes: FlowLane[];
}

export const DATA: FlowData = {
  site: "P2",
  date: "2026-11-27",
  place: { en: "Kassel, new hospital building, wing B", de: "Kassel, Krankenhausneubau, Bauteil B", sr: "Касел, нова болница, крило Б" },
  foreman: { en: "Nenad Đ.", de: "Nenad Đ.", sr: "Ненад Ђ." },
  lanes: [
    {
      area: "field",
      steps: [
        {
          slug: "report",
          input: { en: "34 s voice note in Serbian from Nenad Đ. and 3 photos (panel 3, cables 2nd floor, scaffolding).", de: "34 s Sprachnachricht auf Serbisch von Nenad Đ. und 3 Fotos (Feld 3, Kabel 2. OG, Gerüst).", sr: "Гласовна порука од 34 s на српском од Ненада Ђ. и 3 фотографије (поље 3, каблови 2. спрат, скела)." },
          ai: { en: "German Bautagebuch: 4 electricians, 07:00–16:30, panels 3 and 4 wired, 180 m NYM-J 5×2.5 mm²; obstruction: scaffolding on the 3rd floor.", de: "Bautagebuch: 4 Elektriker, 07:00–16:30, Felder 3 und 4 verdrahtet, 180 m NYM-J 5×2,5 mm²; Behinderung: Gerüst im 3. OG.", sr: "Bautagebuch на немачком: 4 електричара, 07:00–16:30, поља 3 и 4 ожичена, 180 m NYM-J 5×2,5 mm²; ометање: скела на 3. спрату." },
          confirms: ["foreman"],
        },
        {
          slug: "material",
          input: { en: "From the report, word for word: “Фале нам уводнице М25, нестало.”", de: "Aus dem Bericht, wörtlich: „Фале нам уводнице М25, нестало.“", sr: "Из извештаја, од речи до речи: „Фале нам уводнице М25, нестало.“" },
          ai: { en: "Order line S-1: 20 M25 cable glands (one pack, 82%), delivery by 1 Dec.", de: "Bestellzeile S-1: 20 Kabelverschraubungen M25 (eine Packung, 82 %), Lieferung bis 01.12.", sr: "Ставка S-1: 20 уводница М25 (једно паковање, 82 %), испорука до 01.12." },
          confirms: ["foreman", "office"],
        },
        {
          slug: "defects",
          input: { en: "The customer's defect list 7 (Mängelliste) and the crew's photos.", de: "Mängelliste 7 des Auftraggebers und die Fotos der Kolonne.", sr: "Листа недостатака 7 (Mängelliste) купца и фотографије екипе." },
          ai: { en: "Each item in Serbian with owner and deadline: M-7.1 and M-7.2 closed with a photo, M-7.3 open (test report not handed over).", de: "Jeder Punkt auf Serbisch mit Verantwortlichem und Frist: M-7.1 und M-7.2 mit Foto erledigt, M-7.3 offen (Prüfprotokoll fehlt).", sr: "Свака ставка на српском, са одговорним и роком: M-7.1 и M-7.2 затворене са фотографијом, M-7.3 отворена (записник није предат)." },
          confirms: ["fitter", "foreman"],
        },
        {
          slug: "tests",
          input: { en: "Readings per circuit from meter no. 3 (calibrated 03/2026).", de: "Messwerte je Stromkreis von Messgerät Nr. 3 (kalibriert 03/2026).", sr: "Мерења по струјном колу са мерног уређаја бр. 3 (калибрисан 03/2026)." },
          ai: { en: "Limit check per circuit and a German Prüfprotokoll draft; for P2 it closes M-7.3.", de: "Grenzwertprüfung je Stromkreis und Entwurf des Prüfprotokolls; für P2 schließt es M-7.3.", sr: "Провера граница по колу и нацрт записника (Prüfprotokoll) на немачком; за P2 затвара M-7.3." },
          confirms: ["fitter", "foreman"],
          demoNote: { en: "The module shows board UV-12 on P4 Dresden.", de: "Das Modul zeigt den Verteiler UV-12 auf P4 Dresden.", sr: "Модул приказује таблу UV-12 на P4 Дрезден." },
        },
        {
          slug: "handover",
          input: { en: "Defect list 7, the released test report and the contract scope.", de: "Mängelliste 7, das freigegebene Prüfprotokoll und der Leistungsumfang.", sr: "Листа недостатака 7, ослобођен записник и обим уговора." },
          ai: { en: "Ready or not, with the reason; the German handover record (Abnahme) once every check is met.", de: "Bereit oder nicht, mit Begründung; das Abnahmeprotokoll, sobald alle Prüfungen erfüllt sind.", sr: "Спремно или не, са разлогом; записник о примопредаји (Abnahme) на немачком кад су сви услови испуњени." },
          confirms: ["projectLead"],
          demoNote: { en: "The module shows sections on P3, P1 and P4.", de: "Das Modul zeigt Abschnitte auf P3, P1 und P4.", sr: "Модул приказује делове на P3, P1 и P4." },
        },
      ],
    },
    {
      area: "office",
      steps: [
        {
          slug: "hours",
          input: { en: "Clock-ins of Nenad Đ. and Ivan R. (9 h a day) and the site supervisor's order for room B.214.", de: "Stempelzeiten von Nenad Đ. und Ivan R. (9 h am Tag) und die Anordnung der Bauleitung für Raum B.214.", sr: "Пријаве Ненада Ђ. и Ивана Р. (9 h дневно) и налог надзора за просторију B.214." },
          ai: { en: "Regiebericht no. 31: 2 electricians × 7 h = 14 h, 25 m NYM-J 5×4 mm²; unsigned for 4 days.", de: "Regiebericht Nr. 31: 2 Elektriker × 7 h = 14 h, 25 m NYM-J 5×4 mm²; seit 4 Tagen ohne Unterschrift.", sr: "Regiebericht бр. 31: 2 електричара × 7 h = 14 h, 25 m NYM-J 5×4 mm²; 4 дана без потписа." },
          confirms: ["office", "foreman"],
        },
        {
          slug: "changes",
          input: { en: "Nenad's message and photo: the ventilation duct sits in the cable route, corridor wing B.", de: "Nachricht und Foto von Nenad: Lüftungskanal in der Kabeltrasse, Flur Bauteil B.", sr: "Ненадова порука и фотографија: вентилациони канал у траси каблова, ходник крила Б." },
          ai: { en: "Nachtrag NT-12: 24 m cable tray, 4 core holes, 4 fire stops and the German justification (90%).", de: "Nachtrag NT-12: 24 m Kabelrinne, 4 Kernbohrungen, 4 Brandschottungen und die Begründung (90 %).", sr: "Nachtrag NT-12: 24 m регала, 4 бушења, 4 противпожарна продора и образложење на немачком (90 %)." },
          confirms: ["techAdmin", "projectLead"],
        },
        {
          slug: "progress",
          input: { en: "The daily reports of 26 and 27 Nov from wing B.", de: "Die Bautagebücher vom 26. und 27.11. aus Bauteil B.", sr: "Дневни извештаји од 26. и 27.11. из крила Б." },
          ai: { en: "Done vs plan: boards 34% (plan 50%), cabling 58% (65%), emergency lighting 30% (30%).", de: "Ist gegen Plan: Verteiler 34 % (Plan 50 %), Verkabelung 58 % (65 %), Sicherheitsbeleuchtung 30 % (30 %).", sr: "Урађено према плану: ормани 34 % (план 50 %), каблирање 58 % (65 %), противпанична расвета 30 % (30 %)." },
          confirms: ["foreman", "techAdmin"],
        },
      ],
    },
    {
      area: "planning",
      steps: [
        {
          slug: "automation-map",
          input: { en: "Hours per month per process and the team's impact and effort scores.", de: "Stunden pro Monat je Prozess und die Wirkungs- und Aufwandsschätzung des Teams.", sr: "Сати месечно по процесу и тимска процена утицаја и труда." },
          ai: { en: "A rule ranks them (impact − effort): daily reports first, 45 h a month.", de: "Eine Regel ordnet sie (Wirkung − Aufwand): Bautagebücher zuerst, 45 h im Monat.", sr: "Правило их рангира (утицај − труд): прво дневни извештаји, 45 h месечно." },
          confirms: ["projectLead"],
        },
        {
          slug: "crew",
          input: { en: "Postings on P2 and the worker papers: Nenad Đ.'s visa expires on 12 Dec.", de: "Einsätze auf P2 und die Arbeiterunterlagen: Nenad Đ.s Visum läuft am 12.12. ab.", sr: "Распоред на P2 и папири радника: Ненадова виза истиче 12.12." },
          ai: { en: "Warning and a proposal (78%): end Nenad's posting on 11 Dec; Dejan S. leads P2 from 14 to 18 Dec.", de: "Warnung und Vorschlag (78 %): Nenads Einsatz am 11.12. beenden; Dejan S. leitet P2 vom 14. bis 18.12.", sr: "Упозорење и предлог (78 %): Ненадов распоред завршити 11.12; Дејан С. води P2 од 14. до 18.12." },
          confirms: ["office", "projectLead"],
        },
      ],
    },
  ],
};
