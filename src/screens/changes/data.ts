// Reference data of this screen, served by the mock API as GET /api/changes. Invented.
// Change orders (Nachträge): extra work the site describes in Serbian, justified and priced in German by the AI,
// approved by the project lead, sent by the office, answered by the customer. Prices are invented demo figures.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type ChangeStatus = "draft" | "sent" | "accepted" | "rejected";

/** One line of the company's (invented) material price list. */
export interface UnitPrice {
  code: string;
  /** The German position text, as it goes into the change order. */
  de: string;
  name: Text;
  unit: Text;
  /** Net price per unit in €. */
  price: number;
}

/** Who works the hours of a calculation line. */
export type LabourRole = "fitter" | "helper" | "foreman";

/** One line of the company's (invented) hourly rates. */
export interface LabourRate {
  role: LabourRole;
  /** The German position text, as it goes into the change order. */
  de: string;
  name: Text;
  /** Net rate per hour in €. */
  rate: number;
}

/** Where the AI took a line of the calculation from. */
export type CalcSource = "report" | "photo" | "material";

/** A line the AI could not read from the sources and guessed: why, and how sure it is. */
export interface Guess { conf: number; reason: Text }

/** One line of the calculation draft: hours of a role (`labour`) or a quantity from the price list (`material`). */
export interface CalcLine {
  /** Unique within the order (l1, m1, ...). */
  id: string;
  kind: "labour" | "material";
  /** LabourRole for labour, price-list code for material. */
  ref: string;
  /** Hours (labour) or quantity in the price list's unit (material). */
  qty: number;
  from: CalcSource;
  guess?: Guess;
}

/** A surcharge in % on the labour or the material sum (Zuschlag). */
export interface Surcharge {
  id: string;
  base: "labour" | "material";
  pct: number;
  de: string;
  name: Text;
  guess?: Guess;
}

export interface ChangeOrder {
  id: string;
  site: SiteId;
  /** The foreman who reported the extra work from the site. */
  by: PersonId;
  /** Day the site reported it (ISO date). */
  date: string;
  /** Status in the seed; the decisions on this screen move draft orders on. */
  status: ChangeStatus;
  /** What the site wrote, in Serbian. */
  sr: string;
  /** Short title and a gloss of the site's text for the English and German screens. */
  title: Text;
  gloss: Text;
  /** Caption of the site's photo (the demo shows a grey tile). */
  photo: Text;
  /** The AI's German justification for the customer, with its confidence and reason. */
  justDe: string;
  justConf: number;
  justReason: Text;
  /** The AI's calculation draft (hours × rate, material, surcharges), with its overall confidence and reason. */
  calc: { lines: CalcLine[]; surcharges: Surcharge[] };
  estConf: number;
  estReason: Text;
}

