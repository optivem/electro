// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
/** The AI assistant never sends to a customer, signs or approves. */
export const AI_FORBIDDEN = ["send", "sign", "approve"] as const;
export const aiMay = (action: string) => !(AI_FORBIDDEN as readonly string[]).includes(action);
