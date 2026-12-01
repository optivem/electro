import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, DECISION_SAVED_EVENT, DEMO_RESET_EVENT } from "@/lib/api";
import { formatInt } from "@/lib/format";
import { localeOf } from "@/i18n";
import { EmptyState } from "./EmptyState";
import "./attention.css";

/**
 * The review queues whose open items count as "needs attention", with the step that decides them.
 * A queue's reference data lists its open items as `queue: { id }[]`; an item is open until its id has a saved decision.
 */
export const ATTENTION = [
  { key: "report", slug: "report", step: 3, load: api.report.get },
  { key: "hours", slug: "hours", step: 3, load: api.hours.get },
  { key: "tests", slug: "tests", step: 3, load: api.tests.get },
  { key: "defects", slug: "defects", step: 3, load: api.defects.get },
  { key: "papers", slug: "papers", step: 2, load: api.papers.get },
  { key: "crew", slug: "crew", step: 2, load: api.crew.get },
  { key: "changes", slug: "changes", step: 2, load: api.changes.get },
  { key: "material", slug: "material", step: 1, load: api.material.get },
] as const;
export type AttentionKey = (typeof ATTENTION)[number]["key"];
export type AttentionCounts = Record<AttentionKey, number>;

type Queue = { data: { queue: { id: string }[] }; state: { decisions?: Record<string, unknown> } | null };
const open = (q: Queue) => q.data.queue.filter((x) => !q.state?.decisions?.[x.id]).length;

async function load(): Promise<AttentionCounts> {
  const all = await Promise.all(ATTENTION.map((q) => q.load()));
  return Object.fromEntries(ATTENTION.map((q, i) => [q.key, open(all[i] as Queue)])) as AttentionCounts;
}

/** Open items per review queue, reloaded after every saved decision, after the demo data was reset and when `skip` turns off. */
export function useAttention(skip = false): AttentionCounts | null {
  const [n, setN] = useState<AttentionCounts | null>(null);
  useEffect(() => {
    if (skip) return;
    let on = true;
    const reload = () => { load().then((x) => { if (on) setN(x); }).catch(() => { /* counts stay as they were */ }); };
    reload();
    window.addEventListener(DEMO_RESET_EVENT, reload);
    window.addEventListener(DECISION_SAVED_EVENT, reload);
    return () => { on = false; window.removeEventListener(DEMO_RESET_EVENT, reload); window.removeEventListener(DECISION_SAVED_EVENT, reload); };
  }, [skip]);
  return skip ? null : n;
}

/** "Needs attention": open items per review queue, each linking into its decision step. */
export function NeedsAttention() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const n = useAttention();
  if (!n) return null;
  const here = pathname.split("/").filter(Boolean)[0] ?? "";
  const rows = ATTENTION.filter((q) => n[q.key] > 0);
  return (
    <div className="card" data-attention>
      <h2 className="as-h3">{t("attention.title")}</h2>
      {rows.length === 0 ? <EmptyState title={t("attention.clear")} /> : (
        <ul className="attn">
          {rows.map((q) => (
            <li key={q.key} data-attention-row={q.key}>
              <Link to={`/${q.slug}#step-${q.step}`} aria-current={q.slug === here ? "page" : undefined}>
                <span>{t(`modules.${q.slug}`)}</span><b className="tag warn">{formatInt(n[q.key], localeOf(i18n.language))}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
