// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
import type { ActionKind, RoleAction, RoleKey } from "./data";

/** The AI assistant never sends to a customer, signs or approves. */
export const AI_FORBIDDEN = ["send", "sign", "approve"] as const satisfies readonly ActionKind[];
export const aiMay = (kind: string) => !(AI_FORBIDDEN as readonly string[]).includes(kind);

/** The actions a role may do (allowed or allowed under a condition). */
export const allowedFor = (actions: readonly RoleAction[], role: RoleKey) => actions.filter((a) => a.who[role].level !== "no");

/** Actions where the data would give the AI a send, sign or approve right; empty when the rule holds. */
export const aiViolations = (actions: readonly RoleAction[]) => actions.filter((a) => !aiMay(a.kind) && a.who.ai.level !== "no");