export interface ChangesData {
  prices: UnitPrice[];
  rates: LabourRate[];
  changes: ChangeOrder[];
  /** Hours of office work saved this week (the team's estimate). */
  savedHoursWeek: number;
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const M: Text = { en: "m", de: "m", sr: "м" };
const PC: Text = { en: "pc", de: "Stk", sr: "ком" };

/** The company's usual material surcharge (handling, small parts, waste). */
const MAT: Surcharge = { id: "z1", base: "material", pct: 12, de: "Materialzuschlag", name: { en: "Material surcharge", de: "Materialzuschlag", sr: "Додатак на материјал" } };

const lab = (id: string, ref: string, qty: number, from: CalcSource, guess?: Guess): CalcLine => ({ id, kind: "labour", ref, qty, from, ...(guess ? { guess } : {}) });
const mat = (id: string, ref: string, qty: number, from: CalcSource, guess?: Guess): CalcLine => ({ id, kind: "material", ref, qty, from, ...(guess ? { guess } : {}) });

export const DATA: ChangesData = {
  prices: [
    { code: "K1", de: "Mantelleitung NYM-J 3×1,5 mm²", name: { en: "Cable NYM-J 3×1.5 mm²", de: "Mantelleitung NYM-J 3×1,5 mm²", sr: "Кабл NYM-J 3×1,5 mm²" }, unit: M, price: 1.45 },
    { code: "K2", de: "Mantelleitung NYM-J 5×2,5 mm²", name: { en: "Cable NYM-J 5×2.5 mm²", de: "Mantelleitung NYM-J 5×2,5 mm²", sr: "Кабл NYM-J 5×2,5 mm²" }, unit: M, price: 3.1 },
    { code: "K3", de: "Kabelrinne 200 mm inkl. Halterung", name: { en: "Cable tray 200 mm with brackets", de: "Kabelrinne 200 mm inkl. Halterung", sr: "Регал за каблове 200 mm са носачима" }, unit: M, price: 21.5 },
    { code: "S1", de: "Steckdose UP zweifach inkl. Dose", name: { en: "Double socket, flush, with box", de: "Steckdose UP zweifach inkl. Dose", sr: "Двострука утичница у зиду, са кутијом" }, unit: PC, price: 14.8 },
    { code: "S2", de: "Datendose Cat 6A zweifach", name: { en: "Data outlet Cat 6A, double", de: "Datendose Cat 6A zweifach", sr: "Мрежна утичница Cat 6A, двострука" }, unit: PC, price: 38 },
    { code: "L1", de: "Leitungsschutzschalter B16", name: { en: "Circuit breaker B16", de: "Leitungsschutzschalter B16", sr: "Аутоматски осигурач B16" }, unit: PC, price: 9.6 },
    { code: "N1", de: "Sicherheitsleuchte mit Rettungszeichen", name: { en: "Emergency light with exit sign", de: "Sicherheitsleuchte mit Rettungszeichen", sr: "Противпанична светиљка са ознаком излаза" }, unit: PC, price: 128 },
    { code: "D1", de: "Kernbohrung Ø 100 mm, Gerät und Bohrkrone", name: { en: "Core hole Ø 100 mm, machine and bit", de: "Kernbohrung Ø 100 mm, Gerät und Bohrkrone", sr: "Бушење бетона Ø 100 mm, машина и круна" }, unit: PC, price: 34 },
    { code: "B1", de: "Brandschottung Kabeldurchführung, Material", name: { en: "Fire stop for a cable penetration, material", de: "Brandschottung Kabeldurchführung, Material", sr: "Противпожарни продор за каблове, материјал" }, unit: PC, price: 46 },
  ],
  rates: [
    { role: "fitter", de: "Elektromonteur", name: { en: "Electrician", de: "Elektromonteur", sr: "Електромонтер" }, rate: 58 },
    { role: "helper", de: "Elektrohelfer", name: { en: "Electrician's helper", de: "Elektrohelfer", sr: "Помоћни електричар" }, rate: 44 },
    { role: "foreman", de: "Vorarbeiter", name: { en: "Foreman", de: "Vorarbeiter", sr: "Пословођа" }, rate: 62 },
  ],
  changes: [
    {
      id: "NT-11", site: "P1", by: "marko", date: "2026-11-25", status: "draft",
      sr: "Због новог распореда намештаја у сали за састанке на 3. спрату инвеститор тражи 6 додатних двоструких утичница на два нова струјна круга.",
      title: { en: "Extra sockets, meeting room, 3rd floor", de: "Zusätzliche Steckdosen, Besprechungsraum 3. OG", sr: "Додатне утичнице, сала за састанке, 3. спрат" },
      gloss: { en: "New furniture layout in the 3rd-floor meeting room: the client asks for 6 extra double sockets on two new circuits.", de: "Neue Möblierung im Besprechungsraum 3. OG: der Bauherr wünscht 6 zusätzliche Doppelsteckdosen an zwei neuen Stromkreisen.", sr: "Нови распоред намештаја на 3. спрату: 6 додатних утичница на два нова круга." },
      photo: { en: "Meeting room, wall marked", de: "Besprechungsraum, Wand angezeichnet", sr: "Сала, обележен зид" },
      justDe: "Nachtrag NT-11 – Bürohaus Leipzig\n\nAufgrund der geänderten Möblierungsplanung im Besprechungsraum 3. OG wurden auf Anordnung des Bauherrn sechs zusätzliche Doppelsteckdosen an zwei neuen Stromkreisen erforderlich. Die Leistung ist im Hauptauftrag nicht enthalten. Wir bitten um Beauftragung auf Grundlage der beigefügten Kostenaufstellung.",
      justConf: 92, justReason: { en: "The client's instruction is in the daily report of 25 Nov; the furniture plan is new.", de: "Die Anordnung des Bauherrn steht im Bautagebuch vom 25.11.; der Möblierungsplan ist neu.", sr: "Налог инвеститора је у дневном извештају од 25. 11.; план намештаја је нов." },
      calc: {
        lines: [
          lab("l1", "fitter", 14, "report"),
          lab("l2", "helper", 10, "report", { conf: 68, reason: { en: "The report names the helper but not his hours; the AI assumed the same share as on NT-07.", de: "Der Bericht nennt den Helfer, aber nicht seine Stunden; die KI hat denselben Anteil wie bei NT-07 angenommen.", sr: "Извештај помиње помоћника, али не и његове сате; AI је претпоставио исти удео као код NT-07." } }),
          mat("m1", "S1", 6, "material"),
          mat("m2", "K1", 85, "photo", { conf: 78, reason: { en: "Cable length measured on the floor plan and the photo, about ±10%.", de: "Leitungslänge aus Grundriss und Foto, etwa ±10 %.", sr: "Дужина кабла са основе и фотографије, око ±10%." } }),
          mat("m3", "L1", 2, "report"),
        ],
        surcharges: [MAT],
      },
      estConf: 88, estReason: { en: "Cable length measured on the floor plan, about ±10%.", de: "Leitungslänge aus dem Grundriss, etwa ±10 %.", sr: "Дужина кабла са основе, око ±10%." },
    },
    {
      id: "NT-12", site: "P2", by: "nenad", date: "2026-11-26", status: "draft",
      sr: "Вентилациони канал у ходнику крила Б пролази тачно где је била планирана траса каблова. Трасу смо померили испод плафона, треба 24 м регала, 4 бушења кроз бетон и 4 противпожарна продора.",
      title: { en: "Cable route moved, corridor wing B", de: "Kabeltrasse verlegt, Flur Bauteil B", sr: "Померена траса каблова, ходник крила Б" },
      gloss: { en: "The ventilation duct in the wing B corridor runs where the cable route was planned. The route was moved below the ceiling: 24 m of tray, 4 core holes and 4 fire stops.", de: "Der Lüftungskanal im Flur Bauteil B liegt in der geplanten Kabeltrasse. Trasse unter die Decke verlegt: 24 m Kabelrinne, 4 Kernbohrungen, 4 Brandschottungen.", sr: "Вентилациони канал у траси: 24 м регала, 4 бушења, 4 продора." },
      photo: { en: "Duct in the cable route", de: "Lüftungskanal in der Trasse", sr: "Канал у траси" },
      justDe: "Nachtrag NT-12 – Krankenhausneubau Kassel, Bauteil B\n\nIm Flur Bauteil B wurde der Lüftungskanal abweichend von der Ausführungsplanung in der vorgesehenen Kabeltrasse montiert. Die Trasse musste unter die Rohdecke verlegt werden. Dafür sind zusätzliche Kabelrinnen, Kernbohrungen und Brandschottungen erforderlich, die im Leistungsverzeichnis nicht enthalten sind. Fotos der Situation liegen bei.",
      justConf: 90, justReason: { en: "The photo shows the duct in the route; the execution plan shows the route free.", de: "Das Foto zeigt den Kanal in der Trasse; laut Ausführungsplan ist die Trasse frei.", sr: "Фотографија показује канал у траси; по извођачком пројекту траса је слободна." },
      calc: {
        lines: [
          lab("l1", "fitter", 22, "report"),
          lab("l2", "helper", 22, "report"),
          lab("l3", "foreman", 3, "report", { conf: 70, reason: { en: "The foreman's time for the new route is not in the report; 3 h is the AI's estimate.", de: "Die Zeit des Vorarbeiters für die neue Trasse steht nicht im Bericht; 3 Std. sind eine Schätzung der KI.", sr: "Време пословође за нову трасу није у извештају; 3 ч је процена AI." } }),
          mat("m1", "K3", 24, "material"),
          mat("m2", "D1", 4, "photo", { conf: 62, reason: { en: "The number of core holes is read from one photo; the foreman should confirm it.", de: "Die Zahl der Kernbohrungen stammt aus einem Foto; der Vorarbeiter sollte sie bestätigen.", sr: "Број бушења је процењен са једне фотографије; пословођа треба да потврди." } }),
          mat("m3", "B1", 4, "photo"),
        ],
        surcharges: [MAT, { id: "z2", base: "labour", pct: 15, de: "Erschwerniszuschlag Überkopfarbeit", name: { en: "Surcharge for overhead work", de: "Erschwerniszuschlag Überkopfarbeit", sr: "Додатак за рад изнад главе" }, guess: { conf: 64, reason: { en: "The contract allows 15% for difficult work; whether work under the slab counts is not certain.", de: "Der Vertrag erlaubt 15 % für Erschwernis; ob Arbeiten unter der Decke dazu zählen, ist nicht sicher.", sr: "Уговор дозвољава 15% за отежан рад; није сигурно да ли се рад испод плафона рачуна." } } }],
      },
      estConf: 76, estReason: { en: "The number of core holes is read from one photo; the foreman should confirm it.", de: "Die Zahl der Kernbohrungen stammt aus einem Foto; der Polier sollte sie bestätigen.", sr: "Број бушења је процењен са једне фотографије; пословођа треба да потврди." },
    },
    {
      id: "NT-13", site: "P3", by: "dejan", date: "2026-11-27", status: "draft",
      sr: "Противпожарни инспектор је на обиласку тражио 8 додатних противпаничних светиљки у зони високих регала. Нисмо сигурни да ли је то већ у понуди.",
      title: { en: "Extra emergency lights, high-rack area", de: "Zusätzliche Sicherheitsleuchten, Hochregallager", sr: "Додатне противпаничне светиљке, високи регали" },
      gloss: { en: "On a site walk the fire inspector asked for 8 extra emergency lights in the high-rack area. The crew is not sure whether this is already in the offer.", de: "Bei der Begehung forderte der Brandschutzprüfer 8 zusätzliche Sicherheitsleuchten im Hochregallager. Unklar, ob das schon im Angebot ist.", sr: "Инспектор тражи 8 додатних светиљки; није јасно да ли је у понуди." },
      photo: { en: "High-rack aisle", de: "Gang im Hochregallager", sr: "Пролаз између регала" },
      justDe: "Nachtrag NT-13 – Logistikzentrum Nürnberg\n\nBei der Begehung am 27.11. hat der Brandschutzprüfer acht zusätzliche Sicherheitsleuchten mit Rettungszeichen im Hochregallager gefordert. Nach unserer Prüfung sind diese Leuchten im Leistungsverzeichnis nicht enthalten. Wir bitten um Bestätigung und Beauftragung.",
      justConf: 66, justReason: { en: "The offer has a lump-sum position for emergency lighting; whether it covers these 8 lights is unclear.", de: "Das Angebot hat eine Pauschale für Sicherheitsbeleuchtung; ob sie diese 8 Leuchten abdeckt, ist unklar.", sr: "Понуда има паушалну ставку за противпанично осветљење; није јасно да ли покрива ових 8 светиљки." },
      calc: {
        lines: [
          lab("l1", "fitter", 16, "report", { conf: 74, reason: { en: "Two hours per light, taken from the last project; nothing is installed yet.", de: "Zwei Stunden je Leuchte aus dem letzten Projekt; noch nichts montiert.", sr: "Два сата по светиљци са претходног пројекта; још ништа није монтирано." } }),
          lab("l2", "helper", 8, "report"),
          mat("m1", "N1", 8, "report"),
          mat("m2", "K1", 140, "report", { conf: 72, reason: { en: "Cable length per light from the last project.", de: "Leitungslänge je Leuchte aus dem letzten Projekt.", sr: "Дужина кабла по светиљци са претходног пројекта." } }),
        ],
        surcharges: [MAT],
      },
      estConf: 84, estReason: { en: "Positions from the inspector's sketch; cable length per light from the last project.", de: "Positionen aus der Skizze des Prüfers; Leitungslänge je Leuchte aus dem letzten Projekt.", sr: "Положаји са скице инспектора; дужина кабла по светиљци са претходног пројекта." },
    },
    {
      id: "NT-09", site: "P4", by: "petar", date: "2026-11-18", status: "sent",
      sr: "Купци станова на 2. спрату траже по две додатне мрежне утичнице, укупно 10.",
      title: { en: "Extra data outlets, 2nd floor", de: "Zusätzliche Datendosen, 2. OG", sr: "Додатне мрежне утичнице, 2. спрат" },
      gloss: { en: "Flat buyers on the 2nd floor want two extra data outlets each, 10 in total.", de: "Die Käufer der Wohnungen im 2. OG wünschen je zwei zusätzliche Datendosen, insgesamt 10.", sr: "10 додатних мрежних утичница на 2. спрату." },
      photo: { en: "Flat 2.3, living room", de: "Wohnung 2.3, Wohnzimmer", sr: "Стан 2.3, дневна соба" },
      justDe: "Nachtrag NT-09 – Wohnanlage Dresden\n\nAuf Wunsch der Käufer werden im 2. OG insgesamt zehn zusätzliche Datendosen Cat 6A gesetzt. Die Leistung ist im Hauptauftrag nicht enthalten.",
      justConf: 94, justReason: { en: "The buyers' wishes are listed in the sales office's change list.", de: "Die Wünsche stehen in der Änderungsliste des Vertriebs.", sr: "Жеље купаца су у листи измена продаје." },
      calc: { lines: [lab("l1", "fitter", 12, "report"), lab("l2", "helper", 6, "report"), mat("m1", "S2", 10, "material"), mat("m2", "K2", 45, "material")], surcharges: [MAT] },
      estConf: 91, estReason: { en: "Same flat type as the 1st floor, where the lengths were measured.", de: "Gleicher Wohnungstyp wie im 1. OG, dort wurden die Längen gemessen.", sr: "Исти тип стана као на 1. спрату, где су дужине измерене." },
    },
    {
      id: "NT-07", site: "P1", by: "marko", date: "2026-11-10", status: "accepted",
      sr: "Кухиња на 2. спрату добија три нова потрошача, треба нов вод и три осигурача.",
      title: { en: "Kitchen circuits, 2nd floor", de: "Küchenstromkreise, 2. OG", sr: "Кружни водови кухиње, 2. спрат" },
      gloss: { en: "The 2nd-floor kitchen gets three new appliances: one new feed and three breakers.", de: "Die Teeküche im 2. OG bekommt drei neue Verbraucher: neue Zuleitung und drei Sicherungen.", sr: "Нов вод и три осигурача за кухињу." },
      photo: { en: "Kitchen, 2nd floor", de: "Teeküche 2. OG", sr: "Кухиња, 2. спрат" },
      justDe: "Nachtrag NT-07 – Bürohaus Leipzig\n\nFür die geänderte Ausstattung der Teeküche im 2. OG sind eine zusätzliche Zuleitung und drei Leitungsschutzschalter erforderlich.",
      justConf: 95, justReason: { en: "The kitchen plan was changed by the architect on 8 Nov.", de: "Der Küchenplan wurde am 08.11. vom Architekten geändert.", sr: "Архитекта је променио план кухиње 8. 11." },
      calc: { lines: [lab("l1", "fitter", 8, "report"), mat("m1", "K2", 60, "material"), mat("m2", "L1", 3, "material")], surcharges: [MAT] },
      estConf: 93, estReason: { en: "Length measured on site by the foreman.", de: "Länge vom Polier vor Ort gemessen.", sr: "Дужину је на лицу места измерио пословођа." },
    },
    {
      id: "NT-08", site: "P2", by: "nenad", date: "2026-11-12", status: "rejected",
      sr: "Четири утичнице у лабораторији Б1 су премештене на други зид.",
      title: { en: "Sockets moved, lab B1", de: "Steckdosen versetzt, Labor B1", sr: "Премештене утичнице, лабораторија Б1" },
      gloss: { en: "Four sockets in lab B1 were moved to another wall.", de: "Vier Steckdosen im Labor B1 wurden an eine andere Wand versetzt.", sr: "Четири утичнице премештене." },
      photo: { en: "Lab B1, new wall", de: "Labor B1, neue Wand", sr: "Лабораторија Б1, нови зид" },
      justDe: "Nachtrag NT-08 – Krankenhausneubau Kassel, Bauteil B\n\nIm Labor B1 wurden vier Steckdosen auf Anordnung der Bauleitung an die gegenüberliegende Wand versetzt.",
      justConf: 81, justReason: { en: "The instruction was given by phone; there is no written record.", de: "Die Anordnung kam telefonisch; es gibt keinen schriftlichen Nachweis.", sr: "Налог је дат телефоном; нема писаног трага." },
      calc: { lines: [lab("l1", "fitter", 6, "report"), lab("l2", "helper", 4, "report"), mat("m1", "S1", 4, "material"), mat("m2", "K1", 40, "photo")], surcharges: [MAT] },
      estConf: 89, estReason: { en: "Lengths from the new wall plan.", de: "Längen aus dem neuen Wandplan.", sr: "Дужине из новог плана зида." },
    },
  ],
  savedHoursWeek: 4,
  queue: [{ id: "NT-11" }, { id: "NT-12" }, { id: "NT-13" }],
};
