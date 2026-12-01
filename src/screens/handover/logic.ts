// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
// A simplified demo protocol, not legal advice (the screen says so).
import type { Section } from "./data";

/** Who signs the Abnahmeprotokoll: the customer and the contractor's project lead. Never the AI. */
export type Role = "customer" | "lead";
export const ROLES: Role[] = ["customer", "lead"];

export const draftId = (section: string) => `draft-${section}`;
export const signId = (section: string, role: Role) => `sign-${section}-${role}`;

export const openDefects = (s: Section) => s.defects.filter((d) => d.status === "open");

/** Ready for handover: no open defect and a released test report. */
export const isReady = (s: Section) => openDefects(s).length === 0 && s.report.released;

/** A signature: strokes of x,y pairs on a 600 × 200 pad. */
export type Stroke = number[];
export const PAD = { w: 600, h: 200 } as const;
/** Fewer points than this is a tap, not a signature. */
export const MIN_POINTS = 8;
export const signatureOk = (strokes: Stroke[]) => strokes.reduce((n, s) => n + s.length / 2, 0) >= MIN_POINTS;
export const nameOk = (name: string) => name.trim().length >= 2;
/** An edited protocol must still say what it is. */
export const draftOk = (text: string) => text.trim().length >= 20;

/** SVG path of the strokes (a single point becomes a dot). */
export function strokePath(strokes: Stroke[]): string {
  return strokes
    .filter((s) => s.length >= 2)
    .map((s) => {
      const pts: string[] = [];
      for (let i = 0; i < s.length; i += 2) pts.push(`${s[i]} ${s[i + 1]}`);
      return pts.length === 1 ? `M${pts[0]} l0.1 0` : `M${pts.join(" L")}`;
    })
    .join(" ");
}

/** "2026-11-27" -> "27.11.2026". */
export const dateDe = (iso: string) => iso.split("-").reverse().join(".");
/** A moment in German: "27.11.2026, 14:05". */
export const timeDe = (d: Date) =>
  `${d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })}, ${d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`;

/** The AI's German draft of the Abnahmeprotokoll for a ready section (without the signature lines). */
export function draftDe(s: Section, o: { docName: string; company: string; date: string }): string {
  const r = s.report;
  const report = `${r.ref}, freigegeben${r.releasedOn ? ` am ${dateDe(r.releasedOn)}` : ""}.`;
  const lists = [...new Set(s.defects.map((d) => d.list))];
  const defects = s.defects.length === 0
    ? "keine Mängel gemeldet."
    : `${lists.length > 1 ? "Mängellisten" : "Mängelliste"} Nr. ${lists.join(", ")}: alle ${s.defects.length} Punkte erledigt.`;
  return [
    "Abnahmeprotokoll (Entwurf)",
    `Bauvorhaben: ${o.docName}`,
    `Leistung: ${s.scopeDe}`,
    `Auftraggeber: ${s.customerDe}`,
    `Auftragnehmer: ${o.company}`,
    `Datum der Abnahme: ${dateDe(o.date)}`,
    "",
    "Prüfung vor der Abnahme:",
    `- ${report}`,
    `- Mängel: ${defects}`,
    "",
    "Ergebnis: Die Leistung wird ohne Vorbehalt abgenommen. Die Abnahme ist erst mit beiden Unterschriften erklärt.",
    "Die Gewährleistungsfrist beginnt mit dem Datum der Abnahme.",
  ].join("\n");
}

export interface Signed { name: string; at: Date }

/** The protocol as it will be signed: the (edited) text plus one line per signature, filled in once a person signed. */
export function protocolDe(body: string, signed: Partial<Record<Role, Signed>>, names: Record<Role, string>): string {
  const label: Record<Role, string> = { customer: "Unterschrift Auftraggeber", lead: "Unterschrift Projektleitung Auftragnehmer" };
  const lines = ROLES.map((r) => {
    const s = signed[r];
    return s ? `${label[r]}: unterschrieben von ${s.name}, ${timeDe(s.at)}` : `${label[r]} (${names[r]}): ____________________`;
  });
  const done = ROLES.every((r) => signed[r]);
  return [body.trim(), "", ...lines, "", done ? "Status: Abnahme erklärt (beide Unterschriften liegen vor)" : "Status: noch nicht unterschrieben"].join("\n");
}
