// Reference data of the inbox screen, served by the mock API as GET /api/inbox. Invented.
// Incoming documents (delivery notes, invoices, plans, letters, photos from the site) with the AI's routing suggestion.
// No real files: every item has a placeholder thumbnail.
import type { Text } from "@/lib/contracts";
import type { SiteId } from "@/screens/home/data";

/** What an incoming item is; the words are under type.<key> in this screen's i18n. */
export type ItemType = "delivery" | "invoice" | "plan" | "letter" | "paper" | "defects" | "timesheet" | "other";
export const ITEM_TYPES: ItemType[] = ["delivery", "invoice", "plan", "letter", "paper", "defects", "timesheet", "other"];

/** How it came in: e-mail, scanned post, or a phone photo from the site. */
export type Channel = "email" | "post" | "photo";

export type HandlerId = "jelena" | "ana" | "milica" | "bojan";

/** A person in the back office who takes over routed items. */
export interface Handler { id: HandlerId; name: Text; role: Text }

/** Where an item goes: its type, the site (null = company-wide) and who handles it (null = nobody, archive only). */
export interface Routing { type: ItemType; site: SiteId | null; handler: HandlerId | null }

export interface InboxItem {
  id: string;
  channel: Channel;
  /** Sender as written on the document (German company names stay German). */
  from: Text;
  /** ISO date and time it arrived. */
  received: string;
  /** File name of the (placeholder) document. */
  file: string;
  /** A short name for the audit log. */
  short: Text;
  /** What the item is about, in the viewer's language. */
  subject: Text;
  /** German letters: the original text, shown in German in every language, and the AI's summary in Serbian. */
  letter?: { original: string; summarySr: string };
  suggestion: Routing;
  reason: Text;
  conf: number;
}

