// Reference data of this screen, served by the mock API as GET /api/material. Invented.
// Shortages said in the daily reports, turned by the AI into order lines; the foreman confirms, the office orders.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type Unit = "pcs" | "m";

export interface Shortage {
  id: string;
  site: SiteId;
  /** Who said it in the daily report. The site's foreman confirms the order line. */
  by: PersonId;
  /** Day of the daily report (ISO date). */
  date: string;
  /** The line from the daily report, as spoken (always Serbian: it is a quote). */
  quote: string;
  /** The AI's order line. */
  article: Text;
  qty: number;
  unit: Unit;
  conf: number;
  reason: Text;
  /** The supplier's usual delivery date for this article, offered to the office (it may pick another). */
  eta: string;
}

/** An order the office placed before today, still on its way. */
export interface OpenOrder {
  id: string;
  site: SiteId;
  article: Text;
  qty: number;
  unit: Unit;
  /** Expected delivery (ISO date). */
  eta: string;
}

export interface MaterialData {
  /** Today in the demo (ISO date); "this week" is today and the six days after it. */
  today: string;
  shortages: Shortage[];
  orders: OpenOrder[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const SHORTAGES: Shortage[] = [
  {
    id: "S-1", site: "P2", by: "nenad", date: "2026-11-27",
    quote: "Фале нам уводнице М25, нестало.",
    article: { en: "Cable glands M25", de: "Kabelverschraubungen M25", sr: "Уводнице М25" }, qty: 20, unit: "pcs", conf: 82,
    reason: { en: "No quantity in the report; 20 is one pack, the usual order for one distribution board.", de: "Keine Menge im Bericht; 20 ist eine Packung, die übliche Bestellung für einen Verteiler.", sr: "У извештају нема количине; 20 је једно паковање, уобичајена поруџбина за један разводни орман." },
    eta: "2026-12-01",
  },
  {
    id: "S-2", site: "P1", by: "marko", date: "2026-11-27",
    quote: "Остало нам је можда двадесет метара NYM пет пута два и по, треба још бар сто.",
    article: { en: "Cable NYM-J 5×2.5 mm²", de: "Kabel NYM-J 5×2,5 mm²", sr: "Кабл NYM-J 5×2,5 mm²" }, qty: 100, unit: "m", conf: 94,
    reason: { en: "Quantity said in the report (“at least a hundred”); the cable type is written out in full.", de: "Menge im Bericht genannt („mindestens hundert“); Kabeltyp vollständig angegeben.", sr: "Количина је речена у извештају („бар сто“); тип кабла је наведен цео." },
    eta: "2026-12-02",
  },
  {
    id: "S-3", site: "P1", by: "stefan", date: "2026-11-27",
    quote: "Немамо више оних спојница на притисак за три жице, ни једне.",
    article: { en: "Push-in connectors, 3 wires", de: "Steckklemmen, 3-polig", sr: "Спојнице на притисак, за три жице" }, qty: 100, unit: "pcs", conf: 76,
    reason: { en: "“Three wires” can mean the 3-way or the 3-pole connector; 100 is one box.", de: "„Drei Adern“ kann die 3-fach- oder die 3-polige Klemme bedeuten; 100 ist eine Schachtel.", sr: "„За три жице“ може бити спојница са три улаза или трополна; 100 је једна кутија." },
    eta: "2026-12-01",
  },
  {
    id: "S-4", site: "P3", by: "dejan", date: "2026-11-26",
    quote: "Треба нам још кабловских папучица за шеснаестицу, двадесетак комада.",
    article: { en: "Cable lugs 16 mm²", de: "Kabelschuhe 16 mm²", sr: "Кабловске папучице 16 mm²" }, qty: 20, unit: "pcs", conf: 91,
    reason: { en: "“Шеснаестица” is 16 mm² on this site (NYY-J 5×16); quantity said in the report.", de: "„Шеснаестица“ ist auf dieser Baustelle 16 mm² (NYY-J 5×16); Menge im Bericht genannt.", sr: "„Шеснаестица“ је на овом градилишту 16 mm² (NYY-J 5×16); количина је речена у извештају." },
    eta: "2026-11-30",
  },
  {
    id: "S-5", site: "P4", by: "petar", date: "2026-11-27",
    quote: "Батерије за мерач на измаку, нек неко узме.",
    article: { en: "Batteries for the installation tester (AA)", de: "Batterien für das Installationsprüfgerät (AA)", sr: "Батерије за уређај за мерење инсталација (AA)" }, qty: 8, unit: "pcs", conf: 63,
    reason: { en: "Not clear which tester, or whether it takes AA cells or its own battery pack; ask the foreman.", de: "Unklar, welches Prüfgerät und ob AA-Zellen oder ein eigener Akku; beim Vorarbeiter nachfragen.", sr: "Није јасно који мерач, ни да ли иду AA батерије или његова батерија; питати пословођу." },
    eta: "2026-11-30",
  },
  {
    id: "S-6", site: "P2", by: "ivan", date: "2026-11-26",
    quote: "Нестало типлова осмица, позајмили смо од молера.",
    article: { en: "Wall plugs 8 mm", de: "Dübel 8 mm", sr: "Типлови 8 mm" }, qty: 200, unit: "pcs", conf: 86,
    reason: { en: "“Осмица” is the 8 mm plug; no quantity in the report, 200 is one box.", de: "„Осмица“ ist der 8-mm-Dübel; keine Menge im Bericht, 200 ist eine Schachtel.", sr: "„Осмица“ је типл од 8 mm; у извештају нема количине, 200 је једна кутија." },
    eta: "2026-12-01",
  },
];

export const DATA: MaterialData = {
  today: "2026-11-27",
  shortages: SHORTAGES,
  orders: [
    { id: "O-31", site: "P1", article: { en: "Circuit breakers B16", de: "Leitungsschutzschalter B16", sr: "Аутоматски осигурачи B16" }, qty: 36, unit: "pcs", eta: "2026-12-02" },
    { id: "O-32", site: "P2", article: { en: "Cable tray covers 300 mm", de: "Kabelrinnendeckel 300 mm", sr: "Поклопци кабловског регала 300 mm" }, qty: 24, unit: "pcs", eta: "2026-11-30" },
    { id: "O-33", site: "P3", article: { en: "Cable NYY-J 5×16 mm²", de: "Kabel NYY-J 5×16 mm²", sr: "Кабл NYY-J 5×16 mm²" }, qty: 150, unit: "m", eta: "2026-12-08" },
    { id: "O-34", site: "P4", article: { en: "RCD 40 A / 30 mA", de: "FI-Schalter 40 A / 30 mA", sr: "Заштитна струјна склопка 40 A / 30 mA" }, qty: 12, unit: "pcs", eta: "2026-11-28" },
  ],
  queue: SHORTAGES.map((s) => ({ id: s.id })),
};
