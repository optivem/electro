// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
// Simplified limits for the demo, not engineering advice (the screen says so).
import type { Text } from "@/lib/contracts";
import type { Reading, Suspicion } from "./data";

export type Field = "insulationMOhm" | "loopOhm" | "rcdMs";
export const FIELDS: Field[] = ["insulationMOhm", "loopOhm", "rcdMs"];

/** Simplified limits: insulation ≥ 1 MΩ, Zs ≤ 230 V / (5 × In), RCD ≤ 300 ms. */
export const LIMITS = { insulationMinMOhm: 1, voltage: 230, factor: 5, rcdMaxMs: 300 } as const;

/** Insulation resistance: at least 1 MΩ. */
export const insulationOk = (megaOhm: number) => megaOhm >= LIMITS.insulationMinMOhm;
/** Highest allowed loop impedance for a protective device of `ratedAmp`: 230 V / (5 × In). */
export const loopMax = (ratedAmp: number) => LIMITS.voltage / (LIMITS.factor * ratedAmp);
/** Loop impedance: Zs ≤ 230 V / (5 × In). */
export const loopOk = (zsOhm: number, ratedAmp: number) => zsOhm <= loopMax(ratedAmp);
/** RCD trip time: above 0 ms (0 is an impossible reading) and at most 300 ms. */
export const rcdOk = (ms: number) => ms > 0 && ms <= LIMITS.rcdMaxMs;

/** Does this value pass its limit? */
export function passes(field: Field, value: number, ratedA: number): boolean {
  if (field === "insulationMOhm") return insulationOk(value);
  if (field === "loopOhm") return loopOk(value, ratedA);
  return rcdOk(value);
}

/** An AI suspicion: given by the data (with its reason) or found here (the same value on every circuit). */
export interface AiFlag { circuit: string; field: Field; conf: number; reason?: Text; copied?: number }

/** The same value on every circuit (not counting ">999" over-range readings) looks copied, not measured. */
export function copiedFlags(readings: Reading[]): AiFlag[] {
  if (readings.length < 3) return [];
  const out: AiFlag[] = [];
  for (const field of FIELDS) {
    const vals = readings.filter((r) => !(field === "insulationMOhm" && r.overRange)).map((r) => r[field]);
    if (vals.length === readings.length && vals.every((v) => v === vals[0])) {
      readings.forEach((r) => out.push({ circuit: r.circuit, field, conf: 85, copied: vals[0] }));
    }
  }
  return out;
}

/** A circuit that needs a person: values over the limit (failures) and values the AI does not trust. */
export interface Finding { id: string; reading: Reading; fails: Field[]; ai: AiFlag[]; fields: Field[] }

export const findingId = (circuit: string) => `C${circuit}`;

/** Every circuit with a failure or an AI suspicion. A value the AI suspects is shown as the suspicion, not as a second failure. */
export function findings(readings: Reading[], suspicions: Suspicion[]): Finding[] {
  const flags: AiFlag[] = [...suspicions, ...copiedFlags(readings)];
  return readings.flatMap((r) => {
    const ai = flags.filter((f) => f.circuit === r.circuit);
    const fails = FIELDS.filter((f) => !passes(f, r[f], r.ratedA) && !ai.some((a) => a.field === f));
    const fields = FIELDS.filter((f) => fails.includes(f) || ai.some((a) => a.field === f));
    return fields.length ? [{ id: findingId(r.circuit), reading: r, fails, ai, fields }] : [];
  });
}

/** How a person resolved a finding: measured again, corrected a wrong entry, or accepted the value with a reason. */
export type How = "remeasure" | "correct" | "accept";
export interface Resolution { circuit: string; how: How; values?: Partial<Record<Field, number>>; old?: Partial<Record<Field, number>>; note?: string; by?: string }

