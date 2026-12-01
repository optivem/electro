import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/module-template/EmptyState";
import "@/module-template/attention.css";
import { api, DECISION_SAVED_EVENT, DEMO_RESET_EVENT } from "@/lib/api";
import { localeOf } from "@/i18n";
import { formatInt } from "@/lib/format";
import { useRole } from "@/lib/useRole";

type Item = { key: string; to: string; count: number };
type Queue = { data: { queue: { id: string }[] }; state: { decisions?: Record<string, { action?: string } | undefined> } | null };
const open = (q: Queue) => q.data.queue.filter((x) => !q.state?.decisions?.[x.id]).length;

async function load(): Promise<Item[]> {
  const [report, hours, changes, inbox, progress] = await Promise.all([
    api.report.get(), api.hours.get(), api.changes.get(), api.inbox.get(), api.progress.get(),
  ]);
  const regie = hours.data.regie.filter((r) => !r.signed && hours.state?.decisions?.[`sig-${r.id}`]?.action !== "confirmed").length;
  return [
    { key: "report", to: "/report#step-3", count: open(report as Queue) },
    { key: "regie", to: "/hours#step-2", count: regie },
    { key: "changes", to: "/changes#step-2", count: open(changes as Queue) },
    { key: "inbox", to: "/inbox", count: open(inbox as Queue) },
    { key: "progress", to: "/progress", count: open(progress as Queue) },
  ];
}

/** Home section for the technical administrator: everything waiting for them, across sites. */
export function TechAdminQueue() {
  const { role } = useRole();
  const { t, i18n } = useTranslation("home");
  const [items, setItems] = useState<Item[] | null>(null);
  const on = role === "techAdmin";
  useEffect(() => {
    if (!on) return;
    let live = true;
    const reload = () => { load().then((x) => { if (live) setItems(x); }).catch(() => { /* keep the last counts */ }); };
    reload();
    window.addEventListener(DEMO_RESET_EVENT, reload);
    window.addEventListener(DECISION_SAVED_EVENT, reload);
    return () => { live = false; window.removeEventListener(DEMO_RESET_EVENT, reload); window.removeEventListener(DECISION_SAVED_EVENT, reload); };
  }, [on]);
  if (!on || !items) return null;
  const rows = items.filter((i) => i.count > 0);
  return (
    <section className="card" data-techadmin-queue>
      <h2 className="as-h3">{t("techAdmin.title")}</h2>
      <p className="muted small">{t("techAdmin.lead")}</p>
      {rows.length === 0 ? <EmptyState title={t("techAdmin.clear")} /> : (
        <ul className="attn">
          {rows.map((i) => (
            <li key={i.key} data-techadmin-row={i.key}>
              <Link to={i.to}>
                <span>{t(`techAdmin.items.${i.key}`)}</span>
                <b className="tag warn">{formatInt(i.count, localeOf(i18n.language))}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
