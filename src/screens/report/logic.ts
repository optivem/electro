// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
/** A reported blocker (missing material, another trade in the way) calls for a written obstruction notice to the customer. */
export const needsObstructionNotice = (blocker: string | null) => blocker !== null && blocker.trim() !== "";
