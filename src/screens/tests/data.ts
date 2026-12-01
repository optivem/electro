// Reference data of this screen, served by the mock API as GET /api/tests. Invented.
// Measurements per circuit, checked against simplified limits, and the German test report draft.

export type PlanKey = "readings" | "limits" | "suspicion" | "report";

export interface TestsData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: TestsData = {
  plan: ["readings", "limits", "suspicion", "report"],
  queue: [],
};
