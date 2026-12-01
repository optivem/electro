// Reference data of this screen, served by the mock API as GET /api/defects. Invented.
// The customer's German defect list, translated and split per foreman, closed with a photo.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "list" | "split" | "photo" | "closure";

export interface Defect {
  id: string;
  /** Number of the site supervisor's defect list (Mängelliste). */
  list: string;
  site: SiteId;
  /** The site supervisor's original text. */
  de: string;
  /** The AI's Serbian translation, with its confidence and the reason for it. */
  sr: string;
  /** An English gloss of the original, for the English screens (the crew works from the Serbian translation). */
  en: string;
  conf: number;
  reason: Text;
  /** Who closes it: a foreman or the office. */
  owner: PersonId | "office";
  status: "open" | "closed";
  /** Where the defect sits on its site's floor plan, in percent of the plan's width and height. */
  pin: { x: number; y: number };
  /** The photo taken when the defect was found (caption only; the demo shows a grey tile). */
  before: Text;
  /** The closing photo: caption and image address (null shows the grey tile). */
  photo: { caption: Text; url: string | null } | null;
  /** The demo photo the foreman picks on the phone to close an open defect. */
  pick: Text;
  /** Lines of the German closure message: when closed, and while still open. */
  fixDe: string;
  openDe: string;
}

/** An invented floor plan, drawn as inline SVG on a 300 x 200 canvas. */
export interface FloorPlan {
  title: Text;
  rooms: { x: number; y: number; w: number; h: number; label: Text }[];
}

export interface ClosureDraft {
  /** One closure message per defect list; drafted as soon as one defect of the list is closed. */
  id: string;
  list: string;
  site: SiteId;
  conf: number;
  reason: Text;
}

