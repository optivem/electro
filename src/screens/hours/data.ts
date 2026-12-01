// Reference data of this screen, served by the mock API as GET /api/hours. Invented.
// Weekly hours under German working-time rules, regie work and money waiting for a signature.

export type PlanKey = "week" | "regie" | "draft" | "kpis";

export interface HoursData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: HoursData = {
  plan: ["week", "regie", "draft", "kpis"],
  queue: [],
};
