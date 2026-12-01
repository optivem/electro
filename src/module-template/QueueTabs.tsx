import { useTranslation } from "react-i18next";

export type QueueView = "open" | "done" | "all";

/** Status tabs with counts above a review queue: Open · Decided · All. Reuses .tabs with the .count badge. */
export function QueueTabs({ view, counts, onChange }: { view: QueueView; counts: Record<QueueView, number>; onChange: (v: QueueView) => void }) {
  const { t } = useTranslation();
  const label = { open: t("template.tabOpen"), done: t("template.tabDone"), all: t("template.tabAll") };
  return (
    <div className="tabs" role="group" aria-label={t("template.tabAll")}>
      {(["open", "done", "all"] as const).map((v) => (
        <button key={v} type="button" data-view={v} className={v === view ? "on" : undefined} aria-pressed={v === view} onClick={() => onChange(v)}>
          {label[v]}<span className="count">{counts[v]}</span>
        </button>
      ))}
    </div>
  );
}

/** Which items a view shows. */
export const inView = (view: QueueView, decided: boolean) => view === "all" || (view === "open" ? !decided : decided);