export interface DefectsData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  defects: Defect[];
  closures: ClosureDraft[];
  /** One invented floor plan per site that has defects. */
  plans: Partial<Record<SiteId, FloorPlan>>;
  /** Hours of office work saved this week (the team's estimate). */
  savedHoursWeek: number;
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: DefectsData = {
  plan: ["list", "split", "photo", "closure"],
  defects: [
    {
      id: "M-7.1", list: "7", site: "P2", owner: "nenad", status: "closed",
      pin: { x: 22, y: 30 }, before: { en: "Labels missing, panel 3", de: "Beschriftung fehlt, Feld 3", sr: "Ознаке недостају, поље 3" },
      de: "Beschriftung der Abgänge im Feld 3 fehlt.", sr: "Недостају ознаке извода у пољу 3.", en: "Missing labels on the outgoing circuits in panel 3.", conf: 96,
      reason: { en: "“Abgänge” = изводи (outgoing circuits), from the company glossary.", de: "„Abgänge“ = изводи, aus dem Firmenglossar.", sr: "„Abgänge“ = изводи, из речника фирме." },
      photo: { caption: { en: "Labels, panel 3", de: "Beschriftung, Feld 3", sr: "Ознаке, поље 3" }, url: null },
      pick: { en: "Labels, panel 3", de: "Beschriftung, Feld 3", sr: "Ознаке, поље 3" },
      fixDe: "Beschriftung der Abgänge im Feld 3 ergänzt (Foto anbei).", openDe: "Beschriftung im Feld 3 folgt.",
    },
    {
      id: "M-7.2", list: "7", site: "P2", owner: "ivan", status: "closed",
      pin: { x: 62, y: 28 }, before: { en: "Damaged door seal", de: "Beschädigte Türdichtung", sr: "Оштећена заптивка" },
      de: "Türdichtung Feld 5 beschädigt.", sr: "Оштећена заптивка врата у пољу 5.", en: "Door seal in panel 5 damaged.", conf: 94,
      reason: { en: "Short sentence, known terms.", de: "Kurzer Satz, bekannte Begriffe.", sr: "Кратка реченица, познати појмови." },
      photo: { caption: { en: "New door seal", de: "Neue Türdichtung", sr: "Нова заптивка" }, url: null },
      pick: { en: "New door seal", de: "Neue Türdichtung", sr: "Нова заптивка" },
      fixDe: "Türdichtung Feld 5 erneuert (Foto anbei).", openDe: "Türdichtung Feld 5 wird erneuert.",
    },
    {
      id: "M-7.3", list: "7", site: "P2", owner: "office", status: "open",
      pin: { x: 80, y: 76 }, before: { en: "Handover folder without the test report", de: "Übergabeordner ohne Prüfprotokoll", sr: "Фасцикла за примопредају без записника" },
      de: "Prüfprotokoll nach DIN VDE 0100-600 nicht übergeben.", sr: "Није предат записник о испитивању (DIN VDE 0100-600).", en: "Test report to DIN VDE 0100-600 not handed over.", conf: 91,
      reason: { en: "Prüfprotokoll = записник о испитивању (test report); the standard's number stays unchanged.", de: "Prüfprotokoll = записник о испитивању; die Normangabe bleibt unverändert.", sr: "Prüfprotokoll = записник о испитивању; ознака норме остаје како јесте." },
      photo: null,
      pick: { en: "Test report, scan", de: "Prüfprotokoll, Scan", sr: "Скениран записник" },
      fixDe: "Prüfprotokoll nach DIN VDE 0100-600 übergeben (Kopie anbei).", openDe: "Prüfprotokoll folgt bis 12.12.2026.",
    },
    {
      id: "M-4.1", list: "4", site: "P1", owner: "marko", status: "open",
      pin: { x: 38, y: 62 }, before: { en: "Open cable tray, 4th floor", de: "Offene Kabeltrasse, 4. OG", sr: "Отворена кабловска траса, 4. спрат" },
      de: "Kabeltrasse 4. OG nicht vollständig abgedeckt.", sr: "Кабловска траса на 4. спрату није до краја покривена.", en: "Cable tray on the 4th floor not fully covered.", conf: 92,
      reason: { en: "“4. OG” = 4. спрат (4th floor, German floor numbering).", de: "„4. OG“ = 4. спрат (deutsche Stockwerkzählung).", sr: "„4. OG“ = 4. спрат (немачко бројање спратова)." },
      photo: null,
      pick: { en: "Tray covers, 4th floor", de: "Trassendeckel, 4. OG", sr: "Поклопци трасе, 4. спрат" },
      fixDe: "Kabeltrasse im 4. OG vollständig abgedeckt (Foto anbei).", openDe: "Abdeckung der Kabeltrasse im 4. OG folgt.",
    },
    {
      id: "M-4.2", list: "4", site: "P1", owner: "stefan", status: "open",
      pin: { x: 76, y: 34 }, before: { en: "Unmarked fire stop at UV 2.3", de: "Unmarkierte Brandschottung an UV 2.3", sr: "Необележен противпожарни продор, UV 2.3" },
      de: "Brandschottung der Kabeldurchführung UV 2.3 nicht gekennzeichnet.", sr: "Противпожарни продор кабла код разводног ормана UV 2.3 није обележен.", en: "Fire stop of the cable penetration at UV 2.3 not labelled.", conf: 74,
      reason: { en: "“Brandschottung” has several translations; check the original.", de: "„Brandschottung“ hat mehrere Übersetzungen; Original prüfen.", sr: "„Brandschottung“ има више превода; проверити оригинал." },
      photo: null,
      pick: { en: "Fire-stop label", de: "Schottkennzeichnung", sr: "Налепница на продору" },
      fixDe: "Kennzeichnung der Brandschottung an UV 2.3 angebracht (Foto anbei).", openDe: "Kennzeichnung der Brandschottung an UV 2.3 folgt.",
    },
  ],
  closures: [
    { id: "ML-7", list: "7", site: "P2", conf: 93, reason: { en: "Two items done with a photo; the third has the office's deadline.", de: "Zwei Punkte mit Foto erledigt; für den dritten gilt die Frist aus dem Büro.", sr: "Две ставке затворене са фотографијом; за трећу је рок из канцеларије." } },
    { id: "ML-4", list: "4", site: "P1", conf: 88, reason: { en: "Text from photos and the translation; items without a photo stay open.", de: "Text aus Fotos und Übersetzung; Punkte ohne Foto bleiben offen.", sr: "Текст из фотографија и превода; ставке без слике остају као отворене." } },
  ],
  plans: {
    P1: {
      title: { en: "Leipzig, 4th floor (invented plan)", de: "Leipzig, 4. OG (erfundener Plan)", sr: "Лајпциг, 4. спрат (измишљен план)" },
      rooms: [
        { x: 10, y: 10, w: 110, h: 80, label: { en: "Office A", de: "Büro A", sr: "Канцеларија А" } },
        { x: 120, y: 10, w: 90, h: 80, label: { en: "UV 2.3", de: "UV 2.3", sr: "UV 2.3" } },
        { x: 210, y: 10, w: 80, h: 80, label: { en: "Stairs", de: "Treppe", sr: "Степениште" } },
        { x: 10, y: 90, w: 280, h: 40, label: { en: "Corridor, cable tray", de: "Flur, Kabeltrasse", sr: "Ходник, трасе" } },
        { x: 10, y: 130, w: 150, h: 60, label: { en: "Office B", de: "Büro B", sr: "Канцеларија Б" } },
        { x: 160, y: 130, w: 130, h: 60, label: { en: "Meeting room", de: "Besprechung", sr: "Сала за састанке" } },
      ],
    },
    P2: {
      title: { en: "Kassel, wing B, ground floor (invented plan)", de: "Kassel, Bauteil B, EG (erfundener Plan)", sr: "Касел, крило Б, приземље (измишљен план)" },
      rooms: [
        { x: 10, y: 10, w: 140, h: 90, label: { en: "Panel room 1", de: "Schaltraum 1", sr: "Разводна соба 1" } },
        { x: 150, y: 10, w: 140, h: 90, label: { en: "Panel room 2", de: "Schaltraum 2", sr: "Разводна соба 2" } },
        { x: 10, y: 100, w: 280, h: 30, label: { en: "Corridor", de: "Flur", sr: "Ходник" } },
        { x: 10, y: 130, w: 170, h: 60, label: { en: "X-ray room B.214", de: "Röntgenraum B.214", sr: "Сала за снимање B.214" } },
        { x: 180, y: 130, w: 110, h: 60, label: { en: "Site office", de: "Baubüro", sr: "Канцеларија" } },
      ],
    },
  },
  savedHoursWeek: 3,
  queue: [{ id: "ML-7" }],
};
