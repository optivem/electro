import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { RoleNote, useGate } from "./RoleNote";

export interface DecisionLabels { accept: string; reject: string; undo: string; accepted: string; rejected: string }

interface Props {
  /** null / undefined = still open. */
  decision?: "accepted" | "rejected" | null;
  labels: DecisionLabels;
  onAccept: () => void;
  onReject: () => void;
  onUndo: () => void;
  /** A button the role may not press: greyed out (aria-disabled) but still clickable, so the refusal can be logged. */
  blocked?: { accept?: boolean; reject?: boolean; undo?: boolean };
  /** "Decide differently": extra button between accept and reject, and next to undo once decided. */
  other?: ReactNode;
  /** Shown under the open buttons (e.g. why a button is blocked). */
  note?: ReactNode;
  /** Permission-matrix action this decision needs (e.g. "send-report"). When the current role may not, every button is disabled and the reason shown. */
  action?: string;
  /** data-attributes for focus handling after a decision. */
  acceptAttrs?: Record<string, string>;
  undoAttrs?: Record<string, string>;
}

/** Accept / reject / decide differently / undo. Buttons are 44px tall (see .btn in src/styles/base.css). */
export function DecisionButtons({ decision, labels, onAccept, onReject, onUndo, blocked = {}, other, note, action, acceptAttrs, undoAttrs }: Props) {
  const gate = useGate(action);
  const b = (k: "accept" | "reject" | "undo") => (!gate.ok ? { disabled: true } : blocked[k] ? { "aria-disabled": true as const, className: "blocked" } : {});
  return (
    <div className="ai-btns">
      {decision ? (
        <>
          <span className={`tag ${decision === "accepted" ? "approved" : "rejected"}`}>{decision === "accepted" ? labels.accepted : labels.rejected}</span>
          {other}
          <Button variant="link" {...b("undo")} {...undoAttrs} onClick={onUndo}>{labels.undo}</Button>
          <RoleNote action={action} />
        </>
      ) : (
        <>
          <Button variant="ok" {...b("accept")} {...acceptAttrs} onClick={onAccept}>{labels.accept}</Button>
          {other}
          <Button variant="no" {...b("reject")} onClick={onReject}>{labels.reject}</Button>
          {note}
          <RoleNote action={action} />
        </>
      )}
    </div>
  );
}
