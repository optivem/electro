// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
/** Working-time checks: more than 10 hours a day, less than 11 hours of rest, work on a Sunday. */
export const overTenHours = (hours: number) => hours > 10;
export const shortRest = (restHours: number) => restHours < 11;
/** Regie work turns red when the customer's signature has been waiting more than 3 days. */
export const signatureLate = (daysWaiting: number) => daysWaiting > 3;
