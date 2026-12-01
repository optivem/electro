// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { PersonId, SiteId } from "@/screens/home/data";
import type { SafetyTopic, TopicKey } from "./data";

/** Decision ids: the briefing of a site and the confirmation of one worker on it. */
export const draftId = (site: SiteId) => `${site}:draft`;
export const okId = (site: SiteId, worker: PersonId) => `${site}:ok:${worker}`;

/** The picked topics in the order of the list (the order of the briefing). */
export const pickedTopics = (all: SafetyTopic[], picks: TopicKey[]) => all.filter((t) => picks.includes(t.key));

/** The draft is only as sure as its weakest topic. */
export const draftConfidence = (topics: { conf: number }[]) => (topics.length ? Math.min(...topics.map((t) => t.conf)) : 0);

/** "2026-11-23", "2026-11-29" -> "23.11.–29.11.2026". */
export const weekLabel = (from: string, to: string) => {
  const [, fm, fd] = from.split("-");
  const [ty, tm, td] = to.split("-");
  return `${fd}.${fm}.–${td}.${tm}.${ty}`;
};

/** The briefing the AI drafts for the crew: always Serbian, the German site rules summarised at the end. */
export function draftText(o: { site: string; week: string; rules: string; topics: SafetyTopic[] }): string {
  return [
    `Безбедносни брифинг · ${o.site} · недеља ${o.week}`,
    "",
    ...o.topics.flatMap((t, i) => [`${i + 1}. ${t.label.sr}`, t.brief, ""]),
    `Правила градилишта, сажетак (${o.rules}):`,
    ...o.topics.map((t) => `– ${t.rule.ref}: ${t.rule.sr}`),
    "",
    "Сваки радник потврђује на телефону пословође да је брифинг чуо и разумео.",
  ].join("\n");
}

export type BriefingStatus = "none" | "draft" | "accepted" | "rejected";

/** No topics yet, an AI draft waiting for the foreman, or his decision. */
export const briefingStatus = (picks: number, decision?: "confirmed" | "rejected"): BriefingStatus =>
  decision === "confirmed" ? "accepted" : decision === "rejected" ? "rejected" : picks ? "draft" : "none";

/** Confirmed and missing workers of a crew. */
export function crewCount(workers: PersonId[], confirmed: (w: PersonId) => boolean) {
  const ok = workers.filter(confirmed);
  return { confirmed: ok.length, missing: workers.filter((w) => !confirmed(w)) };
}

/** A saved state as it comes over the wire (dates as ISO strings). */
type WireState = { decisions?: Record<string, unknown> } | null | undefined;
const decisionOf = (state: WireState, id: string) => state?.decisions?.[id] as { action?: string; at?: string } | undefined;

/**
 * This week's confirmations per worker, read from GET /api/safety: a worker counts when the briefing of his site was accepted
 * and he confirmed it. For other screens (the safety-training column of /papers).
 */
export function weekConfirmations(dto: { data: { crews: { site: SiteId; workers: PersonId[] }[] }; state: WireState }) {
  const out: Partial<Record<PersonId, { site: SiteId; at: string }>> = {};
  for (const c of dto.data.crews) {
    if (decisionOf(dto.state, draftId(c.site))?.action !== "confirmed") continue;
    for (const w of c.workers) {
      const d = decisionOf(dto.state, okId(c.site, w));
      if (d?.action === "confirmed") out[w] = { site: c.site, at: String(d.at ?? "") };
    }
  }
  return out;
}

/** Decision ids of the first-week induction: the foreman's decision on the AI draft and the worker's own confirmation. */
export const inductionId = (worker: PersonId) => `ind:${worker}:draft`;
export const inductedId = (worker: PersonId) => `ind:${worker}:ok`;

/** "2026-11-23" -> "23.11.2026". */
export const dayLabel = (iso: string) => iso.split("-").reverse().join(".");

/** The induction the AI drafts for a new worker: always Serbian, the German site rules summarised at the end. */
export function inductionText(o: { worker: string; site: string; since: string; rules: string; topics: { label: { sr: string }; brief: string; rule: { ref: string; sr: string } }[] }): string {
  return [
    `Увођење у рад, прва недеља · ${o.worker} · ${o.site}`,
    `Први дан на градилишту: ${dayLabel(o.since)}`,
    "",
    ...o.topics.flatMap((t, i) => [`${i + 1}. ${t.label.sr}`, t.brief, ""]),
    `Правила градилишта, сажетак (${o.rules}):`,
    ...o.topics.map((t) => `– ${t.rule.ref}: ${t.rule.sr}`),
    "",
    "Пословођа потврђује да је увођење одржано, а радник на свом телефону да га је чуо и разумео.",
  ].join("\n");
}

/** Where one new worker's induction stands: no decision, draft rejected, accepted and waiting for him, or done. */
export type InductionStatus = "draft" | "rejected" | "waiting" | "done";
export const inductionStatus = (draft?: "confirmed" | "rejected", worker?: "confirmed" | "rejected"): InductionStatus =>
  draft === "rejected" ? "rejected" : draft !== "confirmed" ? "draft" : worker === "confirmed" ? "done" : "waiting";

/**
 * Completed first-week inductions per worker, read from GET /api/safety: the foreman accepted the induction and the worker
 * confirmed it. For other screens (the safety-training column of /papers).
 */
export function completedInductions(dto: { data: { induction: { newcomers: { worker: PersonId; site: SiteId }[] } }; state: WireState }) {
  const out: Partial<Record<PersonId, { site: SiteId; at: string }>> = {};
  for (const n of dto.data.induction.newcomers) {
    if (decisionOf(dto.state, inductionId(n.worker))?.action !== "confirmed") continue;
    const d = decisionOf(dto.state, inductedId(n.worker));
    if (d?.action === "confirmed") out[n.worker] = { site: n.site, at: String(d.at ?? "") };
  }
  return out;
}
