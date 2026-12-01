// Reference data of this screen, served by the mock API as GET /api/report. Invented.
// Daily site report: the foreman's Serbian voice note and photos become the German site diary.

export type PlanKey = "voice" | "extract" | "diary" | "tasks";

export interface ReportData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: ReportData = {
  plan: ["voice", "extract", "diary", "tasks"],
  queue: [],
};
