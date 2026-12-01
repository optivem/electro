import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import "./validation-issue.css";

/** Where a checked value came from; the words are under `validation.src.*` in common. */
export type IssueSource = "voice" | "photo" | "scan" | "meter" | "report" | "list" | "office" | "customer" | "user" | "rule";
/** A proposed fix; `apply` adds a button, only where the fix is certain enough. */
export interface IssueFix { text: ReactNode; apply?: () => void; applyLabel?: ReactNode }
/** One side of a comparison between two sources. */
export interface CompareSide { source: IssueSource; value: string | ReactNode }

/** Marks the part where two strings differ (common prefix and suffix kept plain). */
export function Diff({ value, other }: { value: string; other: string }) {
  if (value === other) return <>{value}</>;
  let a = 0;
  while (a < value.length && a < other.length && value[a] === other[a]) a++;
  let b = 0;
  while (b < value.length - a && b < other.length - a && value[value.length - 1 - b] === other[other.length - 1 - b]) b++;
  const mid = value.slice(a, value.length - b);
  // Nothing on this side where the other has something: a thin marker shows the gap.
  return <>{value.slice(0, a)}{mid ? <mark className="vi-mark">{mid}</mark> : <mark className="vi-mark vi-gap" aria-hidden="true" />}{value.slice(value.length - b)}</>;
}

/**
 * The one validation message: never a bare "invalid". It names the field, the value seen, what was expected
 * (format, rule or the value of the other source), why it failed, where the value came from and, where there is one,
 * the fix (with an Apply button when the fix is certain enough). `compare` shows two sources side by side with the
 * difference highlighted instead of seen / expected. On phones the pair stacks. Strings: common `validation.*`;
 * screens pass already translated texts built with i18n interpolation, so values are never baked into a sentence.
 */
export function ValidationIssue({ field, seen, expected, reason, source, fix, compare, mono = true, tone = "bad", id, className, alert, issue }: {
  field: ReactNode;
  seen?: ReactNode;
  expected?: ReactNode;
  reason?: ReactNode;
  source?: IssueSource;
  fix?: IssueFix;
  compare?: { a: CompareSide; b: CompareSide; diff?: ReactNode };
  /** Seen value in a monospace font (codes, numbers); off for free text. */
  mono?: boolean;
  tone?: "bad" | "warn";
  id?: string;
  className?: string;
  alert?: boolean;
  /** `data-issue` key, e.g. "rcd_time", for tests and focus. */
  issue?: string;
}) {
  const { t } = useTranslation();
  const empty = seen === undefined || seen === null || seen === "";
  const side = (s: CompareSide, o: CompareSide) => (typeof s.value === "string" && typeof o.value === "string" ? <Diff value={s.value} other={o.value} /> : s.value);
  return (
    <div className={`vi vi-${tone}${className ? " " + className : ""}`} id={id} role={alert ? "alert" : undefined} data-validation={issue ?? ""}>
      <p className="vi-field">
        <b>{field}</b>
        {source && !compare && <span className="vi-src"> · {t("validation.from", { src: t(`validation.src.${source}`) })}</span>}
      </p>
      {compare ? (
        <dl className="vi-pair vi-compare">
          {[compare.a, compare.b].map((s, i) => (
            <div key={i} className="vi-cell" data-side={i ? "b" : "a"}>
              <dt>{t(`validation.src.${s.source}`)}</dt>
              <dd className="mono">{side(s, i ? compare.a : compare.b)}</dd>
            </div>
          ))}
          {compare.diff !== undefined && <div className="vi-cell vi-diff"><dt>{t("validation.difference")}</dt><dd className="mono">{compare.diff}</dd></div>}
        </dl>
      ) : (
        <dl className="vi-pair">
          <div className="vi-cell" data-vi="seen"><dt>{t("validation.seen")}</dt><dd className={empty ? "muted" : mono ? "mono" : undefined}>{empty ? t("validation.nothing") : seen}</dd></div>
          <div className="vi-cell" data-vi="expected"><dt>{t("validation.expected")}</dt><dd>{expected}</dd></div>
        </dl>
      )}
      {reason && <p className="vi-line"><span className="vi-k">{t("validation.reason")}:</span> {reason}</p>}
      {fix && (
        <p className="vi-line vi-fix">
          <span className="vi-k">{t("validation.fix")}:</span> {fix.text}
          {fix.apply && <Fragment> <Button className="vi-apply" data-apply-fix onClick={fix.apply}>{fix.applyLabel ?? t("validation.apply")}</Button></Fragment>}
        </p>
      )}
    </div>
  );
}
