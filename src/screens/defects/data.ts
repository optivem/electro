// Reference data of this screen, served by the mock API as GET /api/defects. Invented.
// The customer's German defect list, translated and split per foreman, closed with a photo.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";

export type PlanKey = "list" | "split" | "photo" | "closure";

export interface Defect {
  id: string;
  site: SiteId;
  /** The site supervisor's original text. */
  de: string;
  /** The AI's Serbian translation. */
  sr: string;
  /** Who closes it: a foreman or the office. */
  owner: PersonId | "office";
  status: "open" | "closed";
  /** The closing photo: caption and image address (null shows the grey tile). */
  photo: { caption: Text; url: string | null } | null;
}

export interface ClosureDraft {
  id: string;
  list: string;
  site: SiteId;
  conf: number;
  /** The AI's German closure message for the site supervisor; the office sends it. */
  textDe: string;
}

export interface DefectsData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  defects: Defect[];
  closures: ClosureDraft[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: DefectsData = {
  plan: ["list", "split", "photo", "closure"],
  defects: [
    { id: "M-7.1", site: "P2", de: "Beschriftung der Abgänge im Feld 3 fehlt.", sr: "Недостају ознаке извода у пољу 3.", owner: "nenad", status: "closed", photo: { caption: { sr: "Ознаке, поље 3", de: "Beschriftung, Feld 3" }, url: null } },
    { id: "M-7.2", site: "P2", de: "Türdichtung Feld 5 beschädigt.", sr: "Оштећена заптивка врата у пољу 5.", owner: "ivan", status: "closed", photo: { caption: { sr: "Нова заптивка", de: "Neue Türdichtung" }, url: null } },
    { id: "M-7.3", site: "P2", de: "Prüfprotokoll nach DIN VDE 0100-600 nicht übergeben.", sr: "Није предат записник о испитивању.", owner: "office", status: "open", photo: null },
    { id: "M-4.1", site: "P1", de: "Kabeltrasse 4. OG nicht vollständig abgedeckt.", sr: "Кабловска траса на 4. спрату није до краја покривена.", owner: "marko", status: "open", photo: null },
  ],
  closures: [
    {
      id: "ML-7",
      list: "7",
      site: "P2",
      conf: 93,
      textDe: "Mängelbeseitigung – Klinikum Kassel, Bauteil B, Mängelliste Nr. 7\n\nPunkt 1: Beschriftung der Abgänge im Feld 3 ergänzt (Foto anbei).\nPunkt 2: Türdichtung Feld 5 erneuert (Foto anbei).\nPunkt 3: Prüfprotokoll folgt bis 12.12.2026.",
    },
  ],
  queue: [{ id: "ML-7" }],
};