export interface InboxData {
  today: string;
  handlers: Handler[];
  items: InboxItem[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

const MUSTERFELD = { en: "Elektrogroßhandel Musterfeld GmbH", de: "Elektrogroßhandel Musterfeld GmbH", sr: "Elektrogroßhandel Musterfeld GmbH" };

const ITEMS: InboxItem[] = [
  {
    id: "IN-1",
    channel: "email",
    from: MUSTERFELD,
    received: "2026-11-27T07:12",
    file: "Lieferschein_48213.pdf",
    short: { en: "Delivery note 48213", de: "Lieferschein 48213", sr: "Отпремница 48213" },
    subject: { en: "Delivery note 48213: 12 drums of NYM-J 5×10, cable trays", de: "Lieferschein 48213: 12 Trommeln NYM-J 5×10, Kabelrinnen", sr: "Отпремница 48213: 12 калемова NYM-J 5×10, кабловски регали" },
    suggestion: { type: "delivery", site: "P3", handler: "bojan" },
    reason: { en: "The delivery address reads “Logistikzentrum Nürnberg”, which is site P3; delivery notes go to purchasing.", de: "Die Lieferadresse lautet „Logistikzentrum Nürnberg“, also Baustelle P3; Lieferscheine gehen an den Einkauf.", sr: "Адреса испоруке је „Logistikzentrum Nürnberg“, дакле градилиште P3; отпремнице иду набавци." },
    conf: 96,
  },
  {
    id: "IN-2",
    channel: "email",
    from: MUSTERFELD,
    received: "2026-11-27T07:15",
    file: "Rechnung_2026-1187.pdf",
    short: { en: "Invoice 2026-1187", de: "Rechnung 2026-1187", sr: "Рачун 2026-1187" },
    subject: { en: "Invoice 2026-1187 for €4,812.40, due on 11 Dec", de: "Rechnung 2026-1187 über 4.812,40 €, fällig am 11.12.", sr: "Рачун 2026-1187 на 4.812,40 €, доспева 11.12." },
    suggestion: { type: "invoice", site: "P1", handler: "jelena" },
    reason: { en: "Invoice number and amount are clearly readable; the order number belongs to site P1 (Leipzig).", de: "Rechnungsnummer und Betrag sind gut lesbar; die Bestellnummer gehört zur Baustelle P1 (Leipzig).", sr: "Број рачуна и износ се јасно читају; број наруџбине припада градилишту P1 (Лајпциг)." },
    conf: 93,
  },
  {
    id: "IN-3",
    channel: "email",
    from: { en: "Planungsbüro Mustermann & Partner", de: "Planungsbüro Mustermann & Partner", sr: "Planungsbüro Mustermann & Partner" },
    received: "2026-11-27T08:03",
    file: "EV-3OG_Index-C.pdf",
    short: { en: "Plan revision index C", de: "Planrevision Index C", sr: "Измена плана, индекс C" },
    subject: { en: "Plan revision index C: floor distribution boards, 3rd floor", de: "Planrevision Index C: Etagenverteiler, 3. OG", sr: "Измена плана, индекс C: спратни разводни ормани, 3. спрат" },
    suggestion: { type: "plan", site: "P1", handler: "ana" },
    reason: { en: "The plan header says “Bürohaus Leipzig” (P1). Medium confidence: two older indexes of the same plan are in the archive; check that C is the newest.", de: "Im Plankopf steht „Bürohaus Leipzig“ (P1). Mittlere Sicherheit: Zwei ältere Indizes desselben Plans liegen im Archiv; prüfen, ob C der neueste ist.", sr: "У заглављу плана пише „Bürohaus Leipzig“ (P1). Средња сигурност: у архиви су два старија индекса истог плана; проверити да је C најновији." },
    conf: 84,
  },
  {
    id: "IN-4",
    channel: "post",
    from: { en: "Bauleitung Krankenhausneubau Kassel", de: "Bauleitung Krankenhausneubau Kassel", sr: "Bauleitung Krankenhausneubau Kassel" },
    received: "2026-11-27T08:40",
    file: "Scan_Post_0412.pdf",
    short: { en: "Letter: handover of wing B moved", de: "Schreiben: Übergabe Bauteil B verschoben", sr: "Писмо: померена предаја крила Б" },
    subject: { en: "Letter from the site supervision: the handover of the board rooms in wing B is moved", de: "Schreiben der Bauleitung: Übergabe der Verteilerräume in Bauteil B verschoben", sr: "Писмо надзора: помера се предаја просторија за ормане у крилу Б" },
    letter: {
      original: "Sehr geehrte Damen und Herren, aufgrund verspäteter Trockenbauarbeiten verschiebt sich die Übergabe der Verteilerräume im Bauteil B auf den 14.12.2026. Wir bitten um Ihre Bestätigung bis zum 03.12.2026, dass Ihre Kolonne die Verteiler bis zum 18.12.2026 setzen kann. Mit freundlichen Grüßen, Ihre Bauleitung",
      summarySr: "Због каснења суве градње предаја просторија за разводне ормане у крилу Б помера се на 14.12.2026. Надзор тражи потврду до 03.12.2026. да наша екипа може да постави ормане до 18.12.2026.",
    },
    suggestion: { type: "letter", site: "P2", handler: "ana" },
    reason: { en: "Sender and the reference “Bauteil B” match site P2. The letter asks for a confirmation by 3 Dec, so it goes to the project lead.", de: "Absender und der Bezug „Bauteil B“ passen zur Baustelle P2. Das Schreiben verlangt eine Bestätigung bis 03.12., daher an die Projektleitung.", sr: "Пошиљалац и ознака „Bauteil B“ одговарају градилишту P2. Писмо тражи потврду до 03.12, зато иде руководиоцу пројекта." },
    conf: 91,
  },
  {
    id: "IN-5",
    channel: "photo",
    from: { en: "Miloš K. · photo from the site", de: "Miloš K. · Foto von der Baustelle", sr: "Милош К. · фотографија са градилишта" },
    received: "2026-11-27T09:05",
    file: "IMG_2041.jpg",
    short: { en: "Photo of an insurance certificate", de: "Foto einer Versicherungsbescheinigung", sr: "Фотографија потврде о осигурању" },
    subject: { en: "Photo of an insurance certificate (RS–DE)", de: "Foto einer Versicherungsbescheinigung (RS–DE)", sr: "Фотографија потврде о осигурању (RS–DE)" },
    suggestion: { type: "paper", site: "P3", handler: "milica" },
    reason: { en: "Looks like the RS–DE insurance certificate Miloš is missing (see Worker papers). The photo is taken at an angle and the validity date is hard to read.", de: "Sieht aus wie die Versicherungsbescheinigung RS–DE, die bei Miloš fehlt (siehe Arbeiterunterlagen). Das Foto ist schräg, das Gültigkeitsdatum schwer lesbar.", sr: "Личи на потврду о осигурању RS–DE која Милошу недостаје (види Папири радника). Фотографија је искошена, датум важења се тешко чита." },
    conf: 66,
  },
  {
    id: "IN-6",
    channel: "email",
    from: { en: "Bauleitung Bürohaus Leipzig", de: "Bauleitung Bürohaus Leipzig", sr: "Bauleitung Bürohaus Leipzig" },
    received: "2026-11-27T09:30",
    file: "Schreiben_Begehung_26-11.pdf",
    short: { en: "Letter after the site walk on 26 Nov", de: "Schreiben nach der Begehung am 26.11.", sr: "Писмо после обиласка 26.11." },
    subject: { en: "Letter after the site walk: two items to fix on the 3rd floor", de: "Schreiben nach der Begehung: zwei Punkte im 3. OG", sr: "Писмо после обиласка: две ставке на 3. спрату" },
    letter: {
      original: "Sehr geehrte Damen und Herren, bei der Begehung am 26.11.2026 wurden folgende Mängel festgestellt: 1. Die Abdeckungen der Etagenverteiler im 3. OG fehlen. 2. Die Kabelbeschriftung in Raum 3.14 ist unvollständig. Bitte beseitigen Sie die Mängel bis zum 04.12.2026. Mit freundlichen Grüßen, Ihre Bauleitung",
      summarySr: "На обиласку 26.11.2026. надзор је нашао два недостатка: недостају поклопци спратних разводних ормана на 3. спрату и обележавање каблова у просторији 3.14. није потпуно. Рок за отклањање је 04.12.2026.",
    },
    suggestion: { type: "letter", site: "P1", handler: "ana" },
    reason: { en: "Written as a letter, but it lists numbered defects with a deadline; it may belong in the defect list. Check before routing.", de: "Als Schreiben verfasst, enthält aber nummerierte Mängel mit Frist; gehört eventuell in die Mängelliste. Vor dem Zuordnen prüfen.", sr: "Написано као писмо, али набраја недостатке са роком; можда спада у листу недостатака. Проверити пре распоређивања." },
    conf: 62,
  },
  {
    id: "IN-7",
    channel: "photo",
    from: { en: "Dejan S. · photo from the site", de: "Dejan S. · Foto von der Baustelle", sr: "Дејан С. · фотографија са градилишта" },
    received: "2026-11-27T10:10",
    file: "IMG_2057.jpg",
    short: { en: "Weekly timesheet, crew P3", de: "Wochenstundenzettel, Kolonne P3", sr: "Недељни лист сати, екипа P3" },
    subject: { en: "Photo of the handwritten weekly timesheet of the P3 crew", de: "Foto des handschriftlichen Wochenstundenzettels der Kolonne P3", sr: "Фотографија руком писаног недељног листа сати екипе P3" },
    suggestion: { type: "timesheet", site: "P3", handler: "jelena" },
    reason: { en: "A handwritten table with names and hours; every name is in the P3 crew. Two figures are hard to read; they are checked in Hours.", de: "Handschriftliche Tabelle mit Namen und Stunden; alle Namen gehören zur Kolonne P3. Zwei Zahlen sind schwer lesbar; sie werden unter Stunden geprüft.", sr: "Руком писана табела са именима и сатима; сва имена су из екипе P3. Две бројке се тешко читају; проверавају се у Сатима." },
    conf: 90,
  },
  {
    id: "IN-8",
    channel: "email",
    from: MUSTERFELD,
    received: "2026-11-27T10:45",
    file: "Newsletter_Winter.pdf",
    short: { en: "Newsletter: winter opening hours", de: "Newsletter: Winteröffnungszeiten", sr: "Билтен: зимско радно време" },
    subject: { en: "Newsletter from the wholesaler: winter opening hours and offers", de: "Newsletter des Großhändlers: Winteröffnungszeiten und Angebote", sr: "Билтен велепродаје: зимско радно време и понуде" },
    suggestion: { type: "other", site: null, handler: null },
    reason: { en: "Advertising and opening hours; no order, no site and no deadline. Archive without a handler.", de: "Werbung und Öffnungszeiten; keine Bestellung, keine Baustelle, keine Frist. Ohne Bearbeiter archivieren.", sr: "Реклама и радно време; нема наруџбине, градилишта ни рока. Архивирати без обрађивача." },
    conf: 97,
  },
];

export const DATA: InboxData = {
  today: "2026-11-27",
  handlers: [
    { id: "jelena", name: { en: "Jelena M.", de: "Jelena M.", sr: "Јелена М." }, role: { en: "accounting and hours", de: "Buchhaltung und Stunden", sr: "рачуноводство и сати" } },
    { id: "ana", name: { en: "Ana T.", de: "Ana T.", sr: "Ана Т." }, role: { en: "project lead", de: "Projektleitung", sr: "руководилац пројеката" } },
    { id: "milica", name: { en: "Milica R.", de: "Milica R.", sr: "Милица Р." }, role: { en: "personnel and papers", de: "Personal und Unterlagen", sr: "кадрови и папири" } },
    { id: "bojan", name: { en: "Bojan L.", de: "Bojan L.", sr: "Бојан Л." }, role: { en: "purchasing", de: "Einkauf", sr: "набавка" } },
  ],
  items: ITEMS,
  queue: ITEMS.map((i) => ({ id: i.id })),
};
