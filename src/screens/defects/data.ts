// Reference data of this screen, served by the mock API as GET /api/defects. Invented.
// The customer's German defect list, translated and split per foreman, closed with a photo.

export type PlanKey = "list" | "split" | "photo" | "closure";

export interface DefectsData {
  /** What the screen will show, in order (words under plan.<key> in this screen's i18n). */
  plan: PlanKey[];
  /** Items waiting for a person's decision (counted in "needs attention"). */
  queue: { id: string }[];
}

export const DATA: DefectsData = {
  plan: ["list", "split", "photo", "closure"],
  queue: [],
};
