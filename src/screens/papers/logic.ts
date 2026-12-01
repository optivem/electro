// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
export type PaperStatus = "ok" | "soon" | "expired";
/** A paper warns 30 days before it expires and is red once expired or missing (null). */
export const paperStatus = (daysLeft: number | null): PaperStatus => (daysLeft === null || daysLeft < 0 ? "expired" : daysLeft <= 30 ? "soon" : "ok");
