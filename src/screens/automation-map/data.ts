// Reference data of this screen, served by the mock API as GET /api/automation-map. Invented.
// Where to start automating: processes scored by hours, impact and effort.

export type PlanKey = "score" | "quadrant" | "ranked";

export interface AutomationMapData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
}

export const DATA: AutomationMapData = {
  plan: ["score", "quadrant", "ranked"],
};
