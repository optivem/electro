// Reference data of this screen, served by the mock API as GET /api/roles. Invented.
// Who may do what: electrician, foreman, office, project lead and the AI assistant.

export type PlanKey = "matrix" | "ai";

export interface RolesData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
}

export const DATA: RolesData = {
  plan: ["matrix", "ai"],
};
