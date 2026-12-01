// Reference data of this screen, served by the mock API as GET /api/papers. Invented.
// Worker papers (visa, insurance certificate, registration, training, medical) with expiry warnings.

export type PlanKey = "matrix" | "expiry" | "scan" | "actions";

export interface PapersData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: PapersData = {
  plan: ["matrix", "expiry", "scan", "actions"],
  queue: [],
};