/** "2,1" or "2.1" -> 2.1; anything else -> null. */
export function parseValue(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** A re-measured or corrected value: a number, within the limit and not 0. Returns what is wrong, or null. */
export function checkNew(field: Field, raw: string, ratedA: number): "empty" | "number" | "limit" | null {
  if (!raw.trim()) return "empty";
  const v = parseValue(raw);
  if (v === null) return "number";
  return passes(field, v, ratedA) ? null : "limit";
}

/** An accepted deviation needs a reason someone can read later. */
export const reasonOk = (note: string) => note.trim().length >= 5;

/** The reading with the re-measured or corrected values applied. */
export const effective = (r: Reading, res?: Resolution): Reading => (res?.values ? { ...r, ...res.values, overRange: res.values.insulationMOhm !== undefined ? false : r.overRange } : r);

/** ["1","2","3","4","8"] -> "1–4, 8". */
export function circuitRanges(ids: string[]): string {
  const n = ids.map(Number).sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < n.length; i++) {
    let j = i;
    while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
    parts.push(j - i >= 2 ? `${n[i]}–${n[j]}` : j > i ? `${n[i]}, ${n[j]}` : `${n[i]}`);
    i = j;
  }
  return parts.join(", ");
}

/** A value as the meter shows it, in the viewer's locale: ">999" for over-range insulation. */
export function formatValue(field: Field, r: Reading, locale: string): string {
  if (field === "insulationMOhm" && r.overRange) return ">999";
  return r[field].toLocaleString(locale, { maximumFractionDigits: 2 });
}

export const formatNumber = (n: number, locale: string) => n.toLocaleString(locale, { maximumFractionDigits: 2 });

const DE_FIELD: Record<Field, string> = { insulationMOhm: "Isolationswiderstand", loopOhm: "Schleifenimpedanz Zs", rcdMs: "RCD-Auslösezeit" };
export const UNIT: Record<Field, string> = { insulationMOhm: "MΩ", loopOhm: "Ω", rcdMs: "ms" };

/** Released for signature only when every finding is resolved. */
export const released = (all: Finding[], res: Record<string, Resolution | undefined>) => all.every((f) => res[f.id]);

/** The German test report draft, built from the readings and the decisions. It never says it is signed: a person signs it. */
export function reportDe(head: string[], readings: Reading[], all: Finding[], res: Record<string, Resolution | undefined>): string {
  const de = (field: Field, r: Reading) => `${DE_FIELD[field]} ${formatValue(field, r, "de-DE")} ${UNIT[field]}`;
  const flagged = new Set(all.map((f) => f.reading.circuit));
  const ok = readings.filter((r) => !flagged.has(r.circuit)).map((r) => r.circuit);
  const lines = [...head];
  const many = (ids: string[]) => (ids.length > 1 ? "Stromkreise" : "Stromkreis");
  if (ok.length) lines.push(`${many(ok)} ${circuitRanges(ok)}: Isolationswiderstand, Schleifenimpedanz und RCD-Auslösezeit in Ordnung.`);
  const open: string[] = [];
  for (const f of all) {
    const r = res[f.id];
    const c = f.reading.circuit;
    if (!r) { open.push(c); continue; }
    const now = effective(f.reading, r);
    const vals = f.fields.map((x) => de(x, now)).join(", ");
    if (r.how === "remeasure") lines.push(`Stromkreis ${c}: nachgemessen, ${vals}, in Ordnung.`);
    else if (r.how === "correct") lines.push(`Stromkreis ${c}: Eintrag korrigiert, ${vals}, in Ordnung.`);
    else lines.push(`Stromkreis ${c}: Abweichung angenommen (${vals}). Begründung: ${r.note ?? ""}`);
  }
  if (open.length) lines.push(`${many(open)} ${circuitRanges(open)}: offen, Nachmessung erforderlich.`);
  if (released(all, res)) {
    lines.push("Status: bereit zur Unterschrift durch eine Elektrofachkraft", "Unterschrift Elektrofachkraft: ____________________   Datum: __________");
  } else {
    lines.push("Status: nicht freigegeben");
  }
  return lines.join("\n");
}
